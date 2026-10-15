import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ReviewService } from './review.service';
import { AuditService } from '../auth/audit.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Controller('reviews')
export class ReviewController {
  constructor(
    private readonly reviewService: ReviewService,
    private readonly audit: AuditService,
  ) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('learner')
  @Post()
  async create(@Request() req, @Body() dto: CreateReviewDto) {
    return this.reviewService.createReview(req.user.id, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Get('pending')
  async getPending(@Request() req) {
    return this.reviewService.findPendingReviews(req.user.tenantId, req.user.role);
  }

  // Ulasan milik user yang sedang login untuk sebuah course — untuk status "Ubah" vs "Beri".
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('learner')
  @Get('my/:courseId')
  async getMyReview(@Request() req, @Param('courseId') courseId: string) {
    return this.reviewService.findMyReview(req.user.id, courseId);
  }

  // Daftar ulasan yang SUDAH di-approve untuk sebuah course — PUBLIK, tanpa login.
  // Ditaruh sebelum route ber-parameter agar tidak tertelan ':id'.
  @Get('course/:courseId')
  async getApprovedByCourse(@Param('courseId') courseId: string) {
    return this.reviewService.findApprovedByCourse(courseId);
  }

  // Testimoni terbaru lintas platform — PUBLIK, tanpa login (untuk halaman auth/landing).
  @Get('public/latest')
  async getLatest(@Query('take') take?: string) {
    return this.reviewService.findLatestApproved(take ? Number(take) : 5);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Put(':id/approve')
  async approve(@Request() req, @Param('id') id: string) {
    const review = await this.reviewService.approveReview(id, req.user.tenantId, req.user.role);
    await this.audit.log(req.user, 'review.approve', {
      entityType: 'review',
      entityId: id,
      tenantId: req.user.tenantId ?? undefined,
      metadata: { courseId: review.courseId },
    });
    return review;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Delete(':id')
  async delete(@Request() req, @Param('id') id: string) {
    const review = await this.reviewService.deleteReview(id, req.user.tenantId, req.user.role);
    await this.audit.log(req.user, 'review.delete', {
      entityType: 'review',
      entityId: id,
      tenantId: req.user.tenantId ?? undefined,
      metadata: { courseId: review.courseId },
    });
    return review;
  }
}
