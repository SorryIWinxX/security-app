import { ApiProperty } from '@nestjs/swagger';

/** What a write returns; the screen reloads the rest. */
export class SavedId {
  @ApiProperty()
  readonly id!: string;
}
