import { Body, Controller, Get, Post, Query, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PlatformRatingService } from './platform-rating.service';

export class SubmitPlatformRatingDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @IsOptional()
  comment?: string;
}

@Controller('platform-rating')
export class PlatformRatingController {
  constructor(private readonly platformRatingService: PlatformRatingService) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('learner', 'instructor', 'tenant_admin')
  @Get('eligibility')
  async getEligibility(@Request() req) {
    return this.platformRatingService.getEligibility(req.user.id, req.user.role);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('learner', 'instructor', 'tenant_admin')
  @Post()
  async submit(@Request() req, @Body() dto: SubmitPlatformRatingDto) {
    return this.platformRatingService.submit(req.user.id, req.user.role, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('learner', 'instructor', 'tenant_admin')
  @Post('dismiss')
  async dismiss(@Request() req) {
    return this.platformRatingService.dismiss(req.user.id, req.user.role);
  }

  // Testimoni publik — tanpa auth (untuk section testimoni landing)
  @Get('public/latest')
  async getPublicLatest(@Query('take') take?: string) {
    return this.platformRatingService.findLatestPublic(take);
  }
}
