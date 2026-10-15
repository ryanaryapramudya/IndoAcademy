import { Controller, Get, Post, Body, Put, Param, Delete, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LessonService } from './lesson.service';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('lessons')
export class LessonController {
  constructor(private readonly lessonService: LessonService) {}

  // --- SECTIONS API ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Post('sections')
  async createSection(@Request() req, @Body() dto: CreateSectionDto) {
    return this.lessonService.createSection(req.user.tenantId, req.user.role, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Put('sections/reorder')
  async reorderSections(@Request() req, @Body() body: { sectionIds: string[] }) {
    return this.lessonService.reorderSections(req.user.tenantId, req.user.role, body.sectionIds);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Put('sections/:id')
  async updateSection(@Request() req, @Param('id') id: string, @Body() dto: UpdateSectionDto) {
    return this.lessonService.updateSection(id, req.user.tenantId, req.user.role, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Delete('sections/:id')
  async removeSection(@Request() req, @Param('id') id: string) {
    return this.lessonService.removeSection(id, req.user.tenantId, req.user.role);
  }

  // --- LESSONS API ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Put('reorder')
  async reorderLessons(@Request() req, @Body() body: { lessonIds: string[] }) {
    return this.lessonService.reorderLessons(req.user.tenantId, req.user.role, body.lessonIds);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Post()
  async createLesson(@Request() req, @Body() dto: CreateLessonDto) {
    return this.lessonService.createLesson(req.user.tenantId, req.user.role, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Put(':id')
  async updateLesson(@Request() req, @Param('id') id: string, @Body() dto: UpdateLessonDto) {
    return this.lessonService.updateLesson(id, req.user.tenantId, req.user.role, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Delete(':id')
  async removeLesson(@Request() req, @Param('id') id: string) {
    return this.lessonService.removeLesson(id, req.user.tenantId, req.user.role);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async findOne(@Request() req, @Param('id') id: string) {
    return this.lessonService.findOne(id, req.user.id, req.user.tenantId, req.user.role);
  }

  // --- PROGRESS TRACKING API ---
  @UseGuards(AuthGuard('jwt'))
  @Post(':id/progress')
  async updateProgress(
    @Request() req,
    @Param('id') id: string,
    @Body('lastWatchedPosition') lastWatchedPosition: number,
    @Body('isCompleted') isCompleted: boolean,
  ) {
    return this.lessonService.updateProgress(
      req.user.id,
      id,
      Number(lastWatchedPosition || 0),
      Boolean(isCompleted || false),
    );
  }
}
