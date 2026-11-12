import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, Request, UseInterceptors, UploadedFile } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { AssignmentService } from './assignment.service';
import { AuditService } from '../auth/audit.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';
import { GradeSubmissionDto } from './dto/grade-submission.dto';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('assignments')
export class AssignmentController {
  constructor(
    private readonly assignmentService: AssignmentService,
    private readonly audit: AuditService,
  ) {}

  // --- FILE UPLOAD ---
  @UseGuards(AuthGuard('jwt'))
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const uploadPath = './uploads/assignments';
        if (!fs.existsSync(uploadPath)) {
          fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, `assignment-${uniqueSuffix}${ext}`);
      },
    }),
  }))
  async uploadFile(@UploadedFile() file: any) {
    if (!file) return { filePath: null };
    return {
      filePath: `/uploads/assignments/${file.filename}`,
      originalName: file.originalname,
    };
  }

  // --- CRUD (Instructors / Admins) ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Post()
  async create(@Request() req, @Body() dto: CreateAssignmentDto) {
    return this.assignmentService.create(req.user.tenantId, req.user.role, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Get('course/:courseId')
  async findAllByCourse(@Request() req, @Param('courseId') courseId: string) {
    return this.assignmentService.findAllByCourse(courseId, req.user.tenantId, req.user.role, req.user.id);
  }

  // Peta status submission siswa sendiri (gating tugas di player) —
  // service menegakkan enrollment, jadi cukup AuthGuard.
  @UseGuards(AuthGuard('jwt'))
  @Get('course/:courseId/my-submissions')
  async findMySubmissionStatuses(@Request() req, @Param('courseId') courseId: string) {
    return this.assignmentService.findMySubmissionStatuses(req.user.id, courseId);
  }

  // --- TAB TUGAS KELOLA KELAS ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Get('course/:courseId/overview')
  async getCourseOverview(@Request() req, @Param('courseId') courseId: string) {
    return this.assignmentService.getCourseAssignmentsOverview(courseId, {
      id: req.user.id,
      role: req.user.role,
      tenantId: req.user.tenantId,
    });
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Get(':id/submissions')
  async getAssignmentSubmissions(@Request() req, @Param('id') id: string) {
    return this.assignmentService.getAssignmentSubmissions(id, {
      id: req.user.id,
      role: req.user.role,
      tenantId: req.user.tenantId,
    });
  }

  // --- LEARNER SUBMISSIONS ---
  @UseGuards(AuthGuard('jwt'))
  @Post('submit')
  async submit(@Request() req, @Body() dto: SubmitAssignmentDto) {
    return this.assignmentService.submit(req.user.id, req.user.tenantId, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':id/submit')
  async submitByLessonId(@Request() req, @Param('id') id: string, @Body() body: any) {
    const dto: SubmitAssignmentDto = {
      assignmentId: id,
      linkUrl: body.linkUrl,
      textAnswer: body.textAnswer,
      filePath: body.filePath,
    };
    return this.assignmentService.submit(req.user.id, req.user.tenantId, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id/my-submission')
  async findMySubmission(@Request() req, @Param('id') id: string) {
    return this.assignmentService.findMySubmission(req.user.id, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('student')
  async findLearnerSubmissions(@Request() req) {
    return this.assignmentService.findLearnerSubmissions(req.user.id);
  }

  // --- INSTRUCTOR GRADING ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('instructor', 'super_admin', 'tenant_admin')
  @Get('submissions/pending')
  async findPendingSubmissions(@Request() req) {
    return this.assignmentService.findSubmissionsToGrade(req.user.id, req.user.tenantId, req.user.role, 'pending');
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('instructor', 'super_admin', 'tenant_admin')
  @Get('submissions')
  async findSubmissions(@Request() req, @Query('status') status?: string) {
    return this.assignmentService.findSubmissionsToGrade(req.user.id, req.user.tenantId, req.user.role, status);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('instructor', 'super_admin', 'tenant_admin')
  @Put('submissions/:id/grade')
  async grade(@Request() req, @Param('id') id: string, @Body() dto: GradeSubmissionDto) {
    const graded = await this.assignmentService.grade(id, req.user.id, req.user.tenantId, req.user.role, dto);
    await this.audit.log(req.user, 'submission.grade', {
      entityType: 'assignment_submission',
      entityId: id,
      tenantId: graded.assignment?.course?.tenantId ?? req.user.tenantId ?? undefined,
      metadata: { grade: graded.grade, assignmentId: graded.assignment?.id },
    });
    return graded;
  }
}
