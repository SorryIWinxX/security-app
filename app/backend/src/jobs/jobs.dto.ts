import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { type Contract, CONTRACTS, Opening, WORK_MODES, type WorkMode } from '../openings/opening.entity';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class FindJobsDto {
  @ApiPropertyOptional({ maxLength: 100, description: 'Text in the title, company or description.' })
  @IsOptional()
  @Transform(trim)
  @MaxLength(100)
  @IsString()
  search?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @MaxLength(100)
  @IsString()
  city?: string;

  @ApiPropertyOptional({ enum: WORK_MODES })
  @IsOptional()
  @IsIn(WORK_MODES)
  workMode?: WorkMode;

  @ApiPropertyOptional({ enum: CONTRACTS })
  @IsOptional()
  @IsIn(CONTRACTS)
  contract?: Contract;

  @ApiPropertyOptional({ minimum: 1, maximum: 1000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @Max(1000)
  @Min(1)
  @IsInt()
  page?: number;
}

/** What anyone can see about an open opening. A new column stays private until it is added here. */
export class Job extends OmitType(Opening, ['company', 'companyId', 'status', 'description']) {
  @ApiProperty()
  readonly company!: string;

  @ApiProperty()
  readonly companyDescription!: string;

  @ApiProperty()
  readonly description!: string;
}

export class JobPage {
  @ApiProperty({ type: [Job] })
  readonly items!: readonly Job[];

  @ApiProperty()
  readonly total!: number;

  @ApiProperty()
  readonly pageSize!: number;
}

export class CityCount {
  @ApiProperty()
  readonly city!: string;

  @ApiProperty()
  readonly jobs!: number;
}

export function toJob(opening: Opening): Job {
  const { id, title, company, city, workMode, contract, salaryMin, salaryMax, description, publishedAt } =
    opening;
  return {
    id,
    title,
    company: company.name,
    companyDescription: company.description,
    city,
    workMode,
    contract,
    salaryMin,
    salaryMax,
    description: description ?? '',
    publishedAt,
  };
}
