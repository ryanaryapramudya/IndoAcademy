import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { BatchService } from './batch.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { UpdateBatchDto } from './dto/update-batch.dto';
import { DuplicateBatchDto } from './dto/duplicate-batch.dto';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('batches')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class BatchController {
  constructor(private readonly batchService: BatchService) {}

  @Get()
  @Roles('super_admin', 'tenant_admin', 'instructor', 'learner')
  async findAll(@Request() req) {
    return this.batchService.findAll(req.user.tenantId, req.user.role);
  }

  @Get(':id')
  @Roles('super_admin', 'tenant_admin', 'instructor')
  async findOne(@Request() req, @Param('id') id: string) {
    return this.batchService.findOne(id, req.user.tenantId, req.user.role);
  }

  @Post()
  @Roles('super_admin', 'tenant_admin')
  async create(@Request() req, @Body() dto: CreateBatchDto) {
    return this.batchService.create(req.user.tenantId, dto);
  }

  @Post(':id/duplicate')
  @Roles('super_admin', 'tenant_admin')
  async duplicate(@Request() req, @Param('id') id: string, @Body() dto: DuplicateBatchDto) {
    return this.batchService.duplicate(id, req.user.tenantId, req.user.role, dto);
  }

  @Put(':id')
  @Roles('super_admin', 'tenant_admin')
  async update(@Request() req, @Param('id') id: string, @Body() dto: UpdateBatchDto) {
    return this.batchService.update(id, req.user.tenantId, req.user.role, dto);
  }

  @Delete(':id')
  @Roles('super_admin', 'tenant_admin')
  async remove(@Request() req, @Param('id') id: string) {
    return this.batchService.remove(id, req.user.tenantId, req.user.role);
  }

  @Post(':id/courses')
  @Roles('super_admin', 'tenant_admin')
  async addCourse(@Request() req, @Param('id') id: string, @Body() dto: { courseId: string }) {
    return this.batchService.addCourseToBatch(id, dto.courseId, req.user.tenantId, req.user.role);
  }
}
