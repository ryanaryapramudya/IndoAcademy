import { Controller, Get, Post, Delete, Body, Param, UseGuards, Request, NotFoundException, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { CreateReplyDto } from './dto/create-reply.dto';

@Controller('discussion')
export class DiscussionController {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // Gate akses diskusi: learner wajib ter-enroll aktif; staff sesuai tenant/peran
  private async assertCourseAccess(
    user: { id: string; role: string; tenantId: string | null },
    courseId: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, tenantId: true, instructorId: true, deletedAt: true },
    });
    if (!course || course.deletedAt) {
      throw new NotFoundException('Kelas tidak ditemukan');
    }
    if (user.role === 'super_admin') return;
    if (user.role === 'tenant_admin' && course.tenantId === user.tenantId) return;
    if (
      user.role === 'instructor' &&
      (course.instructorId === user.id || course.tenantId === user.tenantId)
    )
      return;
    if (user.role === 'learner') {
      const enrollment = await this.prisma.courseEnrollment.findFirst({
        where: { userId: user.id, courseId, status: { not: 'dropped' } },
        select: { id: true },
      });
      if (enrollment) return;
    }
    throw new ForbiddenException('Anda belum terdaftar di kelas ini');
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('course/:courseId')
  async getCourseTopics(@Request() req, @Param('courseId') courseId: string) {
    await this.assertCourseAccess(req.user, courseId);
    return this.prisma.discussionTopic.findMany({
      where: { courseId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        replies: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('topics')
  async createTopic(@Request() req, @Body() dto: CreateTopicDto) {
    await this.assertCourseAccess(req.user, dto.courseId);
    return this.prisma.discussionTopic.create({
      data: {
        courseId: dto.courseId,
        userId: req.user.id,
        title: dto.title,
        content: dto.content,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        replies: true,
      },
    });
  }

  // --- MODERASI (tenant_admin se-tenant, super_admin semua) ---
  // Menghapus topik otomatis menghapus seluruh reply-nya (onDelete: Cascade).
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Delete('topics/:id')
  async deleteTopic(@Request() req, @Param('id') id: string) {
    const topic = await this.prisma.discussionTopic.findUnique({
      where: { id },
      select: { id: true, course: { select: { tenantId: true } } },
    });
    if (!topic) {
      throw new NotFoundException('Topik tidak ditemukan');
    }
    if (req.user.role !== 'super_admin' && topic.course.tenantId !== req.user.tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }
    await this.prisma.discussionTopic.delete({ where: { id } });
    await this.audit.log(req.user, 'discussion.topic.delete', {
      entityType: 'discussion_topic',
      entityId: id,
      tenantId: topic.course.tenantId ?? req.user.tenantId ?? undefined,
    });
    return { message: 'Topik berhasil dihapus' };
  }

  // Menghapus reply induk otomatis menghapus balasan di bawahnya (onDelete: Cascade).
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Delete('replies/:id')
  async deleteReply(@Request() req, @Param('id') id: string) {
    const reply = await this.prisma.discussionReply.findUnique({
      where: { id },
      select: { id: true, topic: { select: { course: { select: { tenantId: true } } } } },
    });
    if (!reply) {
      throw new NotFoundException('Balasan tidak ditemukan');
    }
    if (req.user.role !== 'super_admin' && reply.topic.course.tenantId !== req.user.tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }
    await this.prisma.discussionReply.delete({ where: { id } });
    await this.audit.log(req.user, 'discussion.reply.delete', {
      entityType: 'discussion_reply',
      entityId: id,
      tenantId: reply.topic.course.tenantId ?? req.user.tenantId ?? undefined,
    });
    return { message: 'Balasan berhasil dihapus' };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('replies')
  async createReply(@Request() req, @Body() dto: CreateReplyDto) {
    const topic = await this.prisma.discussionTopic.findUnique({
      where: { id: dto.topicId },
      select: { courseId: true },
    });
    if (!topic) {
      throw new NotFoundException('Topik tidak ditemukan');
    }
    await this.assertCourseAccess(req.user, topic.courseId);
    return this.prisma.discussionReply.create({
      data: {
        topicId: dto.topicId,
        userId: req.user.id,
        content: dto.content,
        parentId: dto.parentId || null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });
  }
}
