import { ApiProperty, IntersectionType, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { ProfileDto } from '../me/profile.dto';
import { User } from './user.entity';

export class LoginDto {
  @ApiProperty({ example: 'dana@example.com', maxLength: 254 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @MaxLength(254)
  @IsEmail()
  email!: string;

  @ApiProperty({ format: 'password', maxLength: 128 })
  @MaxLength(128)
  @IsNotEmpty()
  @IsString()
  password!: string;
}

class NewPasswordDto {
  @ApiProperty({ format: 'password', minLength: 12, maxLength: 128 })
  @MaxLength(128, { message: 'La contraseña puede tener máximo 128 caracteres.' })
  @MinLength(12, { message: 'La contraseña debe tener al menos 12 caracteres.' })
  @IsString()
  password!: string;
}

export class ChangePasswordDto extends NewPasswordDto {
  @ApiProperty({ format: 'password', maxLength: 128 })
  @MaxLength(128)
  @IsNotEmpty({ message: 'Escribe tu contraseña actual.' })
  @IsString()
  currentPassword!: string;
}

class ConsentDto {
  @ApiProperty({ description: 'Consent to the data policy (Ley 1581). It must be true.' })
  @Equals(true, { message: 'Debes aceptar la política de tratamiento de datos.' })
  acceptsDataPolicy!: true;
}

/** It has no role on purpose: signing up always creates a candidate. */
export class SignUpDto extends IntersectionType(
  IntersectionType(PickType(LoginDto, ['email']), NewPasswordDto),
  ConsentDto,
  PickType(ProfileDto, ['name', 'role', 'city']),
) {}

export class Session {
  @ApiProperty({ description: 'Send it as `Authorization: Bearer <token>`.' })
  readonly accessToken!: string;

  @ApiProperty({ description: 'Seconds until the token expires.' })
  readonly expiresIn!: number;
}

export class Me extends PickType(User, ['id', 'email', 'role', 'company', 'candidate', 'mustChangePassword']) {}
