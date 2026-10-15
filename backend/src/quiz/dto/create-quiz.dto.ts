import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  IsIn,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateQuizAnswerDto {
  @IsString()
  @IsNotEmpty()
  answerText: string;

  @IsBoolean()
  @IsOptional()
  isCorrect?: boolean = false;
}

export class CreateQuizQuestionDto {
  @IsString()
  @IsNotEmpty()
  questionText: string;

  @IsIn(['multiple_choice', 'checkbox', 'true_false', 'essay'])
  @IsOptional()
  questionType?: string = 'multiple_choice';

  @IsInt()
  @Min(1)
  @IsOptional()
  points?: number = 10;

  @IsString()
  @IsOptional()
  explanation?: string;

  @IsInt()
  @Min(0)
  order: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuizAnswerDto)
  @IsOptional()
  answers?: CreateQuizAnswerDto[]; // wajib min 2 untuk tipe pilihan (divalidasi di service); essay boleh kosong
}

export class CreateQuizDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  courseId: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  timer?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  passingGrade?: number = 75;

  @IsInt()
  @Min(1)
  @IsOptional()
  maxAttempts?: number = 3;

  @IsBoolean()
  @IsOptional()
  isRandomQuestions?: boolean = false;

  @IsBoolean()
  @IsOptional()
  isRandomAnswers?: boolean = false;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateQuizQuestionDto)
  questions: CreateQuizQuestionDto[];
}

export class UpdateQuizDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  timer?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  passingGrade?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  maxAttempts?: number;

  @IsBoolean()
  @IsOptional()
  isRandomQuestions?: boolean;

  @IsBoolean()
  @IsOptional()
  isRandomAnswers?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateQuizQuestionDto)
  @IsOptional()
  questions?: CreateQuizQuestionDto[];
}
