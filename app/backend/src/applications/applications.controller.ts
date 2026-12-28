import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { RecruiterId } from '../recruiters/recruiter-id.decorator';
import { AddApplicationDto, SavedApplication } from './applications.dto';
import { ApplicationsService } from './applications.service';
import { Block } from './block';

@ApiHeader({ name: 'X-Recruiter-Id', required: true, example: 'r1', description: 'Who acts.' })
@ApiBadRequestResponse({ description: 'Invalid body or unknown recruiter.' })
@ApiNotFoundResponse({ description: 'The candidate, opening or application does not exist.' })
@ApiConflictResponse({ type: Block, description: 'A rule blocks it: why, and what to do.' })
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post()
  @ApiOperation({ summary: 'Add a candidate to an opening as a draft' })
  @ApiCreatedResponse({ type: SavedApplication })
  add(
    @Body() body: AddApplicationDto,
    @RecruiterId() recruiterId: string,
  ): Promise<SavedApplication> {
    return this.applications.add(body.candidateId, body.openingId, recruiterId);
  }

  @Post(':id/present')
  @ApiOperation({ summary: 'Present a draft to the client' })
  @HttpCode(200)
  @ApiOkResponse({ type: SavedApplication })
  present(@Param('id') id: string, @RecruiterId() recruiterId: string): Promise<SavedApplication> {
    return this.applications.present(id, recruiterId);
  }

  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Withdraw an application' })
  @HttpCode(200)
  @ApiOkResponse({ type: SavedApplication })
  withdraw(@Param('id') id: string, @RecruiterId() recruiterId: string): Promise<SavedApplication> {
    return this.applications.withdraw(id, recruiterId);
  }
}
