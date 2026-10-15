import { IsNotEmpty, IsString, IsNumber } from 'class-validator';

export class CreateSectionDto {
  @IsString()
  @IsNotEmpty()
  courseId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsNumber()
  @IsNotEmpty()
  order: number;
}
