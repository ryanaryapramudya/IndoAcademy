import { Injectable, ForbiddenException, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Injectable()
export class CourseService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
  ) {}

  async create(tenantId: string, dto: CreateCourseDto, user?: { id: string; role: string }) {
    return this.prisma.course.create({
      data: {
        ...dto,
        tenantId,
        // Pembuat berrole instructor otomatis jadi pengampu course ini
        instructorId: user?.role === 'instructor' ? user.id : undefined,
        estimatedDuration: dto.estimatedDuration ? Number(dto.estimatedDuration) : 0,
      },
    });
  }

  async findAll(tenantId: string, role: string, userId?: string) {
    const includeQuery = {
      category: true,
      _count: {
        select: { courseEnrollments: true },
      },
      sections: {
        orderBy: { order: 'asc' as const },
        include: {
          lessons: {
            where: { deletedAt: null },
            select: { id: true, title: true, type: true, duration: true },
          },
        },
      },
    };

    // Jika super admin, dapat melihat semua kursus
    if (role === 'super_admin') {
      return this.prisma.course.findMany({
        where: { deletedAt: null },
        include: includeQuery,
        orderBy: { createdAt: 'desc' },
      });
    }

    // Jika learner, hanya tampilkan yang bisa di-discovery (semua public,
    // lintas tenant — konsisten dengan katalog publik) plus course yang
    // sudah di-enroll aktif (termasuk tenant/private)
    if (role === 'learner') {
      const enrollments = userId
        ? await this.prisma.courseEnrollment.findMany({
            where: { userId, status: { not: 'dropped' } },
            select: { courseId: true },
          })
        : [];
      const enrolledIds = enrollments.map((e) => e.courseId);
      return this.prisma.course.findMany({
        where: {
          deletedAt: null,
          OR: [
            { visibility: 'public' },
            { id: { in: enrolledIds } },
          ],
        },
        include: includeQuery,
        orderBy: { createdAt: 'desc' },
      });
    }

    // Jika tenant admin / instructor, hanya tampilkan yang se-tenant
    return this.prisma.course.findMany({
      where: {
        tenantId,
        deletedAt: null,
      },
      include: includeQuery,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string, role: string, userId?: string) {
    const course: any = await this.prisma.course.findFirst({
      where: { id, deletedAt: null },
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: 'asc' },
              include: userId
                ? {
                  lessonProgresses: {
                    where: { userId },
                    select: { isCompleted: true, lastWatchedPosition: true, updatedAt: true },
                  },
                }
                : undefined,
            },
          },
        },
        instructor: { select: { id: true, name: true, avatarPath: true, bio: true, expertise: true } },
        category: { select: { id: true, name: true, slug: true } },
        _count: {
          select: {
            courseEnrollments: { where: { status: { not: 'dropped' } } },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    // Status enrollment peminta — menentukan tampilan detail vs player di frontend
    const enrollment = userId
      ? await this.prisma.courseEnrollment.findFirst({
          where: { userId, courseId: course.id, status: { not: 'dropped' } },
          select: { id: true },
        })
      : null;
    course.isEnrolled = !!enrollment;
    course.enrollmentCount = course._count?.courseEnrollments ?? 0;

    // Hak akses tenant isolation (kecuali super_admin)
    if (role !== 'super_admin') {
      if (role === 'learner') {
        // Learner: akses penuh bila ter-enroll aktif; tanpa enrollment semua
        // course PUBLIC boleh diintip (discovery) — konsisten dengan katalog
        // publik lintas tenant. Konten lesson tetap butuh enrollment.
        const discoverable = course.visibility === 'public';
        if (!enrollment && !discoverable) {
          throw new ForbiddenException('Anda tidak memiliki akses untuk kursus ini');
        }
      } else if (course.tenantId !== tenantId) {
        throw new ForbiddenException('Anda tidak memiliki akses untuk kursus ini');
      }
    }

    // Attach isCompleted directly to each lesson for seamless client sync
    if (userId && course.sections) {
      const allLessons = course.sections.flatMap((s: any) => s.lessons || []);
      const totalLessons = allLessons.length;
      let completedLessons = 0;

      course.sections = course.sections.map((section: any) => ({
        ...section,
        lessons: section.lessons.map((lesson: any) => {
          const isDone = Boolean(lesson.lessonProgresses?.[0]?.isCompleted);
          if (isDone) completedLessons++;
          return {
            ...lesson,
            isCompleted: isDone,
            lastWatchedPosition: lesson.lessonProgresses?.[0]?.lastWatchedPosition || 0,
          };
        }),
      }));

      const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
      course.progressPercent = progressPercent;
      course.completedLessons = completedLessons;
      course.totalLessons = totalLessons;
    }

    // Data tambahan untuk halaman detail: statistik instruktur & kelas lain
    if (course.instructorId) {
      const [instructorCourseCount, instructorStudentCount, otherCourses] = await Promise.all([
        this.prisma.course.count({
          where: { instructorId: course.instructorId, deletedAt: null },
        }),
        this.prisma.courseEnrollment.count({
          where: {
            course: { instructorId: course.instructorId, deletedAt: null },
            status: { not: 'dropped' },
          },
        }),
        this.prisma.course.findMany({
          where: {
            instructorId: course.instructorId,
            deletedAt: null,
            id: { not: course.id },
          },
          take: 3,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            slug: true,
            thumbnailPath: true,
            _count: {
              select: { courseEnrollments: { where: { status: { not: 'dropped' } } } },
            },
            reviews: {
              where: { isApproved: true },
              select: { rating: true },
            },
          },
        }),
      ]);
      course.instructorStats = {
        courseCount: instructorCourseCount,
        studentCount: instructorStudentCount,
      };
      course.otherCourses = otherCourses.map((c: any) => {
        const ratings = (c.reviews || []).map((r: any) => r.rating);
        const avgRating = ratings.length
          ? Math.round((ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length) * 10) / 10
          : 0;
        return {
          id: c.id,
          title: c.title,
          slug: c.slug,
          thumbnailPath: c.thumbnailPath,
          enrollmentCount: c._count.courseEnrollments,
          reviewCount: ratings.length,
          avgRating,
        };
      });
    } else {
      course.instructorStats = null;
      course.otherCourses = [];
    }

    return course;
  }

  async update(id: string, tenantId: string, role: string, dto: UpdateCourseDto, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role !== 'super_admin') {
      if (course.tenantId !== tenantId) {
        throw new ForbiddenException('Bukan pemilik tenant');
      }
      // Instructor hanya boleh mengubah course yang dia ampu sendiri
      if (role === 'instructor' && course.instructorId !== userId) {
        throw new ForbiddenException('Anda bukan pengampu kursus ini');
      }
    }

    return this.prisma.course.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, tenantId: string, role: string, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role !== 'super_admin') {
      if (course.tenantId !== tenantId) {
        throw new ForbiddenException('Bukan pemilik tenant');
      }
      // Instructor hanya boleh menghapus course yang dia ampu sendiri
      if (role === 'instructor' && course.instructorId !== userId) {
        throw new ForbiddenException('Anda bukan pengampu kursus ini');
      }
    }

    // Soft delete
    return this.prisma.course.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // Public Landing Page & Katalog kursus per Tenant
  async getPublicCoursesByTenant(tenantSlug: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: tenantSlug },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant tidak ditemukan');
    }

    return this.prisma.course.findMany({
      where: {
        tenantId: tenant.id,
        visibility: 'public',
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailPath: true,
        description: true,
        level: true,
        estimatedDuration: true,
        category: {
          select: { name: true },
        },
      },
    });
  }

  async getPublicCourseDetail(tenantSlug: string, courseSlug: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: tenantSlug },
    });

    if (!tenant) {
      throw new NotFoundException('Institusi tidak ditemukan');
    }

    const course = await this.prisma.course.findFirst({
      where: {
        tenantId: tenant.id,
        slug: courseSlug,
        visibility: 'public',
        deletedAt: null,
      },
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: 'asc' },
              select: {
                id: true,
                title: true,
                slug: true,
                type: true,
                duration: true,
                isPreview: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    return course;
  }

  async getCategories(tenantId: string | null, role: string, queryTenantId?: string) {
    // super_admin boleh melihat semua / memfilter per tenant; user lain hanya se-tenant.
    if (role === 'super_admin') {
      const where = queryTenantId ? { tenantId: queryTenantId } : {};
      return this.prisma.courseCategory.findMany({
        where,
        orderBy: { name: 'asc' },
        include: { _count: { select: { courses: true } } },
      });
    }
    if (!tenantId) return [];
    return this.prisma.courseCategory.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { courses: true } } },
    });
  }

  /* ---------- Manajemen kategori (Opsi B: per-tenant, dikelola tenant_admin) ---------- */

  private slugifyCategory(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private resolveCategoryTenant(
    user: { role: string; tenantId: string | null },
    dtoTenantId?: string,
  ): string {
    if (user.role === 'super_admin') {
      if (!dtoTenantId) {
        throw new BadRequestException('tenantId wajib diisi untuk super_admin');
      }
      return dtoTenantId;
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }
    return user.tenantId;
  }

  private async findCategoryOrThrow(
    id: string,
    user: { role: string; tenantId: string | null },
  ) {
    const category = await this.prisma.courseCategory.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Kategori tidak ditemukan');
    }
    if (user.role !== 'super_admin' && category.tenantId !== user.tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }
    return category;
  }

  async createCategory(
    user: { id: string; role: string; tenantId: string | null },
    dto: { name: string; tenantId?: string },
  ) {
    const tenantId = this.resolveCategoryTenant(user, dto.tenantId);
    const name = dto.name.trim();
    const slug = this.slugifyCategory(name);
    if (!slug) {
      throw new BadRequestException('Nama kategori tidak valid');
    }
    const exists = await this.prisma.courseCategory.findUnique({
      where: { tenantId_slug: { tenantId, slug } },
    });
    if (exists) {
      throw new ConflictException('Kategori dengan nama tersebut sudah ada');
    }
    return this.prisma.courseCategory.create({
      data: { tenantId, name, slug },
    });
  }

  async renameCategory(
    user: { id: string; role: string; tenantId: string | null },
    id: string,
    name: string,
  ) {
    const category = await this.findCategoryOrThrow(id, user);
    const newName = name.trim();
    const slug = this.slugifyCategory(newName);
    if (!slug) {
      throw new BadRequestException('Nama kategori tidak valid');
    }
    const clash = await this.prisma.courseCategory.findUnique({
      where: { tenantId_slug: { tenantId: category.tenantId, slug } },
    });
    if (clash && clash.id !== id) {
      throw new ConflictException('Kategori dengan nama tersebut sudah ada');
    }
    return this.prisma.courseCategory.update({
      where: { id },
      data: { name: newName, slug },
    });
  }

  async deleteCategory(
    user: { id: string; role: string; tenantId: string | null },
    id: string,
  ) {
    const category = await this.prisma.courseCategory.findUnique({
      where: { id },
      include: { _count: { select: { courses: true } } },
    });
    if (!category) {
      throw new NotFoundException('Kategori tidak ditemukan');
    }
    if (user.role !== 'super_admin' && category.tenantId !== user.tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }
    const inUse = category._count.courses;
    if (inUse > 0) {
      throw new BadRequestException(
        `Kategori masih dipakai ${inUse} kelas. Pindahkan kelas-kelas tersebut ke kategori lain terlebih dahulu.`,
      );
    }
    await this.prisma.courseCategory.delete({ where: { id } });
    return category;
  }

  /**
   * Enroll manual oleh tenant_admin/super_admin (bukan self-enroll learner).
   * Idempotent: user yang sudah ter-enroll dilewati (upsert).
   */
  async enrollAsAdmin(
    adminTenantId: string,
    adminRole: string,
    courseId: string,
    userId: string,
    batchId?: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }
    if (adminRole !== 'super_admin' && course.tenantId !== adminTenantId) {
      throw new ForbiddenException('Akses ditolak ke kursus ini');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user || user.deletedAt) {
      throw new NotFoundException('User tidak ditemukan');
    }
    if (adminRole !== 'super_admin' && user.tenantId !== adminTenantId) {
      throw new ForbiddenException('User bukan anggota institusi ini');
    }
    if (user.role !== 'learner') {
      throw new BadRequestException('Hanya learner yang bisa di-enroll ke kursus');
    }

    let enrollmentBatchId: string | null = null;
    if (batchId) {
      const batch = await this.prisma.batch.findFirst({
        where: { id: batchId, deletedAt: null },
        include: { batchCourses: { select: { courseId: true } } },
      });
      if (!batch || batch.tenantId !== course.tenantId) {
        throw new BadRequestException('Batch tidak valid untuk kursus ini');
      }
      if (!batch.batchCourses.some((bc) => bc.courseId === courseId)) {
        throw new BadRequestException('Kursus ini tidak termasuk dalam batch tersebut');
      }
      enrollmentBatchId = batch.id;
    }

    const existingEnrollment = await this.prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true },
    });

    const enrollment = await this.prisma.courseEnrollment.upsert({
      where: {
        userId_courseId: { userId, courseId },
      },
      // Re-enroll learner yang dropped: aktifkan kembali; batchId hanya
      // diperbarui bila admin mengirim batch (jangan timpa batch lama dengan null)
      update: {
        status: 'active',
        ...(enrollmentBatchId !== null ? { batchId: enrollmentBatchId } : {}),
      },
      create: {
        tenantId: course.tenantId,
        userId,
        courseId,
        batchId: enrollmentBatchId,
        progressPercent: 0,
        status: 'active',
      },
    });

    // Notifikasi: enrollment baru oleh admin (bukan re-enroll)
    if (!existingEnrollment) {
      try {
        await this.notificationService.notify({
          userId,
          type: 'enrollment_new',
          title: `Kamu terdaftar di "${course.title}"`,
          body: `Admin mendaftarkanmu ke kelas ${course.title}. Mulai belajar sekarang dan pantau progresmu di dashboard.`,
          actionUrl: `/kelas/${courseId}`,
          courseId,
          tenantId: course.tenantId,
          sourceId: enrollment.id,
        });
      } catch (notifyErr) {
        console.error('Gagal membuat notifikasi enrollment:', notifyErr);
      }
    }

    return enrollment;
  }

  /**
   * Self-enroll untuk kelas UMUM (visibility public) oleh learner — tanpa approval.
   * Enrollment jalur mandiri: batchId null. Jika learner sudah ter-enroll via batch,
   * enrollment batch dipertahankan (tidak di-downgrade ke jalur mandiri).
   */
  async selfEnroll(userId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, tenantId: true, visibility: true, title: true },
    });
    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }
    if (course.visibility !== 'public') {
      throw new ForbiddenException('Kursus ini tidak terbuka untuk umum');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!user || user.status !== 'active') {
      throw new ForbiddenException('Akun tidak aktif');
    }

    const existing = await this.prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) {
      // Sudah ter-enroll (termasuk via batch) — jangan timpa/downgrade.
      // Bila pernah di-drop, aktifkan kembali tanpa me-reset progress.
      if (existing.status === 'dropped') {
        return this.prisma.courseEnrollment.update({
          where: { userId_courseId: { userId, courseId } },
          data: { status: 'active' },
        });
      }
      return existing;
    }

    const enrollment = await this.prisma.courseEnrollment.create({
      data: {
        tenantId: course.tenantId,
        userId,
        courseId,
        batchId: null,
        status: 'active',
        progressPercent: 0,
      },
    });

    // Notifikasi: enrollment baru jalur mandiri
    try {
      await this.notificationService.notify({
        userId,
        type: 'enrollment_new',
        title: `Kamu terdaftar di "${course.title}"`,
        body: `Selamat datang di kelas ${course.title}. Mulai belajar sekarang dan pantau progresmu di dashboard.`,
        actionUrl: `/kelas/${courseId}`,
        courseId,
        tenantId: course.tenantId,
        sourceId: enrollment.id,
      });
    } catch (notifyErr) {
      console.error('Gagal membuat notifikasi enrollment:', notifyErr);
    }

    return enrollment;
  }

  /**
   * Katalog publik lintas tenant: semua course visibility=public yang belum dihapus.
   * Tanpa guard — untuk halaman publik. Mendukung pagination + filter kategori.
   */
  async getPublicCatalog(q?: string, opts?: { page?: number; limit?: number; category?: string }) {
    const keyword = q?.trim() || undefined;
    const category = opts?.category?.trim() || undefined;
    const limit = Math.min(Math.max(opts?.limit || 12, 1), 50);
    const page = Math.max(opts?.page || 1, 1);
    const skip = (page - 1) * limit;
    const where: Prisma.CourseWhereInput = {
      visibility: 'public',
      deletedAt: null,
      ...(keyword ? { title: { contains: keyword, mode: 'insensitive' as const } } : {}),
      ...(category ? { category: { name: category } } : {}),
    };
    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        select: {
          id: true,
          title: true,
          slug: true,
          thumbnailPath: true,
          description: true,
          level: true,
          estimatedDuration: true,
          createdAt: true,
          tenant: { select: { name: true, slug: true } },
          category: { select: { name: true } },
          instructor: { select: { name: true } },
          _count: { select: { courseEnrollments: true } },
          sections: {
            select: {
              lessons: {
                where: { isPreview: true, deletedAt: null, videoYoutubeId: { not: null } },
                select: { videoYoutubeId: true },
                orderBy: { order: 'asc' },
                take: 1,
              },
            },
            orderBy: { order: 'asc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
      }),
      this.prisma.course.count({ where }),
    ]);
    // Flatten: ambil videoYoutubeId dari preview lesson pertama (untuk tombol trailer)
    const items = courses.map((c) => {
      const { sections, ...rest } = c;
      const previewYoutubeId =
        sections.flatMap((s) => s.lessons.map((l) => l.videoYoutubeId)).find(Boolean) ?? null;
      return { ...rest, previewYoutubeId };
    });
    return { items, total, page, limit, hasMore: skip + limit < total };
  }

  /**
   * Daftar kategori yang memiliki kelas publik — untuk filter dropdown halaman jelajah.
   * Tanpa guard — untuk halaman publik.
   */
  async getPublicCategories() {
    const cats = await this.prisma.courseCategory.findMany({
      where: { courses: { some: { visibility: 'public', deletedAt: null } } },
      select: {
        name: true,
        _count: { select: { courses: { where: { visibility: 'public', deletedAt: null } } } },
      },
      orderBy: { name: 'asc' },
    });
    return cats.map((c) => ({ name: c.name, count: c._count.courses }));
  }

  /**
   * Kelas dari institusi yang diikuti user — untuk tab "Dari Lembaga" di search navbar.
   * Definisi "diikuti": User.tenantId = X ATAU enrollment aktif di course milik tenant X.
   * Hanya course visibility public/tenant yang belum dihapus.
   */
  async searchMyInstitutions(userId: string, q?: string) {
    const keyword = q?.trim() || undefined;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { tenantId: true },
    });
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: { userId, status: { not: 'dropped' }, course: { deletedAt: null } },
      select: { course: { select: { tenantId: true } } },
    });
    const tenantIds = Array.from(
      new Set(
        [user?.tenantId, ...enrollments.map((e) => e.course.tenantId)].filter(
          (t): t is string => !!t,
        ),
      ),
    );
    if (!tenantIds.length) return [];
    return this.prisma.course.findMany({
      where: {
        tenantId: { in: tenantIds },
        visibility: { in: ['public', 'tenant'] },
        deletedAt: null,
        ...(keyword ? { title: { contains: keyword, mode: 'insensitive' as const } } : {}),
      },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailPath: true,
        estimatedDuration: true,
        createdAt: true,
        tenant: { select: { name: true, slug: true } },
        _count: { select: { courseEnrollments: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async getLearnerDashboard(userId: string, tenantId: string) {
    // 1. Get user enrollments with courses, sections, lessons, category, and batches
    const enrollments: any = await this.prisma.courseEnrollment.findMany({
      where: {
        userId,
        status: { not: 'dropped' },
        // Jangan tampilkan course yang sudah di-soft-delete
        course: { deletedAt: null },
      },
      include: {
        batch: true,
        course: {
          include: {
            category: true,
            tenant: { select: { name: true } },
            _count: {
              select: { courseEnrollments: true },
            },
            sections: {
              orderBy: { order: 'asc' },
              include: {
                lessons: {
                  where: { deletedAt: null },
                  orderBy: { order: 'asc' },
                },
              },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    // 2. Fetch all lesson progresses for this learner
    const allProgresses = await this.prisma.lessonProgress.findMany({
      where: { userId },
      include: {
        lesson: {
          select: { id: true, title: true, type: true, sectionId: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const completedLessonIds = new Set(
      allProgresses.filter((p) => p.isCompleted).map((p) => p.lessonId),
    );

    // Sertifikat milik user per course (untuk tombol Lihat/Klaim Sertifikat di kartu)
    const userCertificates = await this.prisma.certificate.findMany({
      where: { userId },
      select: { id: true, courseId: true, verificationToken: true },
    });
    const certIdByCourse = new Map(userCertificates.map((c) => [c.courseId, c.id]));
    const certTokenByCourse = new Map(userCertificates.map((c) => [c.courseId, c.verificationToken]));

    // 3. Format enrolled courses list with dynamic calculated stats
    const coursesData = enrollments.map((enr) => {
      const allLessons = enr.course.sections.flatMap((s) => s.lessons);
      const totalLessonsCount = allLessons.length;
      const completedCount = allLessons.filter((l) => completedLessonIds.has(l.id)).length;
      const calculatedProgress = totalLessonsCount > 0 ? Math.round((completedCount / totalLessonsCount) * 100) : 0;

      // Find latest accessed lesson or first uncompleted lesson
      const courseLessonIds = new Set(allLessons.map((l) => l.id));
      const latestProgress = allProgresses.find((p) => courseLessonIds.has(p.lessonId));
      let nextLesson: any = null;

      if (latestProgress) {
        nextLesson = allLessons.find((l) => l.id === latestProgress.lessonId) || null;
      }
      if (!nextLesson) {
        nextLesson = allLessons.find((l) => !completedLessonIds.has(l.id)) || allLessons[0] || null;
      }

      // Sync enrollment record in DB if out of sync
      if (enr.progressPercent !== calculatedProgress) {
        this.prisma.courseEnrollment.update({
          where: { id: enr.id },
          data: {
            progressPercent: calculatedProgress,
            status: calculatedProgress === 100 ? 'completed' : 'active',
            completedAt: calculatedProgress === 100 ? new Date() : null,
          },
        }).catch(() => { });
      }

      return {
        id: enr.course.id,
        title: enr.course.title,
        slug: enr.course.slug,
        description: enr.course.description,
        level: enr.course.level,
        thumbnail: enr.course.thumbnailPath || null,
        hasCertificate: enr.course.hasCertificate ?? true,
        certificateId: certIdByCourse.get(enr.course.id) ?? null,
        certificateToken: certTokenByCourse.get(enr.course.id) ?? null,
        category: enr.course.category?.name || 'General',
        batchName: enr.batch?.name || 'Mandiri',
        tenantName: enr.course.tenant?.name || null,
        previewYoutubeId: enr.course.previewYoutubeId || null,
        studentCount: enr.course._count?.courseEnrollments ?? 0,
        totalLessons: totalLessonsCount,
        completedLessons: completedCount,
        progressPercent: calculatedProgress,
        status: calculatedProgress === 100 ? 'completed' : 'active',
        nextLessonTitle: nextLesson?.title || 'Mulai Modul 1',
        nextLessonId: nextLesson?.id || null,
        nextLessonType: nextLesson?.type || 'video',
      };
    });

    // 4. Overall stats
    const totalCertificates = await this.prisma.certificate.count({
      where: { userId },
    });

    const quizAttempts = await this.prisma.quizAttempt.findMany({
      where: { userId },
      select: { score: true },
    });

    const averageQuizScore =
      quizAttempts.length > 0
        ? Math.round(
          (quizAttempts.reduce((acc, curr) => acc + Number(curr.score || 0), 0) / quizAttempts.length) * 10,
        ) / 10
        : 88.5;

    const completedCoursesCount = coursesData.filter((c) => c.progressPercent === 100).length;

    return {
      courses: coursesData,
      stats: {
        enrolledCount: coursesData.length,
        completedCount: completedCoursesCount,
        totalCompletedLessons: completedLessonIds.size,
        certificatesCount: completedCoursesCount,
        averageQuizScore: averageQuizScore,
      },
    };
  }
}
