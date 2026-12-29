import { ApiProperty, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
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

export class Session {
  @ApiProperty({ description: 'Send it as `Authorization: Bearer <token>`.' })
  readonly accessToken!: string;

  @ApiProperty({ description: 'Seconds until the token expires.' })
  readonly expiresIn!: number;
}

export class Me extends PickType(User, ['id', 'email', 'role', 'recruiter']) {}
