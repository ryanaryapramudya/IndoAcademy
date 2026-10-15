import { Body, Controller, Get, Post, Put, Patch, Delete, Request, UseGuards, Param, Query, UseInterceptors, UploadedFile, BadRequestException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { AuthService } from './auth.service';
import { AuditService } from './audit.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { RolesGuard } from './roles.guard';
import { Roles } from './roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private audit: AuditService,
  ) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  async getProfile(@Request() req) {
    return req.user;
  }

  @UseGuards(AuthGuard('jwt'))
  @Put('profile')
  async updateProfile(@Request() req, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(req.user.id, dto);
  }

  // --- AVATAR UPLOAD (CROP & COMPRESSED WEBP SUPPORT) ---
  @UseGuards(AuthGuard('jwt'))
  @Post('avatar')
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const uploadPath = './uploads/avatars';
        if (!fs.existsSync(uploadPath)) {
          fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
      },
      filename: (req: any, file, cb) => {
        const userId = req.user?.id || 'user';
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e4);
        const ext = path.extname(file.originalname) || '.webp';
        cb(null, `avatar-${userId}-${uniqueSuffix}${ext}`);
      },
    }),
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
        return cb(new BadRequestException('Format file hanya boleh JPG, PNG, atau WEBP!'), false);
      }
      cb(null, true);
    },
    limits: {
      fileSize: 2 * 1024 * 1024, // 2MB max limit
    },
  }))
  async uploadAvatar(@Request() req, @UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('File foto avatar tidak ditemukan!');
    }
    return this.authService.uploadAvatar(req.user.id, file.filename);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('avatar')
  async deleteAvatar(@Request() req) {
    return this.authService.deleteAvatar(req.user.id);
  }

  @Get('public-profile/:id')
  async getPublicProfile(@Param('id') id: string) {
    return this.authService.getPublicProfile(id);
  }

  // Daftar SEMUA tenant (semua status) — khusus super_admin untuk verifikasi mitra.
  // Ditaruh sebelum @Get('tenants') agar tidak terbayang route publik.
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Get('tenants/all')
  async getAllTenants() {
    return this.authService.getAllTenants();
  }

  @Get('tenants')
  async getActiveTenants() {
    return this.authService.getActiveTenants();
  }

  // Statistik publik untuk halaman auth — tanpa auth.
  @Get('public/stats')
  async getPublicStats() {
    return this.authService.getPublicStats();
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Post('tenants')
  async createTenant(@Request() req, @Body() dto: { name: string; slug: string }) {
    const tenant = await this.authService.createTenant(dto);
    await this.audit.log(req.user, 'tenant.create', {
      entityType: 'tenant',
      entityId: tenant.id,
      tenantId: tenant.id,
      metadata: { name: tenant.name, slug: tenant.slug },
    });
    return tenant;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Put('tenants/:id')
  async updateTenant(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: { name?: string; slug?: string; status?: 'active' | 'suspended'; featuresEnabled?: string[] },
  ) {
    const tenant = await this.authService.updateTenant(id, dto);
    const action =
      dto.status === 'active' ? 'tenant.verify' : dto.status === 'suspended' ? 'tenant.suspend' : 'tenant.update';
    await this.audit.log(req.user, action, {
      entityType: 'tenant',
      entityId: id,
      tenantId: id,
      metadata: { status: dto.status ?? tenant.status, name: tenant.name },
    });
    return tenant;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Patch('tenants/:id')
  async patchTenant(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: { name?: string; slug?: string; status?: 'active' | 'suspended'; featuresEnabled?: string[] },
  ) {
    const tenant = await this.authService.updateTenant(id, dto);
    const action =
      dto.status === 'active' ? 'tenant.verify' : dto.status === 'suspended' ? 'tenant.suspend' : 'tenant.update';
    await this.audit.log(req.user, action, {
      entityType: 'tenant',
      entityId: id,
      tenantId: id,
      metadata: { status: dto.status ?? tenant.status, name: tenant.name },
    });
    return tenant;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Delete('tenants/:id')
  async removeTenant(@Request() req, @Param('id') id: string) {
    const tenant = await this.authService.removeTenant(id);
    await this.audit.log(req.user, 'tenant.delete', {
      entityType: 'tenant',
      entityId: id,
      tenantId: id,
      metadata: { name: tenant.name },
    });
    return tenant;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Post('super-admin/tenant-admins')
  async createTenantAdmin(
    @Request() req,
    @Body() dto: { name: string; email: string; password: string; tenantId: string },
  ) {
    const admin = await this.authService.createTenantAdmin(dto);
    await this.audit.log(req.user, 'tenant_admin.create', {
      entityType: 'user',
      entityId: admin.id,
      tenantId: dto.tenantId,
      metadata: { email: admin.email, name: admin.name },
    });
    return admin;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Get('super-admin/stats')
  async getSuperAdminStats() {
    return this.authService.getSuperAdminStats();
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Get('super-admin/users')
  async getAllUsers(@Query() query: { search?: string; role?: string; take?: string; skip?: string }) {
    return this.authService.getAllUsers(query);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin')
  @Get('users/pending')
  async getPendingUsers(@Request() req) {
    return this.authService.getPendingUsers(req.user.tenantId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin', 'tenant_admin')
  @Put('users/:id/status')
  async updateUserStatus(@Request() req, @Param('id') id: string, @Body() dto: { status: string }) {
    // Validasi runtime: 'pending' sudah dihapus dari produk — tolak di sini agar
    // tidak ada yang bisa mengembalikan user ke status pending via API.
    if (dto?.status !== 'active' && dto?.status !== 'suspended') {
      throw new BadRequestException('Status tidak valid. Gunakan active atau suspended.');
    }
    // Cegah lockout: tidak bisa menonaktifkan akun sendiri
    if (id === req.user.id && dto.status === 'suspended') {
      throw new BadRequestException('Tidak dapat menonaktifkan akun sendiri.');
    }
    const updated = await this.authService.updateUserStatus(
      id,
      dto.status as 'active' | 'suspended',
      req.user.tenantId,
      req.user.role,
    );
    await this.audit.log(req.user, dto.status === 'suspended' ? 'user.suspend' : 'user.activate', {
      entityType: 'user',
      entityId: id,
      tenantId: updated.tenantId ?? req.user.tenantId ?? undefined,
      metadata: { status: dto.status, role: updated.role },
    });
    return updated;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Get('super-admin/audit-logs')
  async getAuditLogs(@Query() query: { action?: string; actorId?: string; limit?: string; offset?: string }) {
    return this.authService.getAuditLogs(query);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Get('super-admin/settings')
  async getPlatformSettings() {
    return this.authService.getPlatformSettings();
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('super_admin')
  @Put('super-admin/settings')
  async updatePlatformSettings(@Request() req, @Body() dto: { settings: Record<string, string> }) {
    const result = await this.authService.updatePlatformSettings(dto?.settings);
    await this.audit.log(req.user, 'platform_settings.update', {
      entityType: 'platform_setting',
      metadata: { keys: Object.keys(dto?.settings ?? {}) },
    });
    return result;
  }

  // --- IMPORT MASSAL LEARNER VIA CSV (TENANT ADMIN) ---
  // multipart/form-data: file=*.csv, batchId, defaultPassword (min 8 karakter)
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Post('admin/learners/import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async importLearners(
    @Request() req,
    @UploadedFile() file: any,
    @Body() body: { batchId: string; defaultPassword: string },
  ) {
    return this.authService.importLearnersCsv(req.user.tenantId, body.batchId, body.defaultPassword, file);
  }

  // --- ADMIN MITRA (TENANT ADMIN) CONTROLLERS ---
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Get('admin/stats')
  async getAdminStats(@Request() req) {
    return this.authService.getAdminStats(req.user.tenantId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Get('admin/ops-summary')
  async getOpsSummary(@Request() req) {
    return this.authService.getOpsSummary(req.user.tenantId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Get('admin/students')
  async getTenantLearners(@Request() req, @Query('status') status?: string) {
    return this.authService.getTenantLearners(req.user.tenantId, status);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Get('admin/mentors')
  async getTenantInstructors(@Request() req) {
    return this.authService.getTenantInstructors(req.user.tenantId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Post('admin/mentors')
  async createTenantInstructor(
    @Request() req,
    @Body() dto: { name: string; email: string; password?: string; expertise?: string; bio?: string },
  ) {
    return this.authService.createTenantInstructor(req.user.tenantId, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Post('admin/students')
  async createStudentManually(
    @Request() req,
    @Body() dto: { name: string; email: string; password: string; batchId?: string },
  ) {
    return this.authService.createLearnerManually(req.user.tenantId, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Post('admin/students/:id/enroll')
  async enrollStudentToBatch(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: { batchId: string },
  ) {
    return this.authService.enrollStudentToBatch(req.user.tenantId, id, dto.batchId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Get('admin/tenant')
  async getTenantDetails(@Request() req) {
    return this.authService.getTenantDetails(req.user.tenantId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('tenant_admin', 'super_admin')
  @Put('admin/tenant')
  async updateTenantDetails(
    @Request() req,
    @Body() dto: {
      name?: string;
      description?: string;
      contactEmail?: string;
      contactPhone?: string;
      logoLightPath?: string;
      logoDarkPath?: string;
      bannerPath?: string;
      customColors?: any;
    },
  ) {
    return this.authService.updateTenantDetails(req.user.tenantId, dto);
  }
}

