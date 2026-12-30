import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Candidate } from '../candidates/candidate.entity';
import { Company } from '../companies/company.entity';

export const USER_ROLES = ['admin', 'company', 'candidate'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * An account. An admin manages the site, a company manages its openings, and a candidate is a
 * person who looks for a job. Only the last two have a `company` or a `candidate`.
 */
@Entity('users')
export class User {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty()
  @Column()
  email!: string;

  /** Left out of every query that does not ask for it by name. */
  @Column({ name: 'password_hash', select: false })
  passwordHash!: string;

  @ApiProperty({ enum: USER_ROLES })
  @Column({ type: 'enum', enum: USER_ROLES })
  role!: UserRole;

  @Column({ name: 'company_id', type: 'varchar', nullable: true })
  companyId!: string | null;

  @ApiProperty({ type: Company, nullable: true })
  @ManyToOne(() => Company)
  @JoinColumn({ name: 'company_id' })
  company!: Company | null;

  @Column({ name: 'candidate_id', type: 'varchar', nullable: true })
  candidateId!: string | null;

  @ApiProperty({ type: Candidate, nullable: true })
  @ManyToOne(() => Candidate)
  @JoinColumn({ name: 'candidate_id' })
  candidate!: Candidate | null;

  /** When the person accepted the data policy (Ley 1581). Null for other accounts and demo ones. */
  @Column({ name: 'consented_at', type: 'datetime', nullable: true })
  consentedAt!: Date | null;

  /** False when an admin suspended it. A company is suspended in its own row. */
  @Column({ type: 'boolean', default: true })
  active!: boolean;

  /** True while it has the password that an admin gave it. */
  @ApiProperty()
  @Column({ name: 'must_change_password', type: 'boolean', default: false })
  mustChangePassword!: boolean;

  /** Tokens carry it, so raising it ends the sessions that are open. */
  @Column({ name: 'token_version', type: 'int', unsigned: true, default: 0 })
  tokenVersion!: number;
}
