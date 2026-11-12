import { Controller, Get, Post, Body, Put, Param, Delete, UseGuards, Request, Query } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CourseService } from './course.service';
import { AuditService } from '../auth/audit.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { EnrollLearnerDto } from './dto/enroll-learner.dto';
import { CreateCategoryDto, RenameCategoryDto } from './dto/create-category.dto';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('courses')
export class CourseController {
  constructor(
    private readonly courseService: CourseService,
    private readonly audit: AuditService,
  ) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Post()
  async create(@Request() req, @Body() dto: CreateCourseDto) {
    const tenantId = req.user.tenantId;
    return this.courseService.create(tenantId, dto, req.user);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Get()
  async findAll(@Request() req) {
    return this.courseService.findAll(req.user.tenantId, req.user.role, req.user.id);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Get('categories')
  async getCategories() {
    // Kategori MASTER GLOBAL — daftar yang sama untuk semua role login.
    return this.courseService.getCategories();
  }

  // ---------- Manajemen kategori (MASTER GLOBAL, super_admin) ----------

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Post('categories')
  async createCategory(@Request() req, @Body() dto: CreateCategoryDto) {
    const category = await this.courseService.createCategory(dto);
    await this.audit.log(req.user, 'category.create', {
      entityType: 'category',
      entityId: category.id,
      metadata: { name: category.name },
    });
    return category;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Put('categories/:id')
  async renameCategory(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: RenameCategoryDto,
  ) {
    const category = await this.courseService.renameCategory(id, dto.name);
    await this.audit.log(req.user, 'category.rename', {
      entityType: 'category',
      entityId: category.id,
      metadata: { name: category.name },
    });
    return category;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Delete('categories/:id')
  async deleteCategory(@Request() req, @Param('id') id: string) {
    const category = await this.courseService.deleteCategory(id);
    await this.audit.log(req.user, 'category.delete', {
      entityType: 'category',
      entityId: category.id,
      metadata: { name: category.name },
    });
    return { success: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('student/dashboard')
  async getLearnerDashboard(@Request() req) {
    return this.courseService.getLearnerDashboard(req.user.id, req.user.tenantId);
  }

  // --- STATUS PROGRESS + SERTIFIKAT BATCH (untuk katalog/landing, biar konsisten) ---
  @UseGuards(AuthGuard('jwt'))
  @Post('my-status')
  async getMyCoursesStatus(@Request() req, @Body() body: { courseIds: string[] }) {
    return this.courseService.getMyCoursesStatus(req.user.id, body.courseIds || []);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Post(':id/enroll')
  async enroll(@Request() req, @Param('id') id: string, @Body() dto: EnrollLearnerDto) {
    return this.courseService.enrollAsAdmin(req.user.tenantId, req.user.role, id, dto.userId, dto.batchId);
  }

  // --- PENCARIAN NAVBAR: kelas dari institusi yang diikuti user (semua role) ---
  // NOTE: ditaruh sebelum @Get(':id') agar tidak ter-shadow.
  @UseGuards(AuthGuard('jwt'))
  @Get('my-institutions')
  async searchMyInstitutions(@Request() req, @Query('q') q?: string) {
    return this.courseService.searchMyInstitutions(req.user.id, q);
  }

  // --- SELF-ENROLL KELAS UMUM (learner, tanpa approval) ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('learner')
  @Post(':id/self-enroll')
  async selfEnroll(@Request() req, @Param('id') id: string) {
    return this.courseService.selfEnroll(req.user.id, id);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Get(':id')
  async findOne(@Request() req, @Param('id') id: string) {
    return this.courseService.findOne(id, req.user.tenantId, req.user.role, req.user.id);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Put(':id')
  async update(@Request() req, @Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.courseService.update(id, req.user.tenantId, req.user.role, dto, req.user.id);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Delete(':id')
  async remove(@Request() req, @Param('id') id: string) {
    const course = await this.courseService.remove(id, req.user.tenantId, req.user.role, req.user.id);
    await this.audit.log(req.user, 'course.delete', {
      entityType: 'course',
      entityId: id,
      tenantId: course.tenantId ?? req.user.tenantId ?? undefined,
      metadata: { title: course.title },
    });
    return course;
  }

  // --- PUBLIC ENDPOINTS (Landing Page / Katalog) ---
  @Get('public/tenant/:tenantSlug')
  async getPublicCoursesByTenant(@Param('tenantSlug') tenantSlug: string) {
    return this.courseService.getPublicCoursesByTenant(tenantSlug);
  }

  @Get('public/tenant/:tenantSlug/course/:courseSlug')
  async getPublicCourseDetail(
    @Param('tenantSlug') tenantSlug: string,
    @Param('courseSlug') courseSlug: string,
  ) {
    return this.courseService.getPublicCourseDetail(tenantSlug, courseSlug);
  }

  // --- KATALOG PUBLIK LINTAS TENANT (tanpa auth) ---
  @Get('public/catalog')
  async getPublicCatalog(
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
  ) {
    return this.courseService.getPublicCatalog(q, {
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      category,
    });
  }

  // --- DAFTAR KATEGORI PUBLIK (tanpa auth; sebelum route :tenantSlug/:courseSlug) ---
  @Get('public/categories')
  async getPublicCategories() {
    return this.courseService.getPublicCategories();
  }

  // --- DETAIL KURSUS PUBLIK BY SLUG (tanpa auth, untuk SEO) ---
  @Get('public/:courseSlug')
  async getPublicCourseBySlug(@Param('courseSlug') courseSlug: string) {
    return this.courseService.getPublicCourseBySlug(courseSlug);
  }

  // --- TAB SISWA KELOLA KELAS ---
  // NOTE: ditaruh di akhir agar tidak men-shadow route public/:courseSlug.
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Get(':id/students')
  async getCourseStudents(
    @Request() req,
    @Param('id') id: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('sort') sort?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.courseService.getCourseStudents(id, req.user, {
      q,
      status,
      sort,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin', 'instructor')
  @Get(':id/students/:userId/progress')
  async getStudentProgress(
    @Request() req,
    @Param('id') id: string,
    @Param('userId') userId: string,
  ) {
    return this.courseService.getStudentProgress(id, userId, req.user);
  }
}
