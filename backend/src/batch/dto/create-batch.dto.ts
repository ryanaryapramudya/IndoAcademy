import { IsNotEmpty, IsOptional, IsString, IsDateString, IsArray, ArrayNotEmpty } from 'class-validator';

export class CreateBatchDto {
  @IsNotEmpty({ message: 'Nama batch tidak boleh kosong' })
  @IsString()
  name: string;

  @IsArray({ message: 'Pilih minimal satu kursus untuk batch ini' })
  @ArrayNotEmpty({ message: 'Pilih minimal satu kursus untuk batch ini' })
  @IsString({ each: true, message: 'ID kursus tidak valid' })
  courseIds: string[];

  @IsNotEmpty({ message: 'Tanggal mulai batch wajib diisi' })
  @IsDateString({}, { message: 'Format tanggal mulai tidak valid (YYYY-MM-DD)' })
  startDate: string;

  @IsNotEmpty({ message: 'Tanggal selesai batch wajib diisi' })
  @IsDateString({}, { message: 'Format tanggal selesai tidak valid (YYYY-MM-DD)' })
  endDate: string;

  @IsOptional()
  @IsString()
  groupChatUrl?: string;
}
