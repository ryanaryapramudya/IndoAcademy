import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;
}

export class RenameCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;
}
