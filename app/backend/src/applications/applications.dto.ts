import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { Application } from './application.entity';

export class AddApplicationDto {
  @ApiProperty({ example: 'k1' })
  @IsString()
  @IsNotEmpty()
  candidateId!: string;

  @ApiProperty({ example: 'o1' })
  @IsString()
  @IsNotEmpty()
  openingId!: string;
}

/** What a write returns; the screen reloads the profile for the rest. */
export class SavedApplication extends PickType(Application, ['id', 'status']) {}
