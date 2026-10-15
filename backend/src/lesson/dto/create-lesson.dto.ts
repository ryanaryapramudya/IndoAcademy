import { IsNotEmpty, IsString, IsOptional, IsEnum, IsNumber, IsBoolean, IsDateString } from 'class-validator';
import { LessonType, ReleaseType } from '@prisma/client';

export class CreateLessonDto {
  @IsString()
  @IsNotEmpty()
  sectionId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(LessonType)
  @IsOptional()
  type?: LessonType;

  @IsString()
  @IsOptional()
  content?: string;

  @IsString()
  @IsOptional()
  videoYoutubeId?: string;

  @IsString()
  @IsOptional()
  filePath?: string;

  @IsNumber()
  @IsOptional()
  duration?: number; // in seconds

  @IsBoolean()
  @IsOptional()
  isPreview?: boolean;

  @IsEnum(ReleaseType)
  @IsOptional()
  releaseType?: ReleaseType;

  @IsNumber()
  @IsOptional()
  releaseDays?: number;

  @IsDateString()
  @IsOptional()
  releaseDate?: string;

  @IsString()
  @IsOptional()
  prerequisiteLessonId?: string;

  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;

  @IsNumber()
  @IsOptional()
  order?: number;
}
