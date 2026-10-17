import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitPlatformRatingDto } from './platform-rating.controller';

// Konfigurasi trigger — gampang diubah di satu tempat
const MIN_ACCOUNT_AGE_MS = 24 * 3600 * 1000; // 24 jam setelah daftar
const MAX_DISMISS = 3; // maksimal 3x "Nanti Saja"
const COOLDOWN_MS = 7 * 24 * 3600 * 1000; // jeda 7 hari antar kemunculan

// super_admin dikecualikan (internal, bukan pengguna produk)
export const PLATFORM_RATING_ROLES = ['learner', 'instructor', 'tenant_admin'];

@Injectable()
export class PlatformRatingService {
  constructor(private prisma: PrismaService) {}

  /**
   * Popup rating aplikasi muncul di dashboard ketika:
   * - role eligible (learner / instructor / tenant_admin)
   * - terdaftar >= 24 jam — kunjungan dashboard adalah bukti user sudah
   *   kembali, alias sesi ke-2 (tanpa perlu counter login tambahan)
   * - belum pernah kirim rating
   * - dismiss < 3x, dengan jeda >= 7 hari sejak terakhir ditolak
   */
  async getEligibility(userId: string, role: string) {
    if (!PLATFORM_RATING_ROLES.includes(role)) return { eligible: false };

    const [user, record] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
      this.prisma.platformRating.findUnique({ where: { userId } }),
    ]);

    if (!user) return { eligible: false };
    if (record?.rating != null) return { eligible: false };
    if (Date.now() - user.createdAt.getTime() < MIN_ACCOUNT_AGE_MS)
      return { eligible: false };
    if ((record?.dismissCount ?? 0) >= MAX_DISMISS) return { eligible: false };
    if (record?.lastShownAt && Date.now() - record.lastShownAt.getTime() < COOLDOWN_MS)
      return { eligible: false };

    return { eligible: true };
  }

  async submit(userId: string, role: string, dto: SubmitPlatformRatingDto) {
    const existing = await this.prisma.platformRating.findUnique({ where: { userId } });
    if (existing?.rating != null) throw new ConflictException('Rating sudah pernah dikirim');
    return this.prisma.platformRating.upsert({
      where: { userId },
      update: { role, rating: dto.rating, comment: dto.comment ?? null },
      create: { userId, role, rating: dto.rating, comment: dto.comment ?? null },
    });
  }

  async dismiss(userId: string, role: string) {
    const existing = await this.prisma.platformRating.findUnique({ where: { userId } });
    if (existing?.rating != null) return existing;
    return this.prisma.platformRating.upsert({
      where: { userId },
      update: { dismissCount: { increment: 1 }, lastShownAt: new Date() },
      create: { userId, role, dismissCount: 1, lastShownAt: new Date() },
    });
  }

  /**
   * Testimoni publik: rating bintang 5 + komentar, terbaru.
   * Tanpa auth — untuk section testimoni landing.
   */
  async findLatestPublic(take?: string) {
    const safeTake = Math.min(Math.max(Number(take) || 6, 1), 10);
    return this.prisma.platformRating.findMany({
      where: { rating: 5, comment: { not: null } },
      select: {
        rating: true,
        comment: true,
        createdAt: true,
        user: { select: { name: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: safeTake,
    });
  }
}
