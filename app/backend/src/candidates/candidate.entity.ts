import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('candidates')
export class Candidate {
  @ApiProperty()
  @PrimaryColumn()
  id!: string;

  @ApiProperty()
  @Column()
  name!: string;

  @ApiProperty()
  @Column()
  role!: string;

  /** Empty when the recruiter has not written one yet. */
  @ApiProperty()
  @Column({ type: 'text' })
  summary!: string;

  @ApiProperty()
  @Column()
  city!: string;
}
