import { IsNotEmpty, IsString, IsArray, IsOptional } from 'class-validator';

export class QuizAnswerItemDto {
  @IsString()
  @IsNotEmpty()
  questionId: string;

  @IsString()
  @IsOptional()
  selectedAnswerId?: string;

  @IsString()
  @IsOptional()
  textAnswer?: string;
}

export class SubmitAttemptDto {
  @IsArray()
  @IsNotEmpty()
  answers: QuizAnswerItemDto[];
}
