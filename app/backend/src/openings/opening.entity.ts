import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Client } from './client.entity';

export type OpeningStatus = 'open' | 'closed';

@Entity('openings')
export class Opening {
  @ApiProperty()
  @PrimaryColumn()
  id!: string;

  @ApiProperty()
  @Column({ name: 'client_id' })
  clientId!: string;

  @ApiProperty({ type: Client })
  @ManyToOne(() => Client)
  @JoinColumn({ name: 'client_id' })
  client!: Client;

  @ApiProperty()
  @Column()
  title!: string;

  @ApiProperty({ enum: ['open', 'closed'] })
  @Column({ type: 'enum', enum: ['open', 'closed'] })
  status!: OpeningStatus;
}
