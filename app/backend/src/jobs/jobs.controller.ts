import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { Public } from '../auth/auth.decorators';
import { CityCount, FindJobsDto, Job, JobPage } from './jobs.dto';
import { JobsService } from './jobs.service';

/** The job board. Anyone can read it, so it only returns open openings. */
@Public()
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'Search open jobs', security: [] })
  @ApiOkResponse({ type: JobPage })
  @ApiBadRequestResponse({ description: 'A filter is not valid.' })
  search(@Query() filters: FindJobsDto): Promise<JobPage> {
    return this.jobs.search(filters);
  }

  @Get('cities')
  @ApiOperation({ summary: 'Cities with open jobs', security: [] })
  @ApiOkResponse({ type: [CityCount] })
  cities(): Promise<CityCount[]> {
    return this.jobs.cities();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an open job', security: [] })
  @ApiOkResponse({ type: Job })
  @ApiNotFoundResponse({ description: 'It does not exist or it is closed.' })
  find(@Param('id') id: string): Promise<Job> {
    return this.jobs.find(id);
  }
}
