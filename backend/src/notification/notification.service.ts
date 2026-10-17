import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  actionUrl?: string;
  courseId?: string;
  tenantId?: string;
  /** ID entity sumber (certificateId, submissionId, ...) — bila diisi, insert jadi idempoten. */
  sourceId?: string;
}

export interface ListNotificationsQuery {
  take?: number;
  cursor?: string;
  unreadOnly?: boolean;
  type?: NotificationType;
}

const VALID_TYPES = Object.values(NotificationType);

@Injectable()
export class NotificationService {
  constructor(private prisma: PrismaService) {}

  /**
   * Buat satu notifikasi untuk satu user.
   * Bila sourceId diisi, operasi idempoten (aman dipanggil ulang / retry).
   */
  async notify(input: CreateNotificationInput) {
    const data: Prisma.NotificationCreateInput = {
      user: { connect: { id: input.userId } },
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      actionUrl: input.actionUrl ?? null,
      sourceId: input.sourceId ?? null,
      ...(input.courseId ? { course: { connect: { id: input.courseId } } } : {}),
      ...(input.tenantId ? { tenant: { connect: { id: input.tenantId } } } : {}),
    };
    if (input.sourceId) {
      return this.prisma.notification.upsert({
        where: {
          userId_type_sourceId: {
            userId: input.userId,
            type: input.type,
            sourceId: input.sourceId,
          },
        },
        update: {},
        create: data,
      });
    }
    return this.prisma.notification.create({ data });
  }

  async list(userId: string, q: ListNotificationsQuery) {
    const take = Math.min(Math.max(q.take || 20, 1), 50);
    const where: Prisma.NotificationWhereInput = { userId };
    if (q.unreadOnly) where.isRead = false;
    if (q.type && VALID_TYPES.includes(q.type)) where.type = q.type;
    const items = await this.prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: take + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      select: {
        id: true, type: true, title: true, body: true, actionUrl: true,
        isRead: true, createdAt: true,
      },
    });
    const hasMore = items.length > take;
    const data = hasMore ? items.slice(0, take) : items;
    return { data, nextCursor: hasMore ? data[data.length - 1].id : null };
  }

  async unreadCount(userId: string) {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unreadCount };
  }

  async markRead(userId: string, id: string) {
    const notif = await this.prisma.notification.findUnique({ where: { id } });
    if (!notif || notif.userId !== userId) {
      throw new NotFoundException('Notifikasi tidak ditemukan');
    }
    if (notif.isRead) return notif;
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updated: result.count };
  }
}
