import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Application } from '../applications/application.entity';
import { Block } from '../applications/block';
import { Opening } from '../openings/opening.entity';
import { Candidate } from './candidate.entity';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class FindCandidatesDto {
  @ApiPropertyOptional({ example: 'k2', description: 'Returns this candidate\'s profile.' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  id?: string;

  @ApiPropertyOptional({ maxLength: 100, description: 'Text in the name, role or summary.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(trim)
  search?: string;
}

export class UpdateSummaryDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Escribe un resumen.' })
  @MaxLength(2000, { message: 'El resumen puede tener máximo 2000 caracteres.' })
  summary!: string;
}

class ProfileApplication extends Application {
  @ApiProperty({ type: Block, nullable: true, description: 'Null when it can be presented.' })
  readonly presentBlock!: Block | null;
}

class ProfileOpening extends Opening {
  @ApiProperty({ type: Block, nullable: true, description: 'Null when they can be added.' })
  readonly addBlock!: Block | null;
}

export class CandidateProfile {
  @ApiProperty({ type: Candidate })
  readonly candidate!: Candidate;

  @ApiProperty({ type: [ProfileApplication] })
  readonly applications!: readonly ProfileApplication[];

  @ApiProperty({ type: [ProfileOpening], description: 'Every opening, with its answer.' })
  readonly openings!: readonly ProfileOpening[];
}
