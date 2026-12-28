import { Controller, HttpCode, Module, type OnApplicationBootstrap, Post } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Roles } from '../auth/auth.decorators';
import { saveDemoUsers } from '../auth/demo-users';
import { Recruiter } from '../recruiters/recruiter.entity';
import { resetSampleData } from './reset-sample-data';

@Controller('sample-data')
class SampleDataController {
  constructor(private readonly dataSource: DataSource) {}

  @Post('reset')
  @Roles('admin')
  @ApiOperation({ summary: 'Replace everything with the sample data (admin only)' })
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
  @ApiForbiddenResponse({ description: 'The account is not an admin.' })
  reset(): Promise<void> {
    return resetSampleData(this.dataSource);
  }
}

@Module({ controllers: [SampleDataController] })
export class SampleDataModule implements OnApplicationBootstrap {
  constructor(private readonly dataSource: DataSource) {}

  /** Loads the sample data only into an empty database, so a restart keeps the changes. */
  async onApplicationBootstrap(): Promise<void> {
    if (!(await this.dataSource.manager.exists(Recruiter))) await resetSampleData(this.dataSource);
    // After the sample data, because each account points to a recruiter.
    await saveDemoUsers(this.dataSource);
  }
}
