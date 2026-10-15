import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { DiscussionController } from './discussion.controller';
import { DiscussionGateway } from './discussion.gateway';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return secret;
}

@Module({
  imports: [
    PrismaModule,
    // Same secret config as AuthModule so the gateway can verify access tokens.
    JwtModule.register({
      secret: getJwtSecret(),
    }),
  ],
  controllers: [DiscussionController],
  providers: [DiscussionGateway],
})
export class DiscussionModule {}
