import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CourseModule } from './course/course.module';
import { LessonModule } from './lesson/lesson.module';
import { AssignmentModule } from './assignment/assignment.module';
import { DiscussionModule } from './discussion/discussion.module';
import { MailModule } from './mail/mail.module';
import { CertificateModule } from './certificate/certificate.module';
import { ReviewModule } from './review/review.module';
import { PlatformRatingModule } from './platform-rating/platform-rating.module';
import { BatchModule } from './batch/batch.module';
import { QuizModule } from './quiz/quiz.module';
import { AuditModule } from './auth/audit.module';
import { NotificationModule } from './notification/notification.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    CourseModule,
    LessonModule,
    AssignmentModule,
    DiscussionModule,
    MailModule,
    CertificateModule,
    ReviewModule,
    PlatformRatingModule,
    BatchModule,
    QuizModule,
    AuditModule,
    NotificationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
