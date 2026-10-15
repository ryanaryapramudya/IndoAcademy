import { IsOptional, IsString, IsNumber } from 'class-validator';

export class UpdateSectionDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsNumber()
  @IsOptional()
  order?: number;
}
