import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/auth.decorators';
import { User } from '../auth/user.entity';
import { AddApplicationDto, SavedApplication } from './applications.dto';
import { ApplicationsService } from './applications.service';
import { Block } from './block';

@ApiBadRequestResponse({ description: 'Invalid body.' })
@ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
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
    @CurrentUser() user: User,
  ): Promise<SavedApplication> {
    return this.applications.add(body.candidateId, body.openingId, user.recruiterId);
  }

  @Post(':id/present')
  @ApiOperation({ summary: 'Present a draft to the client' })
  @HttpCode(200)
  @ApiOkResponse({ type: SavedApplication })
  present(@Param('id') id: string, @CurrentUser() user: User): Promise<SavedApplication> {
    return this.applications.present(id, user.recruiterId);
  }

  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Withdraw an application' })
  @HttpCode(200)
  @ApiOkResponse({ type: SavedApplication })
  withdraw(@Param('id') id: string, @CurrentUser() user: User): Promise<SavedApplication> {
    return this.applications.withdraw(id, user.recruiterId);
  }
}
