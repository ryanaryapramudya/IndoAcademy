import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not set');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: { sub: string; email: string; tenantId: string | null; role: string }) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tenantId: true,
        status: true,
        bio: true,
        socialLinks: true,
        expertise: true,
        avatarPath: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User tidak ditemukan');
    }

    if (user.status !== 'active') {
      throw new UnauthorizedException('Akun Anda belum aktif atau dinonaktifkan. Silakan hubungi Admin.');
    }

    // Kick-out real-time bila tenant di-suspend (efek suspend tenant tanpa tunggu token kedaluwarsa)
    if (user.tenantId) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: user.tenantId },
        select: { status: true },
      });
      if (!tenant || tenant.status !== 'active') {
        throw new UnauthorizedException('Institusi Anda sedang dinonaktifkan. Hubungi Admin platform.');
      }
    }

    return user;
  }
}
