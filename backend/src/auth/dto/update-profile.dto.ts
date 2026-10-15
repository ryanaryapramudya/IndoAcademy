import { IsOptional, IsString, IsObject } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  bio?: string;

  @IsObject()
  @IsOptional()
  socialLinks?: any;

  @IsString()
  @IsOptional()
  expertise?: string;

  @IsString()
  @IsOptional()
  avatarPath?: string;
}
