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
import { Company } from '../companies/company.entity';
import { resetSampleData } from './reset-sample-data';

@Controller('sample-data')
class SampleDataController {
  constructor(private readonly dataSource: DataSource) {}

  @Post('reset')
  @Roles('admin')
  @ApiOperation({ summary: 'Replace the openings and applications with the sample data (admin only)' })
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
  @ApiForbiddenResponse({ description: 'The account is not an admin.' })
  async reset(): Promise<void> {
    await resetSampleData(this.dataSource);
    await saveDemoUsers(this.dataSource);
  }
}

@Module({ controllers: [SampleDataController] })
export class SampleDataModule implements OnApplicationBootstrap {
  constructor(private readonly dataSource: DataSource) {}

  /** Loads the sample data only into an empty database, so a restart keeps the changes. */
  async onApplicationBootstrap(): Promise<void> {
    if (!(await this.dataSource.manager.exists(Company))) await resetSampleData(this.dataSource);
    // After the sample data, because an account can point to a company or a candidate.
    await saveDemoUsers(this.dataSource);
  }
}
