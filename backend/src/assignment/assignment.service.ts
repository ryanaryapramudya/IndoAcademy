import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';
import { GradeSubmissionDto } from './dto/grade-submission.dto';

@Injectable()
export class AssignmentService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
  ) {}

  // --- ASSIGNMENTS CRUD (Instructors / Admins) ---
  async create(tenantId: string, role: string, dto: CreateAssignmentDto) {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role !== 'super_admin' && course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return this.prisma.assignment.create({
      data: {
        ...dto,
        dueDate: new Date(dto.dueDate),
      },
    });
  }

  async findAllByCourse(courseId: string, tenantId: string, role: string, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role === 'learner') {
      // Learner wajib ter-enroll aktif — daftar tugas bukan jalur discovery
      const enrollment = userId
        ? await this.prisma.courseEnrollment.findFirst({
            where: { userId, courseId, status: { not: 'dropped' } },
            select: { id: true },
          })
        : null;
      if (!enrollment) {
        throw new ForbiddenException('Anda belum terdaftar di kelas ini');
      }
    } else if (role !== 'super_admin' && course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return this.prisma.assignment.findMany({
      where: { courseId, deletedAt: null },
      orderBy: { dueDate: 'asc' },
    });
  }

  // --- SUBMISSIONS (Learners) ---
  async submit(userId: string, tenantId: string, dto: SubmitAssignmentDto) {
    let assignment = await this.prisma.assignment.findUnique({
      where: { id: dto.assignmentId },
      include: { course: true },
    });

    // Bridge: tugas bisa dibuat langsung sebagai Lesson tipe assignment.
    // Cari dulu lesson-nya, tapi JANGAN buat row sebelum lolos gate enrollment.
    let lessonBridge: any = null;
    if (!assignment) {
      const lesson = await this.prisma.lesson.findUnique({
        where: { id: dto.assignmentId },
        include: { section: true },
      });
      if (lesson && !lesson.deletedAt) {
        lessonBridge = lesson;
      }
    }

    const courseId = assignment ? assignment.courseId : lessonBridge?.section?.courseId;

    if ((!assignment && !lessonBridge) || assignment?.deletedAt) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }

    // Wajib ter-enroll aktif — auto-enroll DIHAPUS karena meniadakan model
    // visibility (sebelumnya submit ke assignment course private = self-enroll gratis)
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { userId, courseId, status: { not: 'dropped' } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda belum terdaftar di kelas ini');
    }

    // Bridge: buat row assignment dari lesson (hanya untuk yang ter-enroll)
    if (!assignment && lessonBridge) {
      let parsed: any = {};
      if (lessonBridge.content) {
        try { parsed = JSON.parse(lessonBridge.content); } catch (_) {}
      }

      let mappedSubmissionType: 'file' | 'text' | 'link' | 'any' = 'any';
      if (parsed.submissionType === 'url' || parsed.submissionType === 'link') {
        mappedSubmissionType = 'link';
      } else if (parsed.submissionType === 'text' || parsed.submissionType === 'essay') {
        mappedSubmissionType = 'text';
      } else if (parsed.submissionType === 'file') {
        mappedSubmissionType = 'file';
      }

      try {
        assignment = await this.prisma.assignment.create({
          data: {
            id: lessonBridge.id,
            courseId: lessonBridge.section.courseId,
            title: lessonBridge.title,
            instruction: parsed.instructions || lessonBridge.description || 'Tugas Praktik Evaluasi',
            dueDate: new Date(Date.now() + 86400000 * 30),
            maxGrade: typeof parsed.maxScore === 'number' ? parsed.maxScore : 100,
            submissionType: mappedSubmissionType,
          },
          include: { course: true },
        });
      } catch (e) {
        // Balapan antar request: row sudah dibuat request lain — ambil ulang
        assignment = await this.prisma.assignment.findUnique({
          where: { id: dto.assignmentId },
          include: { course: true },
        });
      }
    }

    if (!assignment || assignment.deletedAt) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }

    const existingSubmission = await this.prisma.assignmentSubmission.findUnique({
      where: { assignmentId_userId: { assignmentId: assignment.id, userId } },
      select: { id: true },
    });

    // Upsert submission
    const submission = await this.prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_userId: {
          assignmentId: assignment.id,
          userId,
        },
      },
      update: {
        filePath: dto.filePath,
        textAnswer: dto.textAnswer,
        linkUrl: dto.linkUrl,
        submittedAt: new Date(),
        status: 'pending', // Reset status kembali ke pending saat di-update/revisi
      },
      create: {
        assignmentId: assignment.id,
        userId,
        filePath: dto.filePath,
        textAnswer: dto.textAnswer,
        linkUrl: dto.linkUrl,
        status: 'pending',
      },
      include: {
        assignment: true,
      },
    });

    // Notifikasi ke instruktur hanya untuk submission BARU (bukan revisi)
    if (!existingSubmission && assignment.course.instructorId) {
      try {
        const student = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        await this.notificationService.notify({
          userId: assignment.course.instructorId,
          type: 'assignment_submitted',
          title: `Tugas baru dari ${student?.name ?? 'siswa'}`,
          body: `${student?.name ?? 'Seorang siswa'} mengumpulkan tugas "${assignment.title}".`,
          actionUrl: '/instructor/submissions',
          courseId: assignment.courseId,
          tenantId: assignment.course.tenantId,
          sourceId: submission.id,
        });
      } catch (notifyErr) {
        console.error('Gagal membuat notifikasi submission:', notifyErr);
      }
    }

    return submission;
  }

  async findMySubmission(userId: string, assignmentOrLessonId: string) {
    let submission = await this.prisma.assignmentSubmission.findFirst({
      where: {
        assignmentId: assignmentOrLessonId,
        userId,
      },
      include: {
        assignment: true,
      },
    });

    if (!submission) {
      submission = await this.prisma.assignmentSubmission.findFirst({
        where: {
          userId,
          assignment: {
            id: assignmentOrLessonId,
          },
        },
        include: {
          assignment: true,
        },
      });
    }

    return submission;
  }

  async findLearnerSubmissions(userId: string) {
    return this.prisma.assignmentSubmission.findMany({
      where: { userId },
      include: {
        assignment: {
          select: { title: true, dueDate: true, maxGrade: true },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
  }

  // --- GRADING (Instructors) ---
  async findSubmissionsToGrade(instructorId: string, tenantId: string, role?: string, status?: string) {
    const targetStatus = status && status !== 'all' ? (status as any) : undefined;
    const whereClause: any = {};
    if (targetStatus) {
      whereClause.status = targetStatus;
    }

    // Fail-closed: staff non-super_admin wajib punya tenantId.
    // Sebelumnya: instructor global (tenantId null) melihat submission SEMUA tenant.
    if (role !== 'super_admin' && !tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    if (role !== 'super_admin') {
      whereClause.assignment = {
        course: { tenantId },
      };
    }

    return this.prisma.assignmentSubmission.findMany({
      where: whereClause,
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarPath: true },
        },
        assignment: {
          select: {
            id: true,
            title: true,
            maxGrade: true,
            submissionType: true,
            courseId: true,
            course: {
              select: { id: true, title: true },
            },
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async grade(submissionId: string, instructorId: string, tenantId: string, role: string, dto: GradeSubmissionDto) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: { course: true },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission tugas tidak ditemukan');
    }

    // Fail-closed: staff non-super_admin wajib punya tenantId.
    // Sebelumnya: instructor global (tenantId null) bisa menilai submission SEMUA tenant.
    if (role !== 'super_admin' && !tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    if (role !== 'super_admin' && submission.assignment.course.tenantId !== tenantId) {
      throw new ForbiddenException('Akses ditolak');
    }

    const updated = await this.prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: {
        grade: Number(dto.grade),
        mentorFeedback: dto.mentorFeedback,
        feedbackAttachmentPath: dto.feedbackAttachmentPath,
        status: dto.status || 'graded',
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        assignment: {
          select: {
            id: true,
            title: true,
            maxGrade: true,
            course: { select: { id: true, title: true, tenantId: true } },
          },
        },
      },
    });

    // Notifikasi: tugas dinilai — hanya saat transisi ke status graded (bukan nilai ulang)
    if (submission.status !== 'graded' && updated.status === 'graded') {
      try {
        await this.notificationService.notify({
          userId: updated.user.id,
          type: 'assignment_graded',
          title: `Tugas "${updated.assignment.title}" dinilai`,
          body: `Nilai: ${updated.grade}/${updated.assignment.maxGrade ?? 100}` +
            (updated.mentorFeedback ? `\nFeedback mentor: "${updated.mentorFeedback}"` : ''),
          actionUrl: `/kelas/${updated.assignment.course.id}`,
          courseId: updated.assignment.course.id,
          tenantId: updated.assignment.course.tenantId,
          sourceId: updated.id,
        });
      } catch (notifyErr) {
        console.error('Gagal membuat notifikasi tugas dinilai:', notifyErr);
      }
    }

    // Auto mark progress jika berelasi dengan modul materi
    try {
      await this.prisma.lessonProgress.upsert({
        where: {
          userId_lessonId: {
            userId: submission.userId,
            lessonId: submission.assignmentId,
          },
        },
        create: {
          userId: submission.userId,
          lessonId: submission.assignmentId,
          isCompleted: true,
        },
        update: {
          isCompleted: true,
        },
      });
    } catch (_) {}

    return updated;
  }
}
