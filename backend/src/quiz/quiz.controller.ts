import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { QuizService } from './quiz.service';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { CreateQuizDto, UpdateQuizDto } from './dto/create-quiz.dto';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../auth/audit.service';

@Controller('quizzes')
export class QuizController {
  constructor(
    private readonly quizService: QuizService,
    private readonly audit: AuditService,
  ) {}

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async findAll(@Request() req, @Query('courseId') courseId?: string) {
    return this.quizService.findQuizzesByTenant(req.user.tenantId, req.user.role, req.user.id, courseId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Get('by-lesson/:lessonId')
  async getByLesson(@Request() req, @Param('lessonId') lessonId: string) {
    return this.quizService.getQuizByLessonId(lessonId, req.user);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Post()
  async create(@Request() req, @Body() dto: CreateQuizDto) {
    const quiz = await this.quizService.createQuiz(dto, req.user);
    await this.audit.log(req.user, 'quiz.create', {
      entityType: 'quiz',
      entityId: quiz.id,
      tenantId: req.user.tenantId ?? undefined,
      metadata: { title: quiz.title, courseId: quiz.courseId },
    });
    return quiz;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Put(':id')
  async update(@Param('id') id: string, @Request() req, @Body() dto: UpdateQuizDto) {
    const quiz = await this.quizService.updateQuiz(id, dto, req.user);
    await this.audit.log(req.user, 'quiz.update', {
      entityType: 'quiz',
      entityId: id,
      tenantId: req.user.tenantId ?? undefined,
      metadata: { title: quiz.title },
    });
    return quiz;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Delete(':id')
  async remove(@Param('id') id: string, @Request() req) {
    const quiz = await this.quizService.deleteQuiz(id, req.user);
    await this.audit.log(req.user, 'quiz.delete', {
      entityType: 'quiz',
      entityId: id,
      tenantId: quiz.tenantId ?? req.user.tenantId ?? undefined,
      metadata: { title: quiz.title },
    });
    return quiz;
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('attempts/student')
  async findLearnerAttempts(@Request() req) {
    return this.quizService.findLearnerAttempts(req.user.id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id/play')
  async getQuizForPlay(@Param('id') id: string, @Request() req) {
    return this.quizService.getQuizForPlay(id, req.user.id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':id/start')
  async startAttempt(@Param('id') id: string, @Request() req) {
    return this.quizService.startAttempt(id, req.user.id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('attempts/:attemptId/submit')
  async submitAttempt(
    @Param('attemptId') attemptId: string,
    @Request() req,
    @Body() dto: SubmitAttemptDto,
  ) {
    return this.quizService.submitAttempt(attemptId, req.user.id, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('attempts/:attemptId/review')
  async getAttemptReview(@Param('attemptId') attemptId: string, @Request() req) {
    return this.quizService.getAttemptReview(attemptId, req.user.id);
  }
}
