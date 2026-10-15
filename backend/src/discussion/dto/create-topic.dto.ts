import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateTopicDto {
  @IsUUID()
  @IsNotEmpty()
  courseId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;
}
