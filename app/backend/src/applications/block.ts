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

  @ApiProperty({ example: 'Tomas Quill is reserved for Example Dental.' })
  readonly message!: string;

  @ApiProperty({
    example: 'To free them, withdraw their presented application: Customer Support Agent.',
  })
  readonly action!: string;

  @ApiProperty({
    type: [String],
    example: ['a1'],
    description: 'Applications the recruiter has to look at to solve it.',
  })
  readonly applicationIds!: readonly string[];
}
