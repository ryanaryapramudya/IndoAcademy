import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Same allowlist as the REST API in main.ts — never '*'.
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  process.env.FRONTEND_URL,
  'https://lms.ryanaryap.my.id',
].filter(Boolean) as string[];

@WebSocketGateway({
  cors: {
    origin: ALLOWED_ORIGINS,
    credentials: true,
  },
  namespace: 'discussion',
})
export class DiscussionGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async handleConnection(client: Socket) {
    const rawToken =
      (client.handshake.auth?.token as string | undefined) ??
      (client.handshake.query?.token as string | undefined);

    if (!rawToken) {
      client.disconnect(true);
      return;
    }

    try {
      // Accept raw token; tolerate a "Bearer " prefix if the client adds one.
      const token = rawToken.replace(/^Bearer\s+/i, '');
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        tenantId: string | null;
        role: string;
      }>(token);

      // Mirror JwtStrategy: refetch user so suspend/delete takes effect immediately.
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, role: true, tenantId: true, status: true },
      });

      if (!user || user.status !== 'active') {
        client.disconnect(true);
        return;
      }

      client.data.user = user;
      console.log(`Client connected to discussion WS: ${client.id} (user ${user.id})`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected from discussion WS: ${client.id}`);
  }

  // Gate akses diskusi: learner wajib ter-enroll aktif; staff sesuai tenant/peran
  private async assertCourseAccess(
    user: { id: string; role: string; tenantId: string | null },
    courseId: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, tenantId: true, instructorId: true, deletedAt: true },
    });
    if (!course || course.deletedAt) {
      throw new NotFoundException('Kelas tidak ditemukan');
    }
    if (user.role === 'super_admin') return;
    if (user.role === 'tenant_admin' && course.tenantId === user.tenantId) return;
    if (
      user.role === 'instructor' &&
      (course.instructorId === user.id || course.tenantId === user.tenantId)
    )
      return;
    if (user.role === 'learner') {
      const enrollment = await this.prisma.courseEnrollment.findFirst({
        where: { userId: user.id, courseId, status: { not: 'dropped' } },
        select: { id: true },
      });
      if (enrollment) return;
    }
    throw new ForbiddenException('Anda belum terdaftar di kelas ini');
  }

  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @MessageBody() data: { courseId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = client.data.user as
      | { id: string; role: string; tenantId: string | null }
      | undefined;
    if (!user) {
      return { status: 'error', message: 'Unauthorized' };
    }
    try {
      await this.assertCourseAccess(user, data.courseId);
    } catch (e: any) {
      return { status: 'error', message: e.message || 'Akses ditolak' };
    }
    client.join(data.courseId);
    console.log(`Client ${client.id} joined course room: ${data.courseId}`);
    return { status: 'success', room: data.courseId };
  }

  @SubscribeMessage('postTopic')
  async handlePostTopic(
    @MessageBody() data: { courseId: string; title: string; content: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = client.data.user as
      | { id: string; role: string; tenantId: string | null }
      | undefined;
    if (!user) {
      return { status: 'error', message: 'Unauthorized' };
    }
    try {
      await this.assertCourseAccess(user, data.courseId);
    } catch (e: any) {
      return { status: 'error', message: e.message || 'Akses ditolak' };
    }
    const topic = await this.prisma.discussionTopic.create({
      data: {
        courseId: data.courseId,
        userId: user.id,
        title: data.title,
        content: data.content,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        replies: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true,
              },
            },
          },
        },
      },
    });

    this.server.to(data.courseId).emit('topicReceived', topic);
    return topic;
  }

  @SubscribeMessage('postReply')
  async handlePostReply(
    @MessageBody() data: { topicId: string; content: string; parentId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = client.data.user as
      | { id: string; role: string; tenantId: string | null }
      | undefined;
    if (!user) {
      return { status: 'error', message: 'Unauthorized' };
    }
    const topic = await this.prisma.discussionTopic.findUnique({
      where: { id: data.topicId },
      select: { courseId: true },
    });
    if (!topic) {
      return { status: 'error', message: 'Topik tidak ditemukan' };
    }
    try {
      await this.assertCourseAccess(user, topic.courseId);
    } catch (e: any) {
      return { status: 'error', message: e.message || 'Akses ditolak' };
    }
    const reply = await this.prisma.discussionReply.create({
      data: {
        topicId: data.topicId,
        userId: user.id,
        content: data.content,
        parentId: data.parentId || null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    this.server.to(topic.courseId).emit('replyReceived', reply);

    return reply;
  }
}
