import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('companies')
export class Company {
  @ApiProperty()
  @PrimaryColumn()
  id!: string;

  @ApiProperty()
  @Column()
  name!: string;

  /** Colombian tax id. Null only for companies from before it was asked for. */
  @ApiProperty({ type: String, nullable: true, example: '900123456-7' })
  @Column({ type: 'varchar', nullable: true })
  nit!: string | null;

  @ApiProperty()
  @Column()
  city!: string;

  @ApiProperty()
  @Column()
  description!: string;

  /** False when an admin suspended it: it cannot log in and its openings are not shown. */
  @ApiProperty()
  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
