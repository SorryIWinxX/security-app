import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Company } from '../companies/company.entity';

export type OpeningStatus = 'open' | 'closed';

export const WORK_MODES = ['onsite', 'hybrid', 'remote'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const CONTRACTS = ['indefinite', 'fixed_term', 'services', 'apprenticeship'] as const;
export type Contract = (typeof CONTRACTS)[number];

@Entity('openings')
export class Opening {
  @ApiProperty()
  @PrimaryColumn()
  id!: string;

  @ApiProperty()
  @Column({ name: 'company_id' })
  companyId!: string;

  @ApiProperty({ type: Company })
  @ManyToOne(() => Company)
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ApiProperty()
  @Column()
  title!: string;

  @ApiProperty({ enum: ['open', 'closed'] })
  @Column({ type: 'enum', enum: ['open', 'closed'] })
  status!: OpeningStatus;

  @ApiProperty()
  @Column()
  city!: string;

  @ApiProperty({ enum: WORK_MODES })
  @Column({ name: 'work_mode', type: 'enum', enum: WORK_MODES })
  workMode!: WorkMode;

  @ApiProperty({ enum: CONTRACTS })
  @Column({ type: 'enum', enum: CONTRACTS })
  contract!: Contract;

  /** Colombian pesos per month. Null when the company does not publish it. */
  @ApiProperty({ type: Number, nullable: true })
  @Column({ name: 'salary_min', type: 'int', unsigned: true, nullable: true })
  salaryMin!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  @Column({ name: 'salary_max', type: 'int', unsigned: true, nullable: true })
  salaryMax!: number | null;

  @ApiProperty({ type: String, nullable: true })
  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @ApiProperty()
  @Column({ name: 'published_at', type: 'datetime' })
  publishedAt!: Date;
}
