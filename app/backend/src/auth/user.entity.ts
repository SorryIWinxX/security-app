import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Candidate } from '../candidates/candidate.entity';
import { Recruiter } from '../recruiters/recruiter.entity';

export const USER_ROLES = ['recruiter', 'admin', 'candidate'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * An account. An admin is a recruiter who can also reset the sample data. A candidate is a person
 * who looks for a job: the account has `candidate` instead of `recruiter`.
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

  @Column({ name: 'recruiter_id', type: 'varchar', nullable: true })
  recruiterId!: string | null;

  @ApiProperty({ type: Recruiter, nullable: true })
  @ManyToOne(() => Recruiter)
  @JoinColumn({ name: 'recruiter_id' })
  recruiter!: Recruiter | null;

  @Column({ name: 'candidate_id', type: 'varchar', nullable: true })
  candidateId!: string | null;

  @ApiProperty({ type: Candidate, nullable: true })
  @ManyToOne(() => Candidate)
  @JoinColumn({ name: 'candidate_id' })
  candidate!: Candidate | null;

  /** When the person accepted the data policy (Ley 1581). Null for staff and demo accounts. */
  @Column({ name: 'consented_at', type: 'datetime', nullable: true })
  consentedAt!: Date | null;
}
