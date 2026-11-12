import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

interface LessonQuizInput {
  instructions?: string;
  passingGrade?: number;
  timerMinutes?: number | null;
  maxAttempts?: number;
  allowRetryAfterComplete?: boolean;
  dueDate?: string | null;
  latePolicy?: string;
  questions?: Array<{
    id?: string;
    questionText: string;
    options: string[];
    optionIds?: (string | null)[];
    correctOptionIndex: number;
    explanation?: string;
  }>;
}

@Injectable()
export class LessonService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
  ) {}

  // Slug lesson harus unik di dalam satu course (lesson terhubung ke course
  // lewat section, bukan kolom courseId langsung). Bila slug sudah dipakai
  // lesson lain di course yang sama, tambahkan suffix -2, -3, ... sampai bebas.
  private async ensureUniqueSlug(
    courseId: string,
    baseSlug: string,
    excludeLessonId?: string,
  ): Promise<string> {
    const existing = await this.prisma.lesson.findMany({
      where: {
        section: { courseId },
        deletedAt: null,
        ...(excludeLessonId ? { id: { not: excludeLessonId } } : {}),
      },
      select: { slug: true },
    });
    const used = new Set(existing.map((l) => l.slug));
    if (!used.has(baseSlug)) {
      return baseSlug;
    }
    let n = 2;
    while (used.has(`${baseSlug}-${n}`)) {
      n++;
    }
    return `${baseSlug}-${n}`;
  }


  // --- QUIZ SYNC (D2 service-layer write-through) ---
  // Form lesson kuis mengirim field kuis di content JSON. Service mengubahnya
  // menjadi Quiz row tertaut (lessonId) dalam transaksi yang sama, dan
  // menyimpan content lesson HANYA {instructions} — soal/kunci tidak lagi
  // tersimpan di lesson, sehingga tidak bocor lewat payload findOne.
  private parseLessonQuizContent(content: any): LessonQuizInput | null {
    let parsed: any = null;
    if (typeof content === 'string') {
      try {
        parsed = JSON.parse(content);
      } catch {
        return null;
      }
    } else if (content && typeof content === 'object') {
      parsed = content;
    } else {
      return null;
    }
    if (!parsed || typeof parsed !== 'object') return null;
    // Hanya sync bila payload memang membawa field kuis — update parsial dari
    // jalur lain tidak boleh menyentuh Quiz.
    const hasQuizKey =
      'questions' in parsed || 'passingGrade' in parsed || 'timerMinutes' in parsed ||
      'maxAttempts' in parsed || 'allowRetryAfterComplete' in parsed || 'dueDate' in parsed || 'latePolicy' in parsed;
    if (!hasQuizKey) return null;
    return parsed;
  }

  // Upsert Quiz milik lesson + diff soal by-id. Dijalankan dalam transaksi
  // pemanggil (tx). Perubahan skalar saja tidak menyentuh soal sama sekali.
  private async syncLessonQuiz(
    tx: any,
    lesson: { id: string; title: string },
    courseId: string,
    data: LessonQuizInput,
  ) {
    const scalars = {
      title: lesson.title,
      timer: data.timerMinutes ?? null,
      passingGrade: data.passingGrade ?? 75,
      maxAttempts: data.maxAttempts ?? 0,
      allowRetryAfterComplete: data.allowRetryAfterComplete ?? true,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      latePolicy: data.latePolicy === 'reject' ? 'reject' : 'accept-marked',
    };
    let quiz = await tx.quiz.findFirst({
      where: { lessonId: lesson.id, deletedAt: null },
      include: { questions: { orderBy: { order: 'asc' }, include: { answers: true } } },
    });
    if (!quiz) {
      quiz = await tx.quiz.create({
        data: { lessonId: lesson.id, courseId, ...scalars },
      });
      const questions = data.questions ?? [];
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const created = await tx.quizQuestion.create({
          data: {
            quizId: quiz.id,
            questionText: q.questionText ?? '',
            questionType: 'multiple_choice',
            points: 10,
            explanation: q.explanation ?? null,
            order: i,
          },
        });
        const answers = (q.options ?? []).map((text, j) => ({
          questionId: created.id,
          answerText: text ?? '',
          isCorrect: j === q.correctOptionIndex,
        }));
        if (answers.length > 0) await tx.quizAnswer.createMany({ data: answers });
      }
      return quiz;
    }
    // Update skalar hanya yang berubah
    const changes: any = {};
    if (quiz.title !== scalars.title) changes.title = scalars.title;
    if ((quiz.timer ?? null) !== scalars.timer) changes.timer = scalars.timer;
    if (quiz.passingGrade !== scalars.passingGrade) changes.passingGrade = scalars.passingGrade;
    if (quiz.maxAttempts !== scalars.maxAttempts) changes.maxAttempts = scalars.maxAttempts;
    if (quiz.allowRetryAfterComplete !== scalars.allowRetryAfterComplete) changes.allowRetryAfterComplete = scalars.allowRetryAfterComplete;
    const oldDue = quiz.dueDate ? new Date(quiz.dueDate).getTime() : null;
    const newDue = scalars.dueDate ? scalars.dueDate.getTime() : null;
    if (oldDue !== newDue) changes.dueDate = scalars.dueDate;
    if (quiz.latePolicy !== scalars.latePolicy) changes.latePolicy = scalars.latePolicy;
    if (Object.keys(changes).length > 0) {
      await tx.quiz.update({ where: { id: quiz.id }, data: changes });
    }
    // Diff soal — HANYA bila questions dikirim. Update dengan questions: []
    // TIDAK menghapus soal yang ada (pengaman: fetch kuis yang gagal di form
    // edit tidak boleh memusnahkan kuis; hapus soal dilakukan satu per satu).
    if (!data.questions) return quiz;
    if (data.questions.length === 0 && (quiz.questions ?? []).length > 0) return quiz;
    const incoming = data.questions;
    const existingById = new Map<string, any>((quiz.questions ?? []).map((q: any) => [q.id, q]));
    const incomingIds = new Set(incoming.filter((q) => !!q.id).map((q) => q.id as string));
    for (const q of quiz.questions ?? []) {
      if (!incomingIds.has(q.id)) {
        await tx.quizQuestion.delete({ where: { id: q.id } });
      }
    }
    for (let i = 0; i < incoming.length; i++) {
      const q = incoming[i];
      if (q.id && existingById.has(q.id)) {
        const ex = existingById.get(q.id);
        const qChanges: any = {};
        if (ex.questionText !== (q.questionText ?? '')) qChanges.questionText = q.questionText ?? '';
        if ((ex.explanation ?? null) !== (q.explanation ?? null)) qChanges.explanation = q.explanation ?? null;
        if (ex.order !== i) qChanges.order = i;
        if (Object.keys(qChanges).length > 0) {
          await tx.quizQuestion.update({ where: { id: ex.id }, data: qChanges });
        }
        const exAnswers = ex.answers ?? [];
        const byId = new Map<string, any>(exAnswers.map((a: any) => [a.id, a]));
        const hasOptIds = Array.isArray(q.optionIds) && q.optionIds.length > 0;
        if (hasOptIds) {
          const incomingOptIds = new Set((q.optionIds as (string | null)[]).filter((id): id is string => !!id));
          for (const a of exAnswers) {
            if (!incomingOptIds.has(a.id)) await tx.quizAnswer.delete({ where: { id: a.id } });
          }
        }
        const opts = q.options ?? [];
        for (let j = 0; j < opts.length; j++) {
          const optId = hasOptIds ? (q.optionIds as (string | null)[])[j] : undefined;
          const shouldCorrect = j === q.correctOptionIndex;
          if (optId && byId.has(optId)) {
            const a = byId.get(optId);
            const aChanges: any = {};
            if (a.answerText !== (opts[j] ?? '')) aChanges.answerText = opts[j] ?? '';
            if (a.isCorrect !== shouldCorrect) aChanges.isCorrect = shouldCorrect;
            if (Object.keys(aChanges).length > 0) {
              await tx.quizAnswer.update({ where: { id: a.id }, data: aChanges });
            }
          } else if (!hasOptIds && exAnswers[j]) {
            // Fallback posisional (payload legacy tanpa optionIds)
            const a = exAnswers[j];
            const aChanges: any = {};
            if (a.answerText !== (opts[j] ?? '')) aChanges.answerText = opts[j] ?? '';
            if (a.isCorrect !== shouldCorrect) aChanges.isCorrect = shouldCorrect;
            if (Object.keys(aChanges).length > 0) {
              await tx.quizAnswer.update({ where: { id: a.id }, data: aChanges });
            }
          } else {
            await tx.quizAnswer.create({
              data: { questionId: ex.id, answerText: opts[j] ?? '', isCorrect: shouldCorrect },
            });
          }
        }
        // Fallback posisional: opsi menyusut -> hapus jawaban lebih
        if (!hasOptIds && exAnswers.length > opts.length) {
          for (let j = opts.length; j < exAnswers.length; j++) {
            await tx.quizAnswer.delete({ where: { id: exAnswers[j].id } });
          }
        }
      } else {
        const created = await tx.quizQuestion.create({
          data: {
            quizId: quiz.id,
            questionText: q.questionText ?? '',
            questionType: 'multiple_choice',
            points: 10,
            explanation: q.explanation ?? null,
            order: i,
          },
        });
        const answers = (q.options ?? []).map((text, j) => ({
          questionId: created.id,
          answerText: text ?? '',
          isCorrect: j === q.correctOptionIndex,
        }));
        if (answers.length > 0) await tx.quizAnswer.createMany({ data: answers });
      }
    }
    return quiz;
  }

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

    const uniqueSlug = await this.ensureUniqueSlug(section.courseId, dto.slug);

    // D2: lesson kuis -> buat Quiz row tertaut dalam transaksi yang sama.
    // Content lesson hanya menyimpan instructions (soal/kunci pindah ke Quiz).
    const quizData = dto.type === 'quiz' ? this.parseLessonQuizContent(dto.content) : null;
    const lessonData: any = {
      ...dto,
      slug: uniqueSlug,
      duration: dto.duration ?? 600,
      order: dto.order ?? 1,
      releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : null,
    };
    if (quizData) {
      lessonData.content = JSON.stringify({ instructions: quizData.instructions ?? '' });
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const lesson = await tx.lesson.create({ data: lessonData });
      if (quizData) {
        await this.syncLessonQuiz(tx, lesson, section.courseId, quizData);
      }
      return lesson;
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

    const updateData: UpdateLessonDto = { ...dto };
    if (dto.slug) {
      updateData.slug = await this.ensureUniqueSlug(
        lesson.section.courseId,
        dto.slug,
        id,
      );
    }

    // D2: lesson kuis -> sync Quiz row tertaut (upsert + diff soal by-id).
    // Bila tipe berubah dari quiz ke non-quiz, Quiz ikutannya di-soft-delete.
    const effectiveType = (dto as any).type ?? lesson.type;
    const quizData = effectiveType === 'quiz' ? this.parseLessonQuizContent((updateData as any).content) : null;
    if (quizData) {
      (updateData as any).content = JSON.stringify({ instructions: quizData.instructions ?? '' });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const l = await tx.lesson.update({
        where: { id },
        data: {
          ...updateData,
          releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : undefined,
        },
      });
      if (quizData) {
        await this.syncLessonQuiz(tx, l, lesson.section.courseId, quizData);
      } else if (lesson.type === 'quiz' && effectiveType !== 'quiz') {
        await tx.quiz.updateMany({
          where: { lessonId: id, deletedAt: null },
          data: { deletedAt: new Date() },
        });
      }
      return l;
    });

    // Sinkronkan tenggat + flag gating + kebijakan keterlambatan assignment bridge dari lesson
    // (termasuk ke null / OFF). Row assignment dibuat malas (lazy) saat
    // submit pertama, jadi updateMany aman bila row belum ada. Hanya bila
    // content membawa key-nya — lesson lama tanpa key tidak mengubah nilai
    // yang sudah ada.
    if (updated.type === 'assignment' && updated.content) {
      try {
        const parsed = JSON.parse(updated.content);
        if (parsed && ('dueDate' in parsed || 'requireGrading' in parsed || 'latePolicy' in parsed)) {
          await this.prisma.assignment.updateMany({
            where: { id: updated.id },
            data: {
              ...('dueDate' in parsed
                ? { dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null }
                : {}),
              ...('requireGrading' in parsed
                ? { requireGrading: parsed.requireGrading === true }
                : {}),
              ...('latePolicy' in parsed
                ? { latePolicy: parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked' }
                : {}),
            },
          });
        }
      } catch (_) {
        // content bukan JSON valid — assignment tidak disentuh
      }
    }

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

    // D2: lesson kuis dihapus -> Quiz miliknya ikut soft-delete
    if (lesson.type === 'quiz') {
      await this.prisma.quiz.updateMany({
        where: { lessonId: id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
    }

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
