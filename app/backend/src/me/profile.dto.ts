import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** What a person can change about themselves. */
export class ProfileDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @MaxLength(100, { message: 'El nombre puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe tu nombre.' })
  @IsString()
  name!: string;

  @ApiProperty({ maxLength: 100, example: 'Auxiliar contable' })
  @Transform(trim)
  @MaxLength(100, { message: 'El cargo puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe el cargo que buscas.' })
  @IsString()
  role!: string;

  @ApiProperty({ maxLength: 100, example: 'Bogotá' })
  @Transform(trim)
  @MaxLength(100, { message: 'La ciudad puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe tu ciudad.' })
  @IsString()
  city!: string;

  @ApiProperty({ maxLength: 2000, description: 'It can be empty.' })
  @Transform(trim)
  @MaxLength(2000, { message: 'El resumen puede tener máximo 2000 caracteres.' })
  @IsString()
  summary!: string;
}
