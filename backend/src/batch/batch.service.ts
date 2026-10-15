import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { UpdateBatchDto } from './dto/update-batch.dto';
import { DuplicateBatchDto } from './dto/duplicate-batch.dto';

const courseSelect = { id: true, title: true, deletedAt: true };

@Injectable()
export class BatchService {
  constructor(private prisma: PrismaService) {}

  /** Ubah shape batchCourses -> courses: [{ id, title }] — sembunyikan course yang di-soft-delete */
  private withCourses(batch: any) {
    const { batchCourses, ...rest } = batch;
    return {
      ...rest,
      courses: (batchCourses || [])
        .map((bc: any) => bc.course)
        .filter((c: any) => c && !c.deletedAt),
    };
  }

  /** Validasi semua courseIds milik tenant & belum dihapus */
  private async validateCourseIds(courseIds: string[], tenantId: string): Promise<string[]> {
    const unique = [...new Set(courseIds)];
    if (unique.length === 0) {
      throw new BadRequestException('Pilih minimal satu kursus untuk batch ini');
    }
    const courses = await this.prisma.course.findMany({
      where: { id: { in: unique }, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (courses.length !== unique.length) {
      throw new BadRequestException('Ada kursus yang tidak valid atau bukan milik institusi ini');
    }
    return unique;
  }

  async findAll(tenantId: string, role: string) {
    const whereClause: any = { deletedAt: null };
    if (role !== 'super_admin') {
      whereClause.tenantId = tenantId;
    }

    const batches = await this.prisma.batch.findMany({
      where: whereClause,
      include: {
        batchCourses: {
          include: { course: { select: courseSelect } },
        },
        _count: {
          select: {
            courseEnrollments: true,
          },
        },
      },
      orderBy: {
        startDate: 'desc',
      },
    });
    return batches.map((b) => this.withCourses(b));
  }

  async findOne(id: string, tenantId: string, role: string) {
    const batch = await this.prisma.batch.findFirst({
      where: { id, deletedAt: null },
      include: {
        batchCourses: {
          include: { course: { select: courseSelect } },
        },
        courseEnrollments: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                status: true,
                avatarPath: true,
              },
            },
          },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Batch tidak ditemukan');
    }

    if (role !== 'super_admin' && batch.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak ke data batch ini');
    }

    return this.withCourses(batch);
  }

  async create(tenantId: string, dto: CreateBatchDto) {
    const courseIds = await this.validateCourseIds(dto.courseIds, tenantId);

    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (end < start) {
      throw new BadRequestException('Tanggal selesai tidak boleh sebelum tanggal mulai');
    }

    const batch = await this.prisma.$transaction(async (tx) => {
      const created = await tx.batch.create({
        data: {
          name: dto.name,
          tenantId,
          startDate: start,
          endDate: end,
          groupChatUrl: dto.groupChatUrl || null,
        },
      });
      await tx.batchCourse.createMany({
        data: courseIds.map((courseId) => ({ batchId: created.id, courseId })),
      });
      return tx.batch.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          batchCourses: { include: { course: { select: courseSelect } } },
        },
      });
    });
    return this.withCourses(batch);
  }

  async update(id: string, tenantId: string, role: string, dto: UpdateBatchDto) {
    const batch = await this.prisma.batch.findUnique({
      where: { id },
    });

    if (!batch || batch.deletedAt) {
      throw new NotFoundException('Batch tidak ditemukan');
    }

    if (role !== 'super_admin' && batch.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak untuk mengubah batch ini');
    }

    const { courseIds, startDate, endDate, ...rest } = dto;
    const updateData: any = { ...rest };
    if (startDate) updateData.startDate = new Date(startDate);
    if (endDate) updateData.endDate = new Date(endDate);

    const start = updateData.startDate || batch.startDate;
    const end = updateData.endDate || batch.endDate;
    if (end < start) {
      throw new BadRequestException('Tanggal selesai tidak boleh sebelum tanggal mulai');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (courseIds !== undefined) {
        const validIds = await this.validateCourseIds(courseIds, batch.tenantId);
        await tx.batchCourse.deleteMany({ where: { batchId: id } });
        await tx.batchCourse.createMany({
          data: validIds.map((courseId) => ({ batchId: id, courseId })),
        });
      }
      await tx.batch.update({ where: { id }, data: updateData });
      return tx.batch.findUniqueOrThrow({
        where: { id },
        include: {
          batchCourses: { include: { course: { select: courseSelect } } },
        },
      });
    });
    return this.withCourses(updated);
  }

  async duplicate(id: string, tenantId: string, role: string, dto: DuplicateBatchDto) {
    const batch = await this.prisma.batch.findUnique({
      where: { id },
      // Jangan ikutkan course yang sudah di-soft-delete saat duplikat
      include: { batchCourses: { where: { course: { deletedAt: null } }, select: { courseId: true } } },
    });

    if (!batch || batch.deletedAt) {
      throw new NotFoundException('Batch tidak ditemukan');
    }

    if (role !== 'super_admin' && batch.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak untuk menduplikat batch ini');
    }

    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (end < start) {
      throw new BadRequestException('Tanggal selesai tidak boleh sebelum tanggal mulai');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const dupe = await tx.batch.create({
        data: {
          name: dto.name,
          tenantId: batch.tenantId,
          startDate: start,
          endDate: end,
          groupChatUrl: batch.groupChatUrl,
        },
      });
      if (batch.batchCourses.length > 0) {
        await tx.batchCourse.createMany({
          data: batch.batchCourses.map((bc) => ({ batchId: dupe.id, courseId: bc.courseId })),
        });
      }
      return tx.batch.findUniqueOrThrow({
        where: { id: dupe.id },
        include: {
          batchCourses: { include: { course: { select: courseSelect } } },
        },
      });
    });
    return this.withCourses(created);
  }

  async remove(id: string, tenantId: string, role: string) {
    const batch = await this.prisma.batch.findUnique({
      where: { id },
    });

    if (!batch || batch.deletedAt) {
      throw new NotFoundException('Batch tidak ditemukan');
    }

    if (role !== 'super_admin' && batch.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak untuk menghapus batch ini');
    }

    return this.prisma.batch.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  /** Tambah satu course ke batch existing (tenant_admin). */
  async addCourseToBatch(batchId: string, courseId: string, tenantId: string, role: string) {
    const batch = await this.prisma.batch.findUnique({ where: { id: batchId } });
    if (!batch || batch.deletedAt) {
      throw new NotFoundException('Batch tidak ditemukan');
    }
    if (role !== 'super_admin' && batch.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak untuk batch ini');
    }
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, tenantId: batch.tenantId, deletedAt: null },
      select: { id: true, title: true },
    });
    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan di institusi ini');
    }
    const existing = await this.prisma.batchCourse.findUnique({
      where: { batchId_courseId: { batchId, courseId } },
    });
    if (existing) {
      throw new BadRequestException('Kursus ini sudah ada di batch');
    }
    await this.prisma.batchCourse.create({ data: { batchId, courseId } });
    return { added: true, batchId, courseId, courseTitle: course.title };
  }
}
