import { IsOptional, IsString, IsDateString, IsArray } from 'class-validator';

export class UpdateBatchDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsArray({ message: 'courseIds harus berupa array ID kursus' })
  @IsString({ each: true, message: 'ID kursus tidak valid' })
  courseIds?: string[];

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  groupChatUrl?: string;
}
