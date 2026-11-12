import { IsNotEmpty, IsString, IsOptional, IsEnum, IsNumber, IsDateString, IsBoolean } from 'class-validator';
import { SubmissionType } from '@prisma/client';

export class CreateAssignmentDto {
  @IsString()
  @IsNotEmpty()
  courseId: string;

  @IsString()
  @IsOptional()
  batchId?: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  instruction: string;

  @IsString()
  @IsOptional()
  attachmentPath?: string;

  @IsDateString()
  @IsOptional()
  dueDate?: string | null;

  @IsNumber()
  @IsOptional()
  maxGrade?: number;

  @IsNumber()
  @IsOptional()
  maxAttempts?: number;

  @IsBoolean()
  @IsOptional()
  requireGrading?: boolean;

  @IsString()
  @IsOptional()
  latePolicy?: string;

  @IsEnum(SubmissionType)
  @IsOptional()
  submissionType?: SubmissionType;
}
