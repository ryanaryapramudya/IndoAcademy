import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export interface AuditActor {
  id?: string | null;
  role?: string | null;
}

export interface AuditLogOptions {
  entityType?: string;
  entityId?: string;
  tenantId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Pencatatan audit untuk aksi-aksi sensitif (suspend user, verifikasi tenant,
 * moderasi review, hapus course, grading, hapus diskusi, dsb).
 *
 * Logging TIDAK PERNAH melempar error — kegagalan tulis log tidak boleh
 * merusak aksi utama.
 */
@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(
    actor: AuditActor | null | undefined,
    action: string,
    opts: AuditLogOptions = {},
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: actor?.id ?? null,
          actorRole: actor?.role ?? null,
          action,
          entityType: opts.entityType ?? null,
          entityId: opts.entityId ?? null,
          tenantId: opts.tenantId ?? null,
          metadata: (opts.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        },
      });
    } catch {
      // Diam: audit log tidak boleh menggagalkan aksi utama.
    }
  }
}
