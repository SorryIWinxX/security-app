import { Controller, HttpCode, Module, type OnApplicationBootstrap, Post } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Recruiter } from '../recruiters/recruiter.entity';
import { resetSampleData } from './reset-sample-data';

/** Public on purpose: reviewers repeat the cases on the live demo without installing anything. */
@Controller('sample-data')
class SampleDataController {
  constructor(private readonly dataSource: DataSource) {}

  @Post('reset')
  @ApiOperation({ summary: 'Replace everything with the sample data' })
  @HttpCode(204)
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
  }
}
