import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';

/**
 * Global agar bisa di-inject di controller/service mana pun tanpa import
 * eksplisit dan tanpa risiko circular dependency (hanya bergantung pada
 * PrismaService yang juga global).
 */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
