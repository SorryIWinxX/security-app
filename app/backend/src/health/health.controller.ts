import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty } from '@nestjs/swagger';
import { Public } from '../auth/auth.decorators';

class Health {
  @ApiProperty({ example: 'ok' })
  readonly status!: string;
}

/** For container and pipeline checks. It says nothing about versions or the database. */
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Tell whether the server is up', security: [] })
  @ApiOkResponse({ type: Health })
  check(): Health {
    return { status: 'ok' };
  }
}
