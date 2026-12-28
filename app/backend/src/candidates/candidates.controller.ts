import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { Candidate } from './candidate.entity';
import { CandidateProfile, FindCandidatesDto, UpdateSummaryDto } from './candidates.dto';
import { CandidatesService } from './candidates.service';

@ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidates: CandidatesService) {}

  @Get()
  @ApiOperation({
    summary: 'Search candidates, or get one profile with `id`',
    description:
      'Without `id`: the candidates that match `search`. With `id`: that profile, with the answer for every opening and draft; `search` is ignored.',
  })
  @ApiExtraModels(CandidateProfile)
  @ApiOkResponse({
    schema: {
      oneOf: [
        { type: 'array', items: { $ref: getSchemaPath(Candidate) } },
        { $ref: getSchemaPath(CandidateProfile) },
      ],
    },
  })
  @ApiBadRequestResponse({ description: 'The id is empty or the search is too long.' })
  @ApiNotFoundResponse({ description: 'No candidate has that id.' })
  find(@Query() { id, search }: FindCandidatesDto): Promise<Candidate[] | CandidateProfile> {
    return id === undefined ? this.candidates.search(search) : this.candidates.profile(id);
  }

  @Patch(':id/summary')
  @ApiOperation({ summary: 'Edit the summary' })
  @ApiOkResponse({ type: Candidate })
  @ApiBadRequestResponse({ description: 'The summary is empty or too long.' })
  @ApiNotFoundResponse({ description: 'The candidate does not exist.' })
  updateSummary(@Param('id') id: string, @Body() body: UpdateSummaryDto): Promise<Candidate> {
    return this.candidates.updateSummary(id, body.summary);
  }
}
