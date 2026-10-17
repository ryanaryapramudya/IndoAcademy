import { Controller, Get, Param, Patch, Query, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { NotificationType } from '@prisma/client';
import { NotificationService } from './notification.service';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /** Daftar notifikasi milik user login — dipakai dropdown (take=8) & halaman arsip. */
  @Get()
  async list(
    @Request() req,
    @Query('take') take?: string,
    @Query('cursor') cursor?: string,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('type') type?: string,
  ) {
    return this.notificationService.list(req.user.id, {
      take: take ? parseInt(take, 10) : undefined,
      cursor: cursor || undefined,
      unreadOnly: unreadOnly === 'true' || unreadOnly === '1',
      type: Object.values(NotificationType).includes(type as NotificationType)
        ? (type as NotificationType)
        : undefined,
    });
  }

  /** Jumlah belum dibaca — dipakai badge navbar (polling). */
  @Get('unread-count')
  async unreadCount(@Request() req) {
    return this.notificationService.unreadCount(req.user.id);
  }

  @Patch('read-all')
  async markAllRead(@Request() req) {
    return this.notificationService.markAllRead(req.user.id);
  }

  @Patch(':id/read')
  async markRead(@Request() req, @Param('id') id: string) {
    return this.notificationService.markRead(req.user.id, id);
  }
}
