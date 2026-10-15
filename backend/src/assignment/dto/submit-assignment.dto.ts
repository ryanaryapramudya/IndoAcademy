import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class SubmitAssignmentDto {
  @IsString()
  @IsNotEmpty()
  assignmentId: string;

  @IsString()
  @IsOptional()
  filePath?: string;

  @IsString()
  @IsOptional()
  textAnswer?: string;

  @IsString()
  @IsOptional()
  linkUrl?: string;
}
