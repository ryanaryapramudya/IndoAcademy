import { Controller, Get, Post, Param, UseGuards, Request, Response, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CertificateService } from './certificate.service';
import * as fs from 'fs';
import * as path from 'path';

@Controller('certificates')
export class CertificateController {
  constructor(private readonly certificateService: CertificateService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get('my')
  async getMyCertificates(@Request() req) {
    return this.certificateService.findUserCertificates(req.user.id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('claim/:courseId')
  async claim(@Request() req, @Param('courseId') courseId: string) {
    return this.certificateService.claimCertificate(req.user.id, courseId);
  }

  @Get('verify/:token')
  async verify(@Param('token') token: string) {
    return this.certificateService.verifyCertificate(token);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('download/:id')
  async download(@Request() req, @Param('id') id: string, @Response() res) {
    const { buffer, certificateNumber } = await this.certificateService.getCertificatePdfBuffer(id, req.user);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=${certificateNumber}.pdf`,
      'Content-Length': buffer.length,
    });

    res.end(buffer);
  }
}
