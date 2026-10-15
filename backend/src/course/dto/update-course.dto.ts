import { IsOptional, IsString, IsEnum, IsNumber, IsBoolean, IsArray } from 'class-validator';
import { CourseLevel, CourseVisibility } from '@prisma/client';

export class UpdateCourseDto {
  @IsString()
  @IsOptional()
  categoryId?: string;

  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  thumbnailPath?: string;

  @IsString()
  @IsOptional()
  bannerPath?: string;

  @IsString()
  @IsOptional()
  trailerYoutubeId?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsArray()
  @IsOptional()
  learningObjectives?: string[];

  @IsArray()
  @IsOptional()
  prerequisites?: string[];

  @IsArray()
  @IsOptional()
  faqs?: { question: string; answer: string }[];

  @IsEnum(CourseLevel)
  @IsOptional()
  level?: CourseLevel;

  @IsEnum(CourseVisibility)
  @IsOptional()
  visibility?: CourseVisibility;

  @IsString()
  @IsOptional()
  accessCode?: string;

  @IsBoolean()
  @IsOptional()
  hasCertificate?: boolean;

  @IsString()
  @IsOptional()
  language?: string;

  @IsNumber()
  @IsOptional()
  estimatedDuration?: number;
}
