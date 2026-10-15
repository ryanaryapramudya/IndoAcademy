import { IsNotEmpty, IsNumber, IsOptional, IsString, IsEnum, Min, Max } from 'class-validator';
import { SubmissionStatus } from '@prisma/client';

export class GradeSubmissionDto {
  @IsNumber()
  @IsNotEmpty()
  @Min(0)
  @Max(100)
  grade: number;

  @IsString()
  @IsOptional()
  mentorFeedback?: string;

  @IsString()
  @IsOptional()
  feedbackAttachmentPath?: string;

  @IsEnum(SubmissionStatus)
  @IsNotEmpty()
  status: SubmissionStatus; // graded or revision_required
}
