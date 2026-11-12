import { ConflictException, Injectable, UnauthorizedException, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';
import { UserRole, UserStatus, SubmissionStatus, EnrollmentStatus } from '@prisma/client';

import { MailService } from '../mail/mail.service';

/** Daftar fitur tenant yang dikenal — nilai di luar ini ditolak di updateTenant. */
const KNOWN_TENANT_FEATURES = [
  'live_class',
  'certificate',
  'assignment',
  'mentoring',
  'learning_path',
  'custom_branding',
];

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mailService: MailService,
    private notificationService: NotificationService,
  ) {}

  private getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET is not set');
    }
    return secret;
  }

  private getJwtRefreshSecret(): string {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) {
      throw new Error('JWT_REFRESH_SECRET is not set');
    }
    return secret;
  }

  async register(dto: RegisterDto) {
    // Periksa apakah email sudah terdaftar
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new ConflictException('Email ini sudah terdaftar');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    // Jika tenantId diberikan, verifikasi bahwa tenant tersebut ada
    if (dto.tenantId) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: dto.tenantId },
      });
      if (!tenant) {
        throw new ConflictException('Institusi tidak ditemukan');
      }
    }

    // Jika batchId diberikan: validasi batch & pakai tenant milik batch
    let effectiveTenantId: string | null = dto.tenantId || null;
    if (dto.batchId) {
      const batch = await this.prisma.batch.findFirst({
        where: { id: dto.batchId, deletedAt: null },
        select: { id: true, tenantId: true },
      });
      if (!batch) {
        throw new BadRequestException('Batch yang dipilih tidak valid');
      }
      if (dto.tenantId && dto.tenantId !== batch.tenantId) {
        throw new BadRequestException('Batch tidak sesuai dengan institusi yang dipilih');
      }
      effectiveTenantId = batch.tenantId;
    }

    // Buat user baru (Learner) — semua langsung active, tanpa status pending.
    // Akses konten institusi diatur via enrollment batch, bukan status akun.
    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: hashedPassword,
        tenantId: effectiveTenantId,
        role: UserRole.learner,
        status: UserStatus.active,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        tenantId: true,
      },
    });

    // Queue activation email asynchonously via BullMQ Redis Queue
    await this.mailService.queueActivationEmail(user.email, user.name);

    return {
      message: 'Pendaftaran berhasil. Akun Anda sudah aktif, silakan login.',
      user,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }

    // Periksa password
    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email atau password salah');
    }

    // Hanya akun aktif yang boleh login
    if (user.status !== 'active') {
      throw new UnauthorizedException('Akun Anda telah dinonaktifkan. Hubungi Admin.');
    }

    // Tenant yang di-suspend memblokir seluruh user-nya (efek suspend jadi nyata)
    if (user.tenantId) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: user.tenantId },
        select: { status: true },
      });
      if (!tenant || tenant.status !== 'active') {
        throw new UnauthorizedException('Institusi Anda sedang dinonaktifkan. Hubungi Admin platform.');
      }
    }

    // Buat token JWT
    const payload = { sub: user.id, email: user.email, tenantId: user.tenantId, role: user.role };
    
    return {
      accessToken: this.jwtService.sign(payload, {
        secret: this.getJwtSecret(),
        expiresIn: '1d',
      }),
      refreshToken: this.jwtService.sign(payload, {
        secret: this.getJwtRefreshSecret(),
        expiresIn: '7d',
      }),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        status: user.status,
      },
    };
  }

  async refresh(token: string) {
    try {
      const payload = this.jwtService.verify(token, {
        secret: this.getJwtRefreshSecret(),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || user.status !== 'active') {
        throw new UnauthorizedException('Sesi tidak valid');
      }

      const newPayload = { sub: user.id, email: user.email, tenantId: user.tenantId, role: user.role };

      return {
        accessToken: this.jwtService.sign(newPayload, {
          secret: this.getJwtSecret(),
          expiresIn: '1d',
        }),
      };
    } catch (e) {
      throw new UnauthorizedException('Refresh token kedaluwarsa atau tidak valid');
    }
  }

  async getActiveTenants() {
    return this.prisma.tenant.findMany({
      where: { status: 'active', deletedAt: null },
      select: {
        id: true,
        name: true,
        slug: true,
        customColors: true,
        featuresEnabled: true,
        status: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Daftar SEMUA tenant (semua status) — khusus super_admin untuk verifikasi mitra.
   * Berbeda dengan getActiveTenants (publik, hanya active) untuk dropdown registrasi.
   */
  async getAllTenants() {
    return this.prisma.tenant.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        customColors: true,
        featuresEnabled: true,
        createdAt: true,
        _count: { select: { users: true, courses: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Statistik global lintas tenant untuk dasbor super_admin.
   */
  async getSuperAdminStats() {
    const [tenants, users, courses, enrollments] = await Promise.all([
      this.prisma.tenant.groupBy({ by: ['status'], _count: true, where: { deletedAt: null } }),
      this.prisma.user.groupBy({ by: ['role'], _count: true }),
      this.prisma.course.count({ where: { deletedAt: null } }),
      this.prisma.courseEnrollment.count(),
    ]);
    const byStatus: Record<string, number> = {};
    for (const t of tenants) byStatus[t.status] = t._count;
    const byRole: Record<string, number> = {};
    for (const u of users) byRole[u.role] = u._count;
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    return {
      tenants: { total: sum(byStatus), byStatus },
      users: { total: sum(byRole), byRole },
      courses: { total: courses },
      enrollments: { total: enrollments },
    };
  }

  /**
   * Statistik publik untuk halaman auth/landing — tanpa auth.
   * Dipakai untuk angka sosial (siswa, kelas, institusi, rating) yang tampil realtime.
   */
  async getPublicStats() {
    const [totalLearners, totalUsers, totalTenantAdmins, totalCourses, totalReviews, totalTenants, ratingAgg] =
      await Promise.all([
        this.prisma.user.count({
          where: { role: 'learner', status: 'active', deletedAt: null },
        }),
        this.prisma.user.count({
          where: { deletedAt: null },
        }),
        this.prisma.user.count({
          where: { role: 'tenant_admin', deletedAt: null },
        }),
        this.prisma.course.count({
          where: { deletedAt: null, visibility: 'public' },
        }),
        this.prisma.review.count({
          where: { isApproved: true },
        }),
        this.prisma.tenant.count({
          where: { status: 'active', deletedAt: null },
        }),
        this.prisma.review.aggregate({
          _avg: { rating: true },
          where: { isApproved: true },
        }),
      ]);
    return {
      totalLearners,
      totalUsers,
      totalTenantAdmins,
      totalCourses,
      totalReviews,
      totalTenants,
      avgRating:
        ratingAgg._avg.rating != null
          ? Math.round(ratingAgg._avg.rating * 10) / 10
          : 0,
    };
  }

  /**
   * Daftar user global lintas tenant untuk super_admin (pencarian + filter role).
   */
  async getAllUsers(query: { search?: string; role?: string; take?: string; skip?: string }) {
    const take = Math.min(Math.max(Number(query.take) || 20, 1), 100);
    const skip = Math.max(Number(query.skip) || 0, 0);
    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.role) where.role = query.role;
    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: {
          id: true, name: true, email: true, role: true, status: true,
          tenantId: true, createdAt: true, tenant: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take, skip,
      }),
    ]);
    return { total, users };
  }

  /**
   * Buat akun tenant_admin untuk sebuah institusi (super_admin only).
   * Menutup gap onboarding: sebelumnya tidak ada cara membuat admin institusi baru.
   */
  async createTenantAdmin(dto: { name: string; email: string; password: string; tenantId: string }) {
    if (!dto.name?.trim() || !dto.email?.trim()) {
      throw new BadRequestException('Nama dan email wajib diisi');
    }
    if (!dto.password || dto.password.length < 8) {
      throw new BadRequestException('Password minimal 8 karakter');
    }
    const tenant = await this.prisma.tenant.findUnique({ where: { id: dto.tenantId } });
    if (!tenant) {
      throw new NotFoundException('Institusi tidak ditemukan');
    }
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.trim() } });
    if (existing) {
      throw new ConflictException('Email ini sudah terdaftar');
    }
    const hashedPassword = await bcrypt.hash(dto.password, 10);
    return this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email: dto.email.trim(),
        password: hashedPassword,
        tenantId: dto.tenantId,
        role: UserRole.tenant_admin,
        status: UserStatus.active,
      },
      select: {
        id: true, name: true, email: true, role: true,
        tenantId: true, status: true, createdAt: true,
      },
    });
  }

  async createTenant(dto: { name: string; slug: string }) {
    if (!dto.name?.trim() || !dto.slug?.trim()) {
      throw new BadRequestException('Nama dan slug institusi wajib diisi');
    }
    const slug = dto.slug.trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new BadRequestException('Slug hanya boleh huruf kecil, angka, dan strip (-)');
    }
    const existing = await this.prisma.tenant.findUnique({
      where: { slug },
    });
    if (existing) {
      throw new ConflictException('Slug URL ini sudah terdaftar');
    }
    return this.prisma.tenant.create({
      data: {
        name: dto.name.trim(),
        slug,
        // Eksplisit pending: menunggu verifikasi super_admin via GET /auth/tenants/all
        status: 'pending',
        customColors: { primary: '#4f46e5', secondary: '#7c3aed' },
        featuresEnabled: [ "live_class", "certificate", "assignment", "mentoring", "learning_path" ],
      },
    });
  }

  async updateTenant(id: string, dto: { name?: string; slug?: string; status?: 'active' | 'suspended'; featuresEnabled?: string[] }) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
    });
    if (!tenant) {
      throw new NotFoundException('Mitra tidak ditemukan');
    }

    if (dto.slug && dto.slug !== tenant.slug) {
      const existing = await this.prisma.tenant.findUnique({
        where: { slug: dto.slug },
      });
      if (existing) {
        throw new ConflictException('Slug URL ini sudah terdaftar');
      }
    }

    if (dto.featuresEnabled) {
      const invalid = dto.featuresEnabled.filter((f) => !KNOWN_TENANT_FEATURES.includes(f));
      if (invalid.length > 0) {
        throw new BadRequestException(
          `Fitur tidak dikenal: ${invalid.join(', ')}. Nilai yang valid: ${KNOWN_TENANT_FEATURES.join(', ')}`,
        );
      }
    }

    return this.prisma.tenant.update({
      where: { id },
      data: {
        name: dto.name,
        slug: dto.slug,
        status: dto.status,
        featuresEnabled: dto.featuresEnabled || undefined,
      },
    });
  }

  /**
   * Hapus tenant via soft-delete (set deletedAt). Hanya bila tidak ada
   * user/kursus aktif tersisa — gunakan suspend untuk menonaktifkan sementara.
   */
  async removeTenant(id: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant || tenant.deletedAt) {
      throw new NotFoundException('Mitra tidak ditemukan');
    }
    const [userCount, courseCount] = await Promise.all([
      this.prisma.user.count({ where: { tenantId: id, deletedAt: null } }),
      this.prisma.course.count({ where: { tenantId: id, deletedAt: null } }),
    ]);
    if (userCount > 0 || courseCount > 0) {
      throw new BadRequestException(
        `Mitra tidak dapat dihapus: masih memiliki ${userCount} pengguna dan ${courseCount} kursus aktif. Suspend mitra sebagai gantinya.`,
      );
    }
    return this.prisma.tenant.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name,
        bio: dto.bio,
        socialLinks: dto.socialLinks || undefined,
        expertise: dto.expertise,
        avatarPath: dto.avatarPath,
      },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        socialLinks: true,
        expertise: true,
        avatarPath: true,
        role: true,
      },
    });
  }

  async getPendingUsers(tenantId: string) {
    return this.prisma.user.findMany({
      where: {
        tenantId,
        status: 'pending',
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateUserStatus(id: string, status: UserStatus, tenantId?: string, role?: string) {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, tenantId: true, role: true },
    });
    if (!target) {
      throw new NotFoundException('User tidak ditemukan');
    }
    if (role !== 'super_admin' && target.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak untuk user institusi lain');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        role: true,
        tenantId: true,
      },
    });

    // Saat learner diaktifkan: pastikan ter-enroll ke semua course di batch-nya
    // (idempotent — yang sudah ter-enroll dilewati)
    if (status === UserStatus.active && target.role === UserRole.learner && target.tenantId) {
      const enrollments = await this.prisma.courseEnrollment.findMany({
        where: { userId: id, batchId: { not: null } },
        select: { batchId: true },
      });
      const batchIds = [...new Set(enrollments.map((e) => e.batchId).filter((b): b is string => !!b))];
      for (const batchId of batchIds) {
        await this.enrollUserInBatchCourses(id, batchId, target.tenantId);
      }
    }

    return updated;
  }

  /**
   * Enroll-kan user ke semua course dalam satu batch (idempotent via upsert).
   */
  private async enrollUserInBatchCourses(userId: string, batchId: string, tenantId: string) {
    const batch = await this.prisma.batch.findFirst({
      where: { id: batchId, deletedAt: null },
      include: {
        batchCourses: {
          include: { course: { select: { deletedAt: true } } },
        },
      },
    });
    if (!batch || batch.tenantId !== tenantId) {
      throw new BadRequestException('Batch tidak valid untuk institusi ini');
    }
    let enrolledCount = 0;
    for (const bc of batch.batchCourses) {
      // Lewati course yang sudah di-soft-delete
      if (bc.course?.deletedAt) continue;
      await this.prisma.courseEnrollment.upsert({
        where: { userId_courseId: { userId, courseId: bc.courseId } },
        // Re-aktivasi enrollment dropped + pastikan batchId benar
        update: { status: 'active', batchId },
        create: {
          tenantId,
          userId,
          courseId: bc.courseId,
          batchId,
          status: 'active',
          progressPercent: 0,
        },
      });
      enrolledCount++;
    }

    // Notifikasi agregat: 1 notif per (user, batch) — bukan per course (anti spam)
    if (enrolledCount > 0) {
      try {
        await this.notificationService.notify({
          userId,
          type: 'enrollment_new',
          title: `Kamu ditambahkan ke ${batch.name}`,
          body: `Kamu telah terdaftar di ${enrolledCount} kelas dalam batch ${batch.name}.`,
          actionUrl: '/kelas',
          tenantId,
          sourceId: `batch-enroll:${batchId}:${userId}`,
        });
      } catch (notifyErr) {
        console.error('Gagal membuat notifikasi batch enrollment:', notifyErr);
      }
    }
  }

  /**
   * Import massal learner via CSV (tenant_admin).
   * Format CSV: header `name,email` + baris data. Diparse dari buffer (tidak disimpan ke disk).
   * User langsung dibuat status `active` + auto-enroll ke semua course di batch.
   */
  async importLearnersCsv(tenantId: string, batchId: string, defaultPassword: string, file: any) {
    if (!file?.buffer) {
      throw new BadRequestException('File CSV wajib diupload (field "file")');
    }
    if (!defaultPassword || defaultPassword.length < 8) {
      throw new BadRequestException('Password default minimal 8 karakter');
    }
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }
    const batch = await this.prisma.batch.findFirst({
      where: { id: batchId, deletedAt: null },
      select: { id: true, tenantId: true },
    });
    if (!batch || batch.tenantId !== tenantId) {
      throw new BadRequestException('Batch tidak valid untuk institusi ini');
    }

    const rows = this.parseLearnerCsv(file.buffer.toString('utf-8'));
    if (rows.length > 1000) {
      throw new BadRequestException('Maksimal 1000 baris per import');
    }

    const hashed = await bcrypt.hash(defaultPassword, 10);
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const seen = new Set<string>();
    let created = 0;
    const skipped: { email: string; reason: string }[] = [];

    for (const row of rows) {
      const email = row.email.trim().toLowerCase();
      const name = row.name.trim();
      if (!emailRe.test(email)) {
        skipped.push({ email: row.email || '-', reason: 'Format email tidak valid' });
        continue;
      }
      if (!name) {
        skipped.push({ email, reason: 'Nama wajib diisi' });
        continue;
      }
      if (seen.has(email)) {
        skipped.push({ email, reason: 'Duplikat di file CSV' });
        continue;
      }
      seen.add(email);
      const existing = await this.prisma.user.findUnique({ where: { email } });
      if (existing) {
        skipped.push({ email, reason: 'Email sudah terdaftar' });
        continue;
      }
      const user = await this.prisma.user.create({
        data: {
          name,
          email,
          password: hashed,
          role: UserRole.learner,
          status: UserStatus.active,
          tenantId,
        },
        select: { id: true },
      });
      await this.enrollUserInBatchCourses(user.id, batchId, tenantId);
      created++;
    }

    return { created, skipped };
  }

  /** Parser CSV minimal: trim, lewati baris kosong, dukung tanda kutip dasar. */
  private parseLearnerCsv(text: string): { name: string; email: string }[] {
    // File CSV dari Excel diawali BOM (\uFEFF) — strip agar header "name" tidak terbaca "\uFEFFname".
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const lines = text.split(/\r?\n/);
    if (lines.length === 0) return [];
    const header = this.splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
    const nameIdx = header.indexOf('name');
    const emailIdx = header.indexOf('email');
    if (nameIdx === -1 || emailIdx === -1) {
      throw new BadRequestException('Header CSV harus: name,email');
    }
    const rows: { name: string; email: string }[] = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const cols = this.splitCsvLine(lines[i]);
      rows.push({
        name: (cols[nameIdx] || '').trim(),
        email: (cols[emailIdx] || '').trim(),
      });
    }
    return rows;
  }

  private splitCsvLine(line: string): string[] {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQuotes) {
        if (c === '"') {
          if (line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cur += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        out.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    out.push(cur);
    return out;
  }

  async getPublicProfile(identifier: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

    const userSelect = {
      id: true,
      name: true,
      email: true,
      bio: true,
      socialLinks: true,
      expertise: true,
      avatarPath: true,
      role: true,
      createdAt: true,
      tenant: { select: { name: true, slug: true } },
      courseEnrollments: {
        select: {
          progressPercent: true,
          enrolledAt: true,
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              category: { select: { name: true } },
              level: true,
            },
          },
        },
        orderBy: { enrolledAt: 'desc' as const },
      },
      certificates: {
        select: {
          id: true,
          certificateNumber: true,
          issuedAt: true,
          course: {
            select: {
              id: true,
              title: true,
              category: { select: { name: true } },
            },
          },
        },
        orderBy: { issuedAt: 'desc' as const },
      },
    };

    let user: any = null;

    if (isUuid) {
      user = await this.prisma.user.findUnique({
        where: { id: identifier },
        select: userSelect,
      });
    }

    if (!user) {
      // Find candidate users and match by custom username, name slug, or email username
      const cleanIdentifier = decodeURIComponent(identifier).toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-');
      const candidateUsers = await this.prisma.user.findMany({
        where: { status: 'active' },
        select: userSelect,
      });

      user = candidateUsers.find((u) => {
        const social = (u.socialLinks as any) || {};
        const customSlug = (social.username || social.customSlug || '').toLowerCase().trim();
        if (customSlug && customSlug === cleanIdentifier) return true;

        const nameSlug = u.name.toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
        if (nameSlug === cleanIdentifier) return true;

        const emailPrefix = u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_-]/g, '');
        if (emailPrefix === cleanIdentifier) return true;

        return false;
      }) || null;
    }

    if (!user) {
      throw new NotFoundException('Profil pengguna tidak ditemukan.');
    }

    const social = (user.socialLinks as any) || {};
    const isPublic = user.role === 'instructor' ? true : social.isPublic !== false;
    const showTimeline = social.showTimeline !== false;
    const username = social.username || user.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');

    if (!isPublic) {
      return {
        id: user.id,
        name: user.name,
        role: user.role,
        isPublic: false,
        username,
      };
    }

    return {
      id: user.id,
      name: user.name,
      bio: user.bio,
      role: user.role,
      avatarPath: user.avatarPath,
      expertise: user.expertise,
      createdAt: user.createdAt,
      isPublic: true,
      showTimeline: showTimeline,
      username,
      socialLinks: {
        github: social.github || '',
        linkedin: social.linkedin || '',
        twitter: social.twitter || '',
        website: social.website || '',
      },
      timeline: showTimeline
        ? {
            enrollments: user.courseEnrollments,
            certificates: user.certificates,
          }
        : null,
    };
  }

  async uploadAvatar(userId: string, filename: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarPath: true },
    });

    if (user?.avatarPath && user.avatarPath.startsWith('/uploads/avatars/')) {
      try {
        const oldFilePath = path.join(process.cwd(), user.avatarPath);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      } catch (err) {
        console.error('Gagal menghapus avatar lama:', err);
      }
    }

    const newAvatarPath = `/uploads/avatars/${filename}`;

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarPath: newAvatarPath },
      select: {
        id: true,
        name: true,
        email: true,
        avatarPath: true,
        role: true,
      },
    });

    return {
      message: 'Foto profil berhasil diperbarui',
      avatarPath: updatedUser.avatarPath,
      user: updatedUser,
    };
  }

  async deleteAvatar(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarPath: true },
    });

    if (user?.avatarPath && user.avatarPath.startsWith('/uploads/avatars/')) {
      try {
        const oldFilePath = path.join(process.cwd(), user.avatarPath);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      } catch (err) {
        console.error('Gagal menghapus file avatar:', err);
      }
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarPath: null },
    });

    return {
      message: 'Foto profil berhasil dihapus',
      avatarPath: null,
    };
  }

  // --- ADMIN MITRA (TENANT ADMIN) SERVICES ---
  async getAdminStats(tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        contactEmail: true,
        contactPhone: true,
        logoLightPath: true,
        customColors: true,
      },
    });

    const [
      totalLearners,
      pendingLearners,
      totalInstructors,
      totalBatches,
      totalCourses,
      totalCertificates,
      recentPending,
      reviewStats,
    ] = await Promise.all([
      this.prisma.user.count({
        where: { tenantId, role: UserRole.learner, status: UserStatus.active, deletedAt: null },
      }),
      this.prisma.user.count({
        where: { tenantId, role: UserRole.learner, status: UserStatus.pending, deletedAt: null },
      }),
      this.prisma.user.count({
        where: { tenantId, role: UserRole.instructor, status: UserStatus.active, deletedAt: null },
      }),
      this.prisma.batch.count({
        where: { tenantId, deletedAt: null },
      }),
      this.prisma.course.count({
        where: { tenantId, deletedAt: null },
      }),
      this.prisma.certificate.count({
        where: { tenantId },
      }),
      this.prisma.user.findMany({
        where: { tenantId, role: UserRole.learner, status: UserStatus.pending, deletedAt: null },
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          courseEnrollments: {
            take: 1,
            select: {
              batch: { select: { name: true } },
              course: { select: { title: true } },
            },
          },
        },
      }),
      this.prisma.review.aggregate({
        where: { course: { tenantId }, isApproved: true },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    return {
      tenant,
      stats: {
        totalStudents: totalLearners,
        pendingStudents: pendingLearners,
        totalMentors: totalInstructors,
        totalBatches,
        totalCourses,
        totalCertificates,
        averageRating: reviewStats._avg.rating ? Number(reviewStats._avg.rating.toFixed(2)) : null,
        totalReviews: reviewStats._count.rating || 0,
      },
      recentPending: recentPending.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
        batchName: u.courseEnrollments[0]?.batch?.name || u.courseEnrollments[0]?.course?.title || 'Umum',
      })),
    };
  }

  // --- OPS SUMMARY: metrik operasional dashboard tenant_admin ---
  // NOTE: schema tidak punya relasi course<->instructor dan submission tidak
  // punya gradedBy, jadi backlog grading dikelompokkan per course (bukan per instructor).
  async getOpsSummary(tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    // 1. Backlog grading: submission berstatus pending, grup per course.
    const pendingByAssignment = await this.prisma.assignmentSubmission.groupBy({
      by: ['assignmentId'],
      where: {
        status: SubmissionStatus.pending,
        assignment: { course: { tenantId } },
      },
      _count: { id: true },
    });
    const assignmentIds = pendingByAssignment.map((g) => g.assignmentId);
    const assignments = assignmentIds.length
      ? await this.prisma.assignment.findMany({
          where: { id: { in: assignmentIds } },
          select: { id: true, course: { select: { id: true, title: true } } },
        })
      : [];
    const courseOfAssignment = new Map(assignments.map((a) => [a.id, a.course]));
    const backlogByCourse = new Map<string, { courseId: string; courseTitle: string; pendingCount: number }>();
    for (const g of pendingByAssignment) {
      const course = courseOfAssignment.get(g.assignmentId);
      if (!course) continue;
      const entry = backlogByCourse.get(course.id) ?? {
        courseId: course.id,
        courseTitle: course.title,
        pendingCount: 0,
      };
      entry.pendingCount += g._count.id;
      backlogByCourse.set(course.id, entry);
    }
    const gradingBacklog = [...backlogByCourse.values()]
      .sort((a, b) => b.pendingCount - a.pendingCount)
      .slice(0, 10);

    // 2. Progress per batch: jumlah learner + rata-rata progressPercent.
    const [batches, enrollmentStats] = await Promise.all([
      this.prisma.batch.findMany({
        where: { tenantId, deletedAt: null },
        select: { id: true, name: true },
        orderBy: { startDate: 'desc' },
      }),
      this.prisma.courseEnrollment.groupBy({
        by: ['batchId'],
        where: {
          tenantId,
          batchId: { not: null },
          status: { in: [EnrollmentStatus.active, EnrollmentStatus.completed] },
        },
        _count: { id: true },
        _avg: { progressPercent: true },
      }),
    ]);
    const statsByBatch = new Map<string, { learnerCount: number; avgProgress: number }>();
    for (const s of enrollmentStats) {
      if (!s.batchId) continue;
      statsByBatch.set(s.batchId, {
        learnerCount: s._count.id,
        avgProgress: s._avg.progressPercent != null ? Math.round(s._avg.progressPercent) : 0,
      });
    }
    const batchProgress = batches.map((b) => ({
      batchId: b.id,
      batchName: b.name,
      learnerCount: statsByBatch.get(b.id)?.learnerCount ?? 0,
      avgProgress: statsByBatch.get(b.id)?.avgProgress ?? 0,
    }));

    return { gradingBacklog, batchProgress };
  }

  async getTenantLearners(tenantId: string, status?: string) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    const where: any = {
      tenantId,
      role: UserRole.learner,
      deletedAt: null,
    };
    if (status && status !== 'all') {
      where.status = status as UserStatus;
    }

    return this.prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        avatarPath: true,
        createdAt: true,
        courseEnrollments: {
          select: {
            id: true,
            status: true,
            progressPercent: true,
            enrolledAt: true,
            batch: { select: { id: true, name: true } },
            course: { select: { id: true, title: true } },
          },
        },
      },
    });
  }

  async getTenantInstructors(tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    return this.prisma.user.findMany({
      where: {
        tenantId,
        role: UserRole.instructor,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        avatarPath: true,
        expertise: true,
        bio: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async createTenantInstructor(
    tenantId: string,
    dto: { name: string; email: string; password?: string; expertise?: string; bio?: string },
  ) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email mentor ini sudah terdaftar');
    }

    // Password wajib diisi admin (min 8 karakter) — tidak ada lagi default lemah
    if (!dto.password || dto.password.length < 8) {
      throw new BadRequestException('Password instruktur minimal 8 karakter');
    }
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: hashedPassword,
        tenantId,
        role: UserRole.instructor,
        status: UserStatus.active,
        expertise: dto.expertise || null,
        bio: dto.bio || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        expertise: true,
        bio: true,
        status: true,
      },
    });
  }

  /**
   * Tambah siswa manual oleh tenant_admin (tanpa CSV).
   * Siswa langsung active; bila batchId diisi, auto-enroll ke semua course di batch.
   */
  async createLearnerManually(
    tenantId: string,
    dto: { name: string; email: string; password: string; batchId?: string },
  ) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }
    const name = dto.name?.trim();
    const email = dto.email?.trim().toLowerCase();
    if (!name) {
      throw new BadRequestException('Nama siswa wajib diisi');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Format email tidak valid');
    }
    if (!dto.password || dto.password.length < 8) {
      throw new BadRequestException('Password siswa minimal 8 karakter');
    }
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email ini sudah terdaftar');
    }
    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        tenantId,
        role: UserRole.learner,
        status: UserStatus.active,
      },
      select: { id: true, name: true, email: true, role: true, status: true },
    });
    if (dto.batchId) {
      await this.enrollUserInBatchCourses(user.id, dto.batchId, tenantId);
    }
    return user;
  }

  /**
   * Enroll-kan siswa existing ke batch (juga berfungsi sebagai "pindah batch":
   * upsert memperbarui batchId + re-aktivasi enrollment dropped).
   */
  async enrollStudentToBatch(tenantId: string, userId: string, batchId: string) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }
    if (!batchId) {
      throw new BadRequestException('batchId wajib diisi');
    }
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target || target.tenantId !== tenantId) {
      throw new NotFoundException('Siswa tidak ditemukan di institusi ini');
    }
    if (target.role !== UserRole.learner) {
      throw new BadRequestException('Hanya akun siswa yang bisa di-enroll ke batch');
    }
    await this.enrollUserInBatchCourses(userId, batchId, tenantId);
    return { enrolled: true, userId, batchId };
  }

  async getTenantDetails(tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException('Data mitra tidak ditemukan');
    }

    return tenant;
  }

  async updateTenantDetails(
    tenantId: string,
    dto: {
      name?: string;
      description?: string;
      contactEmail?: string;
      contactPhone?: string;
      logoLightPath?: string;
      logoDarkPath?: string;
      bannerPath?: string;
      customColors?: any;
    },
  ) {
    if (!tenantId) {
      throw new BadRequestException('ID Institusi tidak valid');
    }

    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        name: dto.name,
        description: dto.description,
        contactEmail: dto.contactEmail,
        contactPhone: dto.contactPhone,
        logoLightPath: dto.logoLightPath,
        logoDarkPath: dto.logoDarkPath,
        bannerPath: dto.bannerPath,
        customColors: dto.customColors,
      },
    });
  }

  // --- AUDIT LOG (SUPER ADMIN) ---

  async getAuditLogs(query: {
    action?: string;
    actorId?: string;
    limit?: string;
    offset?: string;
  }) {
    const take = Math.min(Math.max(parseInt(query.limit || '50', 10) || 50, 1), 200);
    const skip = Math.max(parseInt(query.offset || '0', 10) || 0, 0);
    const where: Record<string, unknown> = {};
    if (query.action?.trim()) {
      where.action = { contains: query.action.trim(), mode: 'insensitive' };
    }
    if (query.actorId?.trim()) {
      where.actorId = query.actorId.trim();
    }
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    // Sertakan nama/email aktor (tanpa relasi Prisma — lookup manual)
    const actorIds = [...new Set(items.map((l) => l.actorId).filter((id): id is string => !!id))];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const actorMap = new Map(actors.map((a) => [a.id, a]));
    return {
      items: items.map((l) => ({
        ...l,
        actor: l.actorId ? actorMap.get(l.actorId) ?? null : null,
      })),
      total,
      limit: take,
      offset: skip,
    };
  }

  // --- PLATFORM SETTINGS (SUPER ADMIN, key-value generik) ---

  async getPlatformSettings(): Promise<Record<string, string>> {
    const rows = await this.prisma.platformSetting.findMany({
      orderBy: { key: 'asc' },
    });
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async updatePlatformSettings(settings: Record<string, string>): Promise<Record<string, string>> {
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      throw new BadRequestException('Body harus berisi object "settings"');
    }
    const entries = Object.entries(settings);
    if (entries.length === 0) {
      throw new BadRequestException('Tidak ada setting yang dikirim');
    }
    for (const [key, value] of entries) {
      if (typeof key !== 'string' || !key.trim()) {
        throw new BadRequestException('Key setting tidak boleh kosong');
      }
      if (typeof value !== 'string') {
        throw new BadRequestException(`Value untuk key "${key}" harus string`);
      }
    }
    await this.prisma.$transaction(
      entries.map(([key, value]) =>
        this.prisma.platformSetting.upsert({
          where: { key: key.trim() },
          create: { key: key.trim(), value },
          update: { value },
        }),
      ),
    );
    return this.getPlatformSettings();
  }
}
