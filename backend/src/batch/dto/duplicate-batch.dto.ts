import { IsNotEmpty, IsString, IsDateString } from 'class-validator';

export class DuplicateBatchDto {
  @IsNotEmpty({ message: 'Nama batch baru tidak boleh kosong' })
  @IsString()
  name: string;

  @IsNotEmpty({ message: 'Tanggal mulai batch wajib diisi' })
  @IsDateString({}, { message: 'Format tanggal mulai tidak valid (YYYY-MM-DD)' })
  startDate: string;

  @IsNotEmpty({ message: 'Tanggal selesai batch wajib diisi' })
  @IsDateString({}, { message: 'Format tanggal selesai tidak valid (YYYY-MM-DD)' })
  endDate: string;
}
