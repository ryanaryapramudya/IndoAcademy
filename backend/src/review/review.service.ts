import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewService {
  constructor(private prisma: PrismaService) {}

  async findMyReview(userId: string, courseId: string) {
    return this.prisma.review.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true, rating: true, comment: true, isApproved: true, createdAt: true },
    });
  }

  async createReview(userId: string, dto: CreateReviewDto) {
    // Hanya siswa yang ter-enroll aktif yang boleh mengulas
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { userId, courseId: dto.courseId, status: { not: 'dropped' } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda belum terdaftar di kelas ini');
    }
    return this.prisma.review.upsert({
      where: {
        userId_courseId: {
          userId,
          courseId: dto.courseId,
        },
      },
      update: {
        rating: dto.rating,
        comment: dto.comment,
        isApproved: false,
      },
      create: {
        userId,
        courseId: dto.courseId,
        rating: dto.rating,
        comment: dto.comment,
        isApproved: false,
      },
    });
  }

  /**
   * Ulasan yang sudah di-approve untuk sebuah course — PUBLIK (tanpa login).
   * Hanya isApproved: true, tanpa data sensitif (email disembunyikan).
   */
  async findApprovedByCourse(courseId: string) {
    return this.prisma.review.findMany({
      where: { courseId, isApproved: true },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        user: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Testimoni terbaru lintas platform — PUBLIK (tanpa login).
   * Untuk halaman auth/landing: ulasan approved terbaru, diutamakan rating 5.
   */
  async findLatestApproved(take = 5) {
    const safeTake = Math.min(Math.max(Number(take) || 5, 1), 10);
    return this.prisma.review.findMany({
      where: { isApproved: true, rating: 5 },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        user: { select: { name: true } },
        course: { select: { title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: safeTake,
    });
  }

  async findPendingReviews(tenantId: string, role?: string) {
    const where: any = { isApproved: false };
    // super_admin melihat semua tenant; tenant_admin hanya tenantnya
    if (role !== 'super_admin') {
      where.course = { tenantId };
    }
    return this.prisma.review.findMany({
      where,
      include: {
        user: { select: { name: true, email: true } },
        course: { select: { title: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveReview(id: string, tenantId: string, role?: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!review) {
      throw new NotFoundException('Review tidak ditemukan');
    }

    if (role !== 'super_admin' && review.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return this.prisma.review.update({
      where: { id },
      data: { isApproved: true },
    });
  }

  async deleteReview(id: string, tenantId: string, role?: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!review) {
      throw new NotFoundException('Review tidak ditemukan');
    }

    if (role !== 'super_admin' && review.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return this.prisma.review.delete({
      where: { id },
    });
  }
}
