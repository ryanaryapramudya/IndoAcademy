import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PlatformRatingService } from './platform-rating.service';
import { PlatformRatingController } from './platform-rating.controller';

@Module({
  imports: [PrismaModule],
  controllers: [PlatformRatingController],
  providers: [PlatformRatingService],
})
export class PlatformRatingModule {}
