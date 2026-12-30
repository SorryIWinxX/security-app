import { ApiProperty } from '@nestjs/swagger';

const BLOCK_CODES = [
  'OPENING_CLOSED',
  'ALREADY_ACTIVE',
  'RESERVED',
  'SUMMARY_MISSING',
  'NOT_A_DRAFT',
  'NOT_SUBMITTED',
  'ALREADY_WITHDRAWN',
] as const;

/** Why an action is not allowed, and how the recruiter can solve it. */
export class Block {
  @ApiProperty({ enum: BLOCK_CODES })
  readonly code!: (typeof BLOCK_CODES)[number];

  @ApiProperty({ example: 'Tomas Quill tiene una reserva con Dental Ejemplo.' })
  readonly message!: string;

  @ApiProperty({
    example: 'Para liberar el perfil, retira esta postulación presentada: Agente de servicio al cliente.',
  })
  readonly action!: string;

  @ApiProperty({
    type: [String],
    example: ['a1'],
    description: 'Applications the recruiter has to look at to solve it.',
  })
  readonly applicationIds!: readonly string[];
}
