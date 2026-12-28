import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Recruiter } from '../recruiters/recruiter.entity';

export type UserRole = 'recruiter' | 'admin';

/** An account. An admin is a recruiter who can also reset the sample data. */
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

  @ApiProperty({ enum: ['recruiter', 'admin'] })
  @Column({ type: 'enum', enum: ['recruiter', 'admin'] })
  role!: UserRole;

  @Column({ name: 'recruiter_id' })
  recruiterId!: string;

  @ApiProperty({ type: Recruiter })
  @ManyToOne(() => Recruiter)
  @JoinColumn({ name: 'recruiter_id' })
  recruiter!: Recruiter;
}
