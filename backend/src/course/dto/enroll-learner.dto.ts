import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class EnrollLearnerDto {
  @IsNotEmpty({ message: 'userId wajib diisi' })
  @IsString()
  userId: string;

  @IsOptional()
  @IsString()
  batchId?: string;
}
