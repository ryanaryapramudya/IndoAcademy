import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  // Hanya dipakai super_admin untuk memilih tenant target.
  // tenant_admin selalu memakai tenant-nya sendiri (diabaikan bila diisi).
  @IsUUID()
  @IsOptional()
  tenantId?: string;
}

export class RenameCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;
}
