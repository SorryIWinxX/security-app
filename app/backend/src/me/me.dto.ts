import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Application } from '../applications/application.entity';
import { Candidate } from '../candidates/candidate.entity';
import { Job } from '../jobs/jobs.dto';

export class ApplyDto {
  @ApiProperty({ example: 'o1' })
  @MaxLength(36)
  @IsNotEmpty()
  @IsString()
  openingId!: string;
}

export class DeleteAccountDto {
  @ApiProperty({ format: 'password', maxLength: 128 })
  @MaxLength(128)
  @IsNotEmpty({ message: 'Escribe tu contraseña.' })
  @IsString()
  password!: string;
}

/** What a write returns; the screen reloads the rest. */
export class SavedApplication extends PickType(Application, ['id', 'status']) {}

class AppliedJob extends PickType(Job, ['id', 'title', 'company', 'city']) {}

/** An application as the person sees it: without what the company keeps for itself. */
export class MyApplication extends PickType(Application, ['id', 'status', 'createdAt', 'updatedAt']) {
  @ApiProperty({ type: AppliedJob })
  readonly job!: AppliedJob;
}

/** Everything that the app keeps about a person. */
export class MyData {
  @ApiProperty()
  readonly email!: string;

  @ApiProperty({ type: Date, nullable: true })
  readonly consentedAt!: Date | null;

  @ApiProperty({ type: Candidate })
  readonly profile!: Candidate;

  @ApiProperty({ type: [MyApplication] })
  readonly applications!: readonly MyApplication[];
}
