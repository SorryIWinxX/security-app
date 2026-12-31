import { ApiProperty, OmitType, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Application } from '../applications/application.entity';
import { Candidate } from '../candidates/candidate.entity';
import { type Contract, CONTRACTS, Opening, type OpeningStatus, WORK_MODES, type WorkMode } from '../openings/opening.entity';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class OpeningDto {
  @ApiProperty({ maxLength: 100, example: 'Auxiliar contable' })
  @Transform(trim)
  @MaxLength(100, { message: 'El cargo puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe el cargo.' })
  @IsString()
  title!: string;

  @ApiProperty({ maxLength: 100, example: 'Bogotá' })
  @Transform(trim)
  @MaxLength(100, { message: 'La ciudad puede tener máximo 100 caracteres.' })
  @IsNotEmpty({ message: 'Escribe la ciudad.' })
  @IsString()
  city!: string;

  @ApiProperty({ enum: WORK_MODES })
  @IsIn(WORK_MODES)
  workMode!: WorkMode;

  @ApiProperty({ enum: CONTRACTS })
  @IsIn(CONTRACTS)
  contract!: Contract;

  @ApiProperty({ type: Number, nullable: true, description: 'Pesos per month. Null hides it.' })
  @IsOptional()
  @Max(1_000_000_000)
  @Min(1)
  @IsInt()
  salaryMin?: number | null;

  @ApiProperty({ type: Number, nullable: true })
  @IsOptional()
  @Max(1_000_000_000)
  @Min(1)
  @IsInt()
  salaryMax?: number | null;

  @ApiProperty({ minLength: 20, maxLength: 5000 })
  @Transform(trim)
  @MaxLength(5000, { message: 'La descripción puede tener máximo 5000 caracteres.' })
  @MinLength(20, { message: 'Describe el trabajo en al menos 20 caracteres.' })
  @IsString()
  description!: string;
}

export class OpeningStatusDto {
  @ApiProperty({ enum: ['open', 'closed'] })
  @IsIn(['open', 'closed'])
  status!: OpeningStatus;
}

const DECISIONS = ['in_process', 'hired', 'rejected'] as const;

export class DecisionDto {
  @ApiProperty({ enum: DECISIONS })
  @IsIn(DECISIONS)
  status!: (typeof DECISIONS)[number];
}

export class OwnOpening extends OmitType(Opening, ['company']) {
  @ApiProperty({ description: 'Applications nobody has looked at yet.' })
  readonly submitted!: number;

  @ApiProperty({ description: 'Every application that was not withdrawn.' })
  readonly applications!: number;
}

/** A person as the company sees them: only because they applied to it. */
class Applicant extends PickType(Candidate, ['name', 'role', 'city', 'summary']) {
  @ApiProperty({ type: String, nullable: true })
  readonly email!: string | null;
}

export class ReceivedApplication extends PickType(Application, ['id', 'status', 'createdAt']) {
  @ApiProperty({ type: Applicant })
  readonly applicant!: Applicant;
}

export class OpeningWithApplications {
  @ApiProperty({ type: OwnOpening })
  readonly opening!: OwnOpening;

  @ApiProperty({ type: [ReceivedApplication] })
  readonly applications!: readonly ReceivedApplication[];
}
