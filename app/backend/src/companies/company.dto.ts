import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** What a company can change about itself. */
export class CompanyProfileDto {
  @ApiProperty({ maxLength: 100, example: 'Bogotá' })
  @Transform(trim)
  @MaxLength(100, { message: 'La ciudad puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe la ciudad.' })
  @IsString()
  city!: string;

  @ApiProperty({ maxLength: 2000, description: 'It can be empty.' })
  @Transform(trim)
  @MaxLength(2000, { message: 'La descripción puede tener máximo 2000 caracteres.' })
  @IsString()
  description!: string;
}

/** Only an admin changes the name and the NIT, so a company cannot pass for another one. */
export class CompanyDto extends CompanyProfileDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @MaxLength(100, { message: 'El nombre puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe el nombre de la empresa.' })
  @IsString()
  name!: string;

  @ApiProperty({ example: '900123456-7', description: 'Nine digits and the check digit.' })
  @Transform(trim)
  @Matches(/^\d{9}-\d$/, { message: 'Escribe el NIT así: 900123456-7.' })
  @IsString()
  nit!: string;
}
