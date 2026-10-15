import { IsOptional, IsString, IsEnum, IsNumber, IsBoolean, IsDateString } from 'class-validator';
import { LessonType, ReleaseType } from '@prisma/client';

export class UpdateLessonDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  slug?: string;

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
  duration?: number;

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
