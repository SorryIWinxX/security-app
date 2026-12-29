import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Recruiter } from './recruiter.entity';

@ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
@Controller('recruiters')
export class RecruitersController {
  constructor(@InjectRepository(Recruiter) private readonly recruiters: Repository<Recruiter>) {}

  @Get()
  @ApiOperation({ summary: 'List recruiters' })
  @ApiOkResponse({ type: [Recruiter] })
  findAll(): Promise<Recruiter[]> {
    return this.recruiters.find({ order: { name: 'ASC' } });
  }
}
