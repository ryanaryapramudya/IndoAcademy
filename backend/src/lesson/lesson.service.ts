import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@Injectable()
export class LessonService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
  ) {}

  // --- SECTION CRUD ---
  async createSection(tenantId: string, role: string, dto: CreateSectionDto) {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role !== 'super_admin' && course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return this.prisma.courseSection.create({
      data: dto,
    });
  }

  async updateSection(id: string, tenantId: string, role: string, dto: UpdateSectionDto) {
    const section = await this.prisma.courseSection.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!section) {
      throw new NotFoundException('Seksi tidak ditemukan');
    }

    if (role !== 'super_admin' && section.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return this.prisma.courseSection.update({
      where: { id },
      data: dto,
    });
  }

  async removeSection(id: string, tenantId: string, role: string) {
    const section = await this.prisma.courseSection.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!section) {
      throw new NotFoundException('Seksi tidak ditemukan');
    }

    if (role !== 'super_admin' && section.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    const courseId = section.courseId;
    const deleted = await this.prisma.courseSection.delete({
      where: { id },
    });
    await this.recalculateCourseDuration(courseId);
    return deleted;
  }

  // --- LESSON CRUD ---
  async createLesson(tenantId: string, role: string, dto: CreateLessonDto) {
    const section = await this.prisma.courseSection.findUnique({
      where: { id: dto.sectionId },
      include: { course: true },
    });

    if (!section) {
      throw new NotFoundException('Seksi tidak ditemukan');
    }

    if (role !== 'super_admin' && section.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    const created = await this.prisma.lesson.create({
      data: {
        ...dto,
        duration: dto.duration ?? 600,
        order: dto.order ?? 1,
        releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : null,
      },
    });

    await this.recalculateCourseDuration(section.courseId);
    return created;
  }

  async updateLesson(id: string, tenantId: string, role: string, dto: UpdateLessonDto) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: { section: { include: { course: true } } },
    });

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Materi tidak ditemukan');
    }

    if (role !== 'super_admin' && lesson.section.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    const updated = await this.prisma.lesson.update({
      where: { id },
      data: {
        ...dto,
        releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : undefined,
      },
    });

    if (lesson.section?.courseId) {
      await this.recalculateCourseDuration(lesson.section.courseId);
    }
    return updated;
  }

  async removeLesson(id: string, tenantId: string, role: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: { section: { include: { course: true } } },
    });

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Materi tidak ditemukan');
    }

    if (role !== 'super_admin' && lesson.section.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    // Soft delete
    const removed = await this.prisma.lesson.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    if (lesson.section?.courseId) {
      await this.recalculateCourseDuration(lesson.section.courseId);
    }
    return removed;
  }

  async reorderLessons(tenantId: string, role: string, lessonIds: string[]) {
    if (!lessonIds || !Array.isArray(lessonIds) || lessonIds.length === 0) {
      return { success: true };
    }

    // Validasi SEMUA id (bukan hanya yang pertama): cegah cross-tenant write
    // dan reorder lintas section yang merusak urutan
    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: lessonIds } },
      include: { section: { include: { course: { select: { tenantId: true } } } } },
    });

    if (lessons.length !== lessonIds.length) {
      throw new NotFoundException('Sebagian materi tidak ditemukan');
    }

    const sectionId = lessons[0].sectionId;
    for (const lesson of lessons) {
      if (role !== 'super_admin' && lesson.section.course.tenantId !== tenantId) {
        throw new ForbiddenException('Akses ditolak');
      }
      if (lesson.sectionId !== sectionId) {
        throw new BadRequestException('Semua materi harus berasal dari section yang sama');
      }
    }

    const updates = lessonIds.map((id, index) =>
      this.prisma.lesson.update({
        where: { id },
        data: { order: index + 1 },
      }),
    );

    await this.prisma.$transaction(updates);
    return { success: true };
  }

  async reorderSections(tenantId: string, role: string, sectionIds: string[]) {
    if (!sectionIds || !Array.isArray(sectionIds) || sectionIds.length === 0) {
      return { success: true };
    }

    // Validasi SEMUA id (bukan hanya yang pertama): cegah cross-tenant write
    // dan reorder lintas course yang merusak urutan
    const sections = await this.prisma.courseSection.findMany({
      where: { id: { in: sectionIds } },
      include: { course: { select: { tenantId: true } } },
    });

    if (sections.length !== sectionIds.length) {
      throw new NotFoundException('Sebagian section tidak ditemukan');
    }

    const courseId = sections[0].courseId;
    for (const section of sections) {
      if (role !== 'super_admin' && section.course.tenantId !== tenantId) {
        throw new ForbiddenException('Akses ditolak');
      }
      if (section.courseId !== courseId) {
        throw new BadRequestException('Semua section harus berasal dari course yang sama');
      }
    }

    const updates = sectionIds.map((id, index) =>
      this.prisma.courseSection.update({
        where: { id },
        data: { order: index + 1 },
      }),
    );

    await this.prisma.$transaction(updates);
    return { success: true };
  }

  private async recalculateCourseDuration(courseId: string) {
    try {
      const lessons = await this.prisma.lesson.findMany({
        where: {
          section: { courseId },
          deletedAt: null,
        },
        select: { duration: true },
      });
      const totalSeconds = lessons.reduce((acc, curr) => acc + (curr.duration || 0), 0);
      const totalMinutes = Math.round(totalSeconds / 60);

      await this.prisma.course.update({
        where: { id: courseId },
        data: { estimatedDuration: totalMinutes },
      });
    } catch (err) {
      console.error('Gagal mengkalkulasi ulang estimasi durasi kursus:', err);
    }
  }

  async findOne(id: string, userId: string, tenantId: string, role: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        section: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Materi tidak ditemukan');
    }

    // Global learner (tenantId null): lewati cek tenant — enrollment di bawah adalah gate akses yang sah
    if (role !== 'super_admin' && role !== 'learner' && lesson.section.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    // Jika perannya adalah learner, jalankan validasi Drip Content
    if (role === 'learner') {
      const enrollment = await this.prisma.courseEnrollment.findUnique({
        where: {
          userId_courseId: {
            userId,
            courseId: lesson.section.courseId,
          },
        },
      });

      if (!enrollment || enrollment.status === 'dropped') {
        throw new ForbiddenException('Anda belum terdaftar di kelas ini');
      }

      const now = new Date();
      if (lesson.releaseType === 'specific_date' && lesson.releaseDate) {
        if (now < new Date(lesson.releaseDate)) {
          throw new ForbiddenException(
            `Materi ini dikunci dan baru akan dibuka pada tanggal ${lesson.releaseDate.toLocaleDateString('id-ID')}`
          );
        }
      } else if (lesson.releaseType === 'days_after_enrollment' && lesson.releaseDays) {
        const releaseTime = new Date(enrollment.enrolledAt);
        releaseTime.setDate(releaseTime.getDate() + lesson.releaseDays);
        if (now < releaseTime) {
          const diffMs = releaseTime.getTime() - now.getTime();
          const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
          throw new ForbiddenException(
            `Materi ini dikunci dan baru akan dibuka ${diffDays} hari lagi`
          );
        }
      }

      if (lesson.prerequisiteLessonId) {
        const prereqProgress = await this.prisma.lessonProgress.findUnique({
          where: {
            userId_lessonId: {
              userId,
              lessonId: lesson.prerequisiteLessonId,
            },
          },
        });

        if (!prereqProgress || !prereqProgress.isCompleted) {
          const prereqLesson = await this.prisma.lesson.findUnique({
            where: { id: lesson.prerequisiteLessonId },
            select: { title: true },
          });
          throw new ForbiddenException(
            `Anda harus menyelesaikan materi "${prereqLesson?.title || 'sebelumnya'}" terlebih dahulu`
          );
        }
      }
    }

    return lesson;
  }

  // --- LESSON PROGRESS TRACKING ---
  async updateProgress(
    userId: string,
    lessonId: string,
    lastWatchedPosition: number,
    isCompleted: boolean,
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { section: { select: { courseId: true } } },
    });

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Materi tidak ditemukan');
    }

    // Wajib ter-enroll aktif di course terkait — tanpa ini siapa pun bisa
    // menandai selesai lesson course apapun dan memicu progres 100%
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: {
        userId,
        courseId: lesson.section.courseId,
        status: { not: 'dropped' },
      },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda belum terdaftar di kelas ini');
    }

    // Upsert lesson progress
    const progress = await this.prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId,
          lessonId,
        },
      },
      update: {
        lastWatchedPosition,
        isCompleted: isCompleted ? true : undefined,
        completedAt: isCompleted ? new Date() : undefined,
      },
      create: {
        userId,
        lessonId,
        lastWatchedPosition,
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    // Hitung ulang total progres kursus siswa secara asinkron
    await this.recalculateCourseProgress(userId, lesson.sectionId);

    return progress;
  }

  private async recalculateCourseProgress(userId: string, sectionId: string) {
    try {
      const section = await this.prisma.courseSection.findUnique({
        where: { id: sectionId },
        select: { courseId: true },
      });

      if (!section) return;

      const courseId = section.courseId;

      // Dapatkan semua lesson di kursus ini
      const lessons = await this.prisma.lesson.findMany({
        where: {
          section: { courseId },
          deletedAt: null,
        },
        select: { id: true },
      });

      const totalLessons = lessons.length;
      if (totalLessons === 0) return;

      const lessonIds = lessons.map((l) => l.id);

      // Hitung berapa yang sudah selesai oleh siswa ini
      const completedCount = await this.prisma.lessonProgress.count({
        where: {
          userId,
          lessonId: { in: lessonIds },
          isCompleted: true,
        },
      });

      const progressPercent = Math.round((completedCount / totalLessons) * 100);

      // Update tabel course_enrollments
      await this.prisma.courseEnrollment.updateMany({
        where: {
          userId,
          courseId,
        },
        data: {
          progressPercent,
          completedAt: progressPercent === 100 ? new Date() : null,
          status: progressPercent === 100 ? 'completed' : 'active',
        },
      });

      // Auto-issue certificate immediately when progress reaches 100%
      if (progressPercent === 100) {
        const existingCert = await this.prisma.certificate.findFirst({
          where: { userId, courseId },
        });

        if (!existingCert) {
          const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { tenantId: true } });
          const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { tenantId: true } });
          const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
          const randStr = Math.random().toString(36).substring(2, 6).toUpperCase();
          const certificateNumber = `CERT-EDF-${dateStr}-${randStr}`;
          const verificationToken = `token-${Math.random().toString(36).substring(2, 15)}-${Math.random().toString(36).substring(2, 15)}`;

          const tenantId = user?.tenantId || course?.tenantId || 'default';

          const autoCert = await this.prisma.certificate.create({
            data: {
              tenantId,
              userId,
              courseId,
              certificateNumber,
              verificationToken,
              filePath: `certificates/${certificateNumber}`,
            },
          });

          // Notifikasi: sertifikat terbit otomatis (idempoten via sourceId)
          try {
            const certCourse = await this.prisma.course.findUnique({
              where: { id: courseId },
              select: { title: true },
            });
            await this.notificationService.notify({
              userId,
              type: 'certificate_issued',
              title: `Sertifikat ${certCourse?.title ?? 'kelas'} sudah terbit`,
              body: `Selamat! Kamu telah menyelesaikan kelas ${certCourse?.title ?? 'ini'}. Sertifikatmu sudah tersimpan di dompet sertifikat.`,
              actionUrl: '/certificates',
              courseId,
              tenantId,
              sourceId: autoCert.id,
            });
          } catch (notifyErr) {
            console.error('Gagal membuat notifikasi sertifikat:', notifyErr);
          }
        }
      }
    } catch (err) {
      console.error('Gagal menghitung ulang progres kursus & sertifikat:', err);
    }
  }
}
