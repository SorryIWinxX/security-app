import { ApiProperty, ApiPropertyOptional, IntersectionType, PickType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { LoginDto } from '../auth/auth.dto';
import { CompanyDto } from '../companies/company.dto';
import { Company } from '../companies/company.entity';
import { Opening } from '../openings/opening.entity';

export class ListDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(100)
  @IsString()
  search?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 1000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @Max(1000)
  @Min(1)
  @IsInt()
  page?: number;
}

export class ActiveDto {
  @ApiProperty({ description: 'False suspends it.' })
  @IsBoolean()
  active!: boolean;
}

export class AccessDto extends PickType(LoginDto, ['email']) {}

export class NewCompanyDto extends IntersectionType(CompanyDto, AccessDto) {}

/** The only time that the password is shown: the database keeps its hash. */
export class CompanyAccess {
  @ApiProperty()
  readonly id!: string;

  @ApiProperty()
  readonly email!: string;

  @ApiProperty()
  readonly temporaryPassword!: string;
}

export class AdminCompany extends Company {
  @ApiProperty({ type: String, nullable: true, description: 'Null when it has no account yet.' })
  readonly email!: string | null;

  @ApiProperty()
  readonly openJobs!: number;
}

export class AdminOpening extends PickType(Opening, ['id', 'title', 'city', 'status', 'publishedAt']) {
  @ApiProperty()
  readonly company!: string;

  @ApiProperty()
  readonly companyActive!: boolean;
}

/** Only what is needed to manage the account: the admin does not get the summary. */
export class AdminApplicant {
  @ApiProperty({ description: 'Id of the account.' })
  readonly id!: string;

  @ApiProperty()
  readonly name!: string;

  @ApiProperty()
  readonly email!: string;

  @ApiProperty()
  readonly city!: string;

  @ApiProperty()
  readonly active!: boolean;
}

abstract class Page {
  @ApiProperty()
  readonly total!: number;

  @ApiProperty()
  readonly pageSize!: number;
}

export class CompanyPage extends Page {
  @ApiProperty({ type: [AdminCompany] })
  readonly items!: readonly AdminCompany[];
}

export class OpeningPage extends Page {
  @ApiProperty({ type: [AdminOpening] })
  readonly items!: readonly AdminOpening[];
}

export class ApplicantPage extends Page {
  @ApiProperty({ type: [AdminApplicant] })
  readonly items!: readonly AdminApplicant[];
}
