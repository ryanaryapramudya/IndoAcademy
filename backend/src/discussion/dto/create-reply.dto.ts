import { IsNotEmpty, IsString, IsUUID, IsOptional } from 'class-validator';

export class CreateReplyDto {
  @IsUUID()
  @IsNotEmpty()
  topicId: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsUUID()
  @IsOptional()
  parentId?: string;
}
