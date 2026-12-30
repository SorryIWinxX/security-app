import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Opening } from '../openings/opening.entity';
import { Recruiter } from '../recruiters/recruiter.entity';

export const APPLICATION_STATUSES = [
  'draft',
  'presented',
  'withdrawn',
  'submitted',
  'rejected',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Only one active application is allowed for each candidate and opening. */
export function isActive({ status }: Pick<Application, 'status'>): boolean {
  return status !== 'withdrawn' && status !== 'rejected';
}

/**
 * The table also has a generated `active` column behind the unique index that forbids two
 * active applications for one candidate and opening. Only the database uses it.
 */
@Entity('applications')
export class Application {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty()
  @Column({ name: 'candidate_id' })
  candidateId!: string;

  @ApiProperty()
  @Column({ name: 'opening_id' })
  openingId!: string;

  @ApiProperty({ type: Opening })
  @ManyToOne(() => Opening)
  @JoinColumn({ name: 'opening_id' })
  opening!: Opening;

  @ApiProperty({ enum: APPLICATION_STATUSES })
  @Column({ type: 'enum', enum: APPLICATION_STATUSES })
  status!: ApplicationStatus;

  /** Last recruiter who changed it. Null for sample data and for what the person did. */
  @ApiProperty({ type: String, nullable: true })
  @Column({ name: 'updated_by', type: 'varchar', nullable: true })
  updatedById!: string | null;

  @ApiProperty({ type: Recruiter, nullable: true })
  @ManyToOne(() => Recruiter)
  @JoinColumn({ name: 'updated_by' })
  updatedBy!: Recruiter | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt!: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt!: Date;
}
