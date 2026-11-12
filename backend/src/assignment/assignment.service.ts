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
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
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

  // ---------- TAB TUGAS KELOLA KELAS ----------

  // Penjaga akses kelola course — pola sama dengan loadCourseForManage di
  // CourseService (model ketat: 1 course = 1 mentor).
  private async assertCourseManageAccess(
    courseId: string,
    user: { id: string; role: string; tenantId?: string },
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (user.role !== 'super_admin') {
      if (course.tenantId !== user.tenantId) {
        throw new ForbiddenException('Bukan pemilik tenant');
      }
      if (user.role === 'instructor' && course.instructorId !== user.id) {
        throw new ForbiddenException('Anda bukan pengampu kursus ini');
      }
    }

    return course;
  }

  async getCourseAssignmentsOverview(
    courseId: string,
    user: { id: string; role: string; tenantId?: string },
  ) {
    await this.assertCourseManageAccess(courseId, user);

    const totalStudents = await this.prisma.courseEnrollment.count({
      where: { courseId, status: { not: 'dropped' } },
    });

    const assignments = await this.prisma.assignment.findMany({
      where: { courseId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        submissions: { select: { status: true, grade: true } },
      },
    });

    // Tugas hasil bridge tersimpan dengan id = id lesson sumbernya.
    // Ambil judul bab/lesson sumbernya bila memang ada lesson dengan id itu.
    const lessonSources = assignments.length
      ? await this.prisma.lesson.findMany({
          where: { id: { in: assignments.map((a) => a.id) }, deletedAt: null },
          select: {
            id: true,
            title: true,
            section: { select: { title: true } },
          },
        })
      : [];
    const lessonMap = new Map(lessonSources.map((l) => [l.id, l]));

    let totalPending = 0;
    let totalGraded = 0;
    let gradeSum = 0;
    let gradeCount = 0;

    const items = assignments.map((a) => {
      const subs = a.submissions ?? [];
      const pendingCount = subs.filter((s) => s.status === 'pending').length;
      const gradedCount = subs.length - pendingCount;
      const grades = subs
        .map((s) => s.grade)
        .filter((g): g is number => g !== null && g !== undefined);
      const avgGrade = grades.length
        ? Math.round(grades.reduce((x, y) => x + y, 0) / grades.length)
        : null;

      totalPending += pendingCount;
      totalGraded += gradedCount;
      gradeSum += grades.reduce((x, y) => x + y, 0);
      gradeCount += grades.length;

      const src = lessonMap.get(a.id);
      return {
        id: a.id,
        title: a.title,
        dueDate: a.dueDate,
        maxGrade: a.maxGrade,
        createdAt: a.createdAt,
        lessonTitle: src ? src.title : null,
        sectionTitle: src?.section ? src.section.title : null,
        submittedCount: subs.length,
        pendingCount,
        gradedCount,
        avgGrade,
        totalStudents,
      };
    });

    return {
      summary: {
        totalAssignments: assignments.length,
        totalPending,
        totalGraded,
        overallAvg: gradeCount ? Math.round(gradeSum / gradeCount) : null,
        totalStudents,
      },
      items,
    };
  }

  async getAssignmentSubmissions(
    assignmentId: string,
    user: { id: string; role: string; tenantId?: string },
  ) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.deletedAt) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }

    await this.assertCourseManageAccess(assignment.courseId, user);

    const submissions = await this.prisma.assignmentSubmission.findMany({
      where: { assignmentId },
      include: {
        user: { select: { id: true, name: true, avatarPath: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return submissions.map((s) => ({
      id: s.id,
      user: {
        id: s.user.id,
        name: s.user.name,
        avatarPath: s.user.avatarPath,
      },
      submittedAt: s.submittedAt,
      status: s.status,
      attemptCount: s.attemptCount,
      isLate: s.isLate,
      grade: s.grade,
      mentorFeedback: s.mentorFeedback,
      linkUrl: s.linkUrl,
      textAnswer: s.textAnswer,
      filePath: s.filePath,
    }));
  }

  // Batas percobaan dari content JSON lesson (konvensi form: 0 = bebas -> null)
  private resolveMaxAttempts(parsed: any): number | null {
    if (typeof parsed?.maxAttempts === 'number' && parsed.maxAttempts > 0) {
      return parsed.maxAttempts;
    }
    return null;
  }

  // Sinkronkan batas percobaan assignment bridge dari lesson-nya.
  // Mengembalikan maxAttempts hasil sync, atau undefined bila assignment
  // ini bukan berasal dari lesson (assignment langsung -> jangan disentuh).
  private async syncLessonAttemptLimit(assignmentId: string): Promise<number | null | undefined> {
    try {
      const lesson = await this.prisma.lesson.findUnique({
        where: { id: assignmentId },
        select: { content: true, deletedAt: true },
      });
      if (!lesson || lesson.deletedAt || !lesson.content) return undefined;
      let parsed: any = {};
      try {
        parsed = JSON.parse(lesson.content);
      } catch (_) {
        return undefined;
      }
      const maxAttempts = this.resolveMaxAttempts(parsed);
      await this.prisma.assignment.update({
        where: { id: assignmentId },
        data: { maxAttempts },
      });
      return maxAttempts;
    } catch (_) {
      return undefined;
    }
  }

  // Kebijakan keterlambatan dari content JSON lesson ('reject' | lainnya -> terima-tandai)
  private resolveLatePolicy(parsed: any): string {
    return parsed?.latePolicy === 'reject' ? 'reject' : 'accept-marked';
  }

  // Sinkronkan kebijakan keterlambatan assignment bridge dari lesson-nya.
  // Mengembalikan latePolicy hasil sync, atau undefined bila assignment
  // ini bukan berasal dari lesson (assignment langsung -> jangan disentuh).
  private async syncLessonLatePolicy(assignmentId: string): Promise<string | undefined> {
    try {
      const lesson = await this.prisma.lesson.findUnique({
        where: { id: assignmentId },
        select: { content: true, deletedAt: true },
      });
      if (!lesson || lesson.deletedAt || !lesson.content) return undefined;
      let parsed: any = {};
      try {
        parsed = JSON.parse(lesson.content);
      } catch (_) {
        return undefined;
      }
      const latePolicy = this.resolveLatePolicy(parsed);
      await this.prisma.assignment.update({
        where: { id: assignmentId },
        data: { latePolicy },
      });
      return latePolicy;
    } catch (_) {
      return undefined;
    }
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
            dueDate:
              'dueDate' in parsed
                ? parsed.dueDate
                  ? new Date(parsed.dueDate)
                  : null
                : new Date(Date.now() + 86400000 * 30),
            maxGrade: typeof parsed.maxScore === 'number' ? parsed.maxScore : 100,
            maxAttempts: this.resolveMaxAttempts(parsed),
            requireGrading: parsed.requireGrading === true,
            latePolicy: parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked',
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

    // Sinkronkan batas dari lesson (edit lesson ikut berlaku), lalu pakai
    // nilai hasil sync; bila bukan assignment bridge, pakai nilai row-nya.
    const syncedMax = await this.syncLessonAttemptLimit(assignment.id);
    const effectiveMaxAttempts = syncedMax === undefined ? assignment.maxAttempts : syncedMax;

    const existingSubmission = await this.prisma.assignmentSubmission.findUnique({
      where: { assignmentId_userId: { assignmentId: assignment.id, userId } },
      select: { id: true, status: true, attemptCount: true },
    });

    // Enforcement batas percobaan (null = bebas). Revisi atas permintaan
    // mentor (status revision_required) selalu boleh — mentor yang mengendalikan.
    if (
      existingSubmission &&
      effectiveMaxAttempts != null &&
      existingSubmission.status !== 'revision_required' &&
      existingSubmission.attemptCount >= effectiveMaxAttempts
    ) {
      throw new ForbiddenException(
        `Batas percobaan tugas ini sudah tercapai (${effectiveMaxAttempts} kali).`,
      );
    }

    // Sinkronkan kebijakan keterlambatan dari lesson (edit lesson ikut
    // berlaku); bila bukan assignment bridge, pakai nilai row-nya.
    const syncedLate = await this.syncLessonLatePolicy(assignment.id);
    const effectiveLatePolicy = syncedLate === undefined ? (assignment.latePolicy ?? 'accept-marked') : syncedLate;

    // Enforcement keterlambatan: lewat tenggat + kebijakan tolak = submit
    // diblokir. Revisi atas permintaan mentor (revision_required) SELALU
    // boleh resubmit walau lewat tenggat — kalau diblokir, siswa yang
    // diminta revisi mentok permanen.
    const isLateSubmit = !!assignment.dueDate && Date.now() > new Date(assignment.dueDate).getTime();
    const dueDateLabel = assignment.dueDate
      ? new Date(assignment.dueDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
      : '';
    if (
      isLateSubmit &&
      effectiveLatePolicy === 'reject' &&
      existingSubmission?.status !== 'revision_required'
    ) {
      throw new ForbiddenException(
        `Tenggat pengumpulan tugas ini sudah lewat (${dueDateLabel}). Pengumpulan terlambat tidak diterima.`,
      );
    }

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
        attemptCount: { increment: 1 },
        isLate: isLateSubmit,
      },
      create: {
        assignmentId: assignment.id,
        userId,
        filePath: dto.filePath,
        textAnswer: dto.textAnswer,
        linkUrl: dto.linkUrl,
        status: 'pending',
        isLate: isLateSubmit,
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

  // Peta status submission siswa sendiri per assignment di satu course
  // (lesson id -> status), dipakai gating tugas "Harus Dinilai Dulu" di player.
  async findMySubmissionStatuses(userId: string, courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { userId, courseId, status: { not: 'dropped' } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda belum terdaftar di kelas ini');
    }
    const subs = await this.prisma.assignmentSubmission.findMany({
      where: { userId, assignment: { courseId, deletedAt: null } },
      select: { assignmentId: true, status: true },
    });
    const map: Record<string, string> = {};
    for (const s of subs) {
      map[s.assignmentId] = s.status;
    }
    return map;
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
