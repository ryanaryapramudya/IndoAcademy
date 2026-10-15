import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { CreateQuizDto, CreateQuizQuestionDto, UpdateQuizDto } from './dto/create-quiz.dto';

@Injectable()
export class QuizService {
  constructor(private prisma: PrismaService) {}

  // --- RETRIEVE QUIZ FOR PLAYING (Hides correct flags to prevent cheating) ---
  async getQuizForPlay(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        course: true,
        questions: {
          orderBy: { order: 'asc' },
          include: {
            answers: {
              select: {
                id: true,
                answerText: true,
                // isCorrect sengaja TIDAK diselect untuk alasan keamanan (mencegah cheating)
              },
            },
          },
        },
      },
    });

    if (!quiz || quiz.deletedAt) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }

    // Periksa pendaftaran kelas (enrollment aktif, bukan dropped)
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { userId, courseId: quiz.courseId, status: { not: 'dropped' } },
      select: { id: true },
    });

    if (!enrollment) {
      throw new ForbiddenException('Anda tidak terdaftar di kelas kuis ini');
    }

    return quiz;
  }

  // --- START ATTEMPT ---
  async startAttempt(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
    });

    if (!quiz || quiz.deletedAt) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }

    // Wajib ter-enroll aktif di course kuis ini — tanpa ini kunci jawaban
    // bisa dipanen via review untuk kuis course yang tidak diikuti
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { userId, courseId: quiz.courseId, status: { not: 'dropped' } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda tidak terdaftar di kelas kuis ini');
    }

    // Hitung jumlah attempt yang sudah dilakukan
    const attemptsCount = await this.prisma.quizAttempt.count({
      where: { quizId, userId },
    });

    if (quiz.maxAttempts > 0 && attemptsCount >= quiz.maxAttempts) {
      throw new BadRequestException('Anda telah mencapai batas maksimum percobaan untuk kuis ini.');
    }

    // Buat attempt baru
    return this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId,
        attemptNumber: attemptsCount + 1,
        score: 0.00,
        status: 'in_progress',
      },
    });
  }

  // --- SUBMIT ATTEMPT & AUTO-GRADING ---
  async submitAttempt(attemptId: string, userId: string, dto: SubmitAttemptDto) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            questions: {
              include: { answers: true },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new NotFoundException('Percobaan kuis tidak ditemukan');
    }

    if (attempt.userId !== userId) {
      throw new ForbiddenException('Akses ditolak');
    }

    if (attempt.status === 'completed') {
      throw new BadRequestException('Percobaan kuis ini sudah dikirim sebelumnya.');
    }

    const quiz = attempt.quiz;
    const questions = quiz.questions;
    let correctCount = 0;
    const totalQuestions = questions.length;

    // Persiapkan batch detail penyimpanan jawaban
    const detailsData: any[] = [];

    // Kelompokkan jawaban per soal — checkbox dikirim sebagai multi-entry per soal,
    // jadi nilai per SOAL (maks 1 poin), bukan per entry (mencegah skor > 100%).
    const answersByQuestion = new Map<string, typeof dto.answers>();
    for (const item of dto.answers) {
      if (!answersByQuestion.has(item.questionId)) answersByQuestion.set(item.questionId, []);
      answersByQuestion.get(item.questionId)!.push(item);
    }

    for (const question of questions) {
      const items = answersByQuestion.get(question.id) || [];

      // --- Checkbox: benar hanya bila himpunan pilihan TEPAT SAMA dengan kunci ---
      if (question.questionType === 'checkbox') {
        const correctIds = new Set(question.answers.filter((a) => a.isCorrect).map((a) => a.id));
        const selectedIds = new Set(items.map((i) => i.selectedAnswerId).filter((id): id is string => !!id));
        const exactMatch =
          correctIds.size > 0 &&
          selectedIds.size === correctIds.size &&
          [...correctIds].every((id) => selectedIds.has(id));
        if (exactMatch) correctCount++;
        if (items.length === 0) {
          detailsData.push({
            quizAttemptId: attemptId,
            questionId: question.id,
            selectedAnswerId: null,
            textAnswer: null,
            isCorrect: false,
          });
        } else {
          for (const item of items) {
            const ans = question.answers.find((a) => a.id === item.selectedAnswerId);
            detailsData.push({
              quizAttemptId: attemptId,
              questionId: question.id,
              selectedAnswerId: item.selectedAnswerId || null,
              textAnswer: item.textAnswer || null,
              isCorrect: ans?.isCorrect || false,
            });
          }
        }
        continue;
      }

      // --- Pilihan ganda / benar-salah: satu jawaban benar ---
      const first = items[0];
      let isCorrect = false;
      if (question.questionType !== 'essay' && first?.selectedAnswerId) {
        const correctAnswer = question.answers.find((a) => a.isCorrect);
        if (correctAnswer && correctAnswer.id === first.selectedAnswerId) {
          isCorrect = true;
          correctCount++;
        }
      }

      detailsData.push({
        quizAttemptId: attemptId,
        questionId: question.id,
        selectedAnswerId: first?.selectedAnswerId || null,
        textAnswer: first?.textAnswer || null,
        isCorrect,
      });
    }

    // Simpan semua detail attempt detail ke database
    await this.prisma.quizAttemptDetail.createMany({
      data: detailsData,
    });

    // Hitung persentase nilai
    const score = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
    const isPassed = score >= quiz.passingGrade;

    // Update status attempt
    return this.prisma.quizAttempt.update({
      where: { id: attemptId },
      data: {
        score,
        isPassed,
        status: 'completed',
        submittedAt: new Date(),
      },
    });
  }

  // --- ATTEMPT REVIEW & DISCUSSION ---
  async getAttemptReview(attemptId: string, userId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          select: { title: true, passingGrade: true },
        },
        details: {
          include: {
            question: {
              select: {
                id: true,
                questionText: true,
                questionType: true,
                explanation: true, // Pembahasan lengkap
                answers: {
                  select: { id: true, answerText: true, isCorrect: true }, // Menampilkan kunci jawaban
                },
              },
            },
            selectedAnswer: {
              select: { id: true, answerText: true },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new NotFoundException('Percobaan kuis tidak ditemukan');
    }

    if (attempt.userId !== userId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return attempt;
  }

  async findLearnerAttempts(userId: string) {
    return this.prisma.quizAttempt.findMany({
      where: { userId },
      include: {
        quiz: {
          select: {
            title: true,
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async findQuizzesByTenant(tenantId: string, role?: string, userId?: string, courseId?: string) {
    // Learner hanya boleh melihat kuis dari course yang dia ikuti
    if (role === 'learner' && userId) {
      const enrollments = await this.prisma.courseEnrollment.findMany({
        where: { userId, status: { not: 'dropped' } },
        select: { courseId: true },
      });
      let courseIds = enrollments.map((e) => e.courseId);
      if (courseId) {
        courseIds = courseIds.filter((id) => id === courseId);
      }
      return this.prisma.quiz.findMany({
        where: { courseId: { in: courseIds }, deletedAt: null },
        include: { course: { select: { id: true, title: true } } },
      });
    }
    return this.prisma.quiz.findMany({
      where: {
        course: {
          tenantId,
        },
        deletedAt: null,
        ...(courseId ? { courseId } : {}),
      },
      include: { course: { select: { id: true, title: true } } },
    });
  }

  // --- AKSES MANAJEMEN KUIS (instructor / tenant_admin / super_admin) ---
  private assertManageAccess(
    course: { tenantId: string | null; instructorId: string | null } | null,
    user: { id: string; role: string; tenantId: string | null },
  ) {
    if (!course) {
      throw new NotFoundException('Course tidak ditemukan');
    }
    if (user.role !== 'super_admin' && course.tenantId !== user.tenantId) {
      throw new ForbiddenException('Anda tidak memiliki akses ke course ini');
    }
    if (user.role === 'instructor' && course.instructorId !== user.id) {
      throw new ForbiddenException('Anda hanya dapat mengelola kuis di course yang Anda ampu');
    }
  }

  private validateQuestions(questions: CreateQuizQuestionDto[]) {
    for (const q of questions) {
      const type = q.questionType ?? 'multiple_choice';
      const answers = q.answers ?? [];
      const label = q.questionText.length > 40 ? q.questionText.slice(0, 40) + '...' : q.questionText;
      if (type !== 'essay' && answers.length < 2) {
        throw new BadRequestException(`Soal "${label}" harus memiliki minimal 2 pilihan jawaban`);
      }
      const correctCount = answers.filter((a) => a.isCorrect).length;
      if ((type === 'multiple_choice' || type === 'true_false') && correctCount !== 1) {
        throw new BadRequestException(`Soal "${label}" harus memiliki tepat 1 jawaban benar`);
      }
      if (type === 'checkbox' && correctCount < 1) {
        throw new BadRequestException(`Soal "${label}" harus memiliki minimal 1 jawaban benar`);
      }
    }
  }

  private async createQuestions(
    tx: any,
    quizId: string,
    questions: CreateQuizQuestionDto[],
  ) {
    const sorted = [...questions].sort((a, b) => a.order - b.order);
    for (let i = 0; i < sorted.length; i++) {
      const q = sorted[i];
      const question = await tx.quizQuestion.create({
        data: {
          quizId,
          questionText: q.questionText,
          questionType: (q.questionType ?? 'multiple_choice') as any,
          points: q.points ?? 10,
          explanation: q.explanation ?? null,
          order: i,
        },
      });
      const answers = q.answers ?? [];
      if (answers.length > 0) {
        await tx.quizAnswer.createMany({
          data: answers.map((a) => ({
            questionId: question.id,
            answerText: a.answerText,
            isCorrect: a.isCorrect ?? false,
          })),
        });
      }
    }
  }

  // --- CREATE QUIZ (instructor / admin) ---
  async createQuiz(dto: CreateQuizDto, user: { id: string; role: string; tenantId: string | null }) {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
      select: { id: true, tenantId: true, instructorId: true, deletedAt: true },
    });
    if (!course || course.deletedAt) {
      throw new NotFoundException('Course tidak ditemukan');
    }
    this.assertManageAccess(course, user);
    this.validateQuestions(dto.questions);

    return this.prisma.$transaction(async (tx) => {
      const quiz = await tx.quiz.create({
        data: {
          courseId: dto.courseId,
          title: dto.title,
          timer: dto.timer ?? null,
          passingGrade: dto.passingGrade ?? 75,
          maxAttempts: dto.maxAttempts ?? 3,
          isRandomQuestions: dto.isRandomQuestions ?? false,
          isRandomAnswers: dto.isRandomAnswers ?? false,
        },
      });
      await this.createQuestions(tx, quiz.id, dto.questions);
      const result = await tx.quiz.findUnique({
        where: { id: quiz.id },
        include: {
          questions: { orderBy: { order: 'asc' }, include: { answers: true } },
        },
      });
      if (!result) throw new NotFoundException('Kuis tidak ditemukan');
      return result;
    });
  }

  // --- UPDATE QUIZ (instructor / admin) ---
  async updateQuiz(
    quizId: string,
    dto: UpdateQuizDto,
    user: { id: string; role: string; tenantId: string | null },
  ) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { course: { select: { id: true, tenantId: true, instructorId: true } } },
    });
    if (!quiz || quiz.deletedAt) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }
    this.assertManageAccess(quiz.course, user);
    if (dto.questions) {
      this.validateQuestions(dto.questions);
    }

    return this.prisma.$transaction(async (tx) => {
      const { questions, ...scalars } = dto;
      if (Object.keys(scalars).length > 0) {
        await tx.quiz.update({ where: { id: quizId }, data: scalars });
      }
      if (questions) {
        // Hapus soal lama (cascade ke answers & attempt details), lalu buat baru
        await tx.quizQuestion.deleteMany({ where: { quizId } });
        await this.createQuestions(tx, quizId, questions);
      }
      const result = await tx.quiz.findUnique({
        where: { id: quizId },
        include: {
          questions: { orderBy: { order: 'asc' }, include: { answers: true } },
        },
      });
      if (!result) throw new NotFoundException('Kuis tidak ditemukan');
      return result;
    });
  }

  // --- DELETE QUIZ (soft delete, instructor / admin) ---
  async deleteQuiz(quizId: string, user: { id: string; role: string; tenantId: string | null }) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { course: { select: { id: true, tenantId: true, instructorId: true } } },
    });
    if (!quiz || quiz.deletedAt) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }
    this.assertManageAccess(quiz.course, user);
    const deleted = await this.prisma.quiz.update({
      where: { id: quizId },
      data: { deletedAt: new Date() },
    });
    return { ...deleted, tenantId: quiz.course.tenantId };
  }
}
