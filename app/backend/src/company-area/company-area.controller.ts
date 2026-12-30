import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentCompanyId, Roles } from '../auth/auth.decorators';
import { CompanyProfileDto } from '../companies/company.dto';
import { Company } from '../companies/company.entity';
import { SavedApplication } from '../me/me.dto';
import { SavedId } from '../openings/saved-id.dto';
import { DecisionDto, OpeningDto, OpeningStatusDto, OpeningWithApplications, OwnOpening } from './company-area.dto';
import { CompanyAreaService } from './company-area.service';

/** The company's own area. No route takes a company id: it always comes from the account. */
@Roles('company')
@ApiBadRequestResponse({ description: 'Invalid body.' })
@ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
@ApiForbiddenResponse({ description: 'The account is not a company.' })
@Controller('company')
export class CompanyAreaController {
  constructor(private readonly company: CompanyAreaService) {}

  @Put('profile')
  @ApiOperation({ summary: 'Edit what the job board says about my company' })
  @ApiOkResponse({ type: Company })
  updateProfile(@CurrentCompanyId() companyId: string, @Body() body: CompanyProfileDto): Promise<Company> {
    return this.company.updateProfile(companyId, body);
  }

  @Get('openings')
  @ApiOperation({ summary: 'List my openings' })
  @ApiOkResponse({ type: [OwnOpening] })
  openings(@CurrentCompanyId() companyId: string): Promise<OwnOpening[]> {
    return this.company.openings(companyId);
  }

  @Post('openings')
  @ApiOperation({ summary: 'Publish an opening' })
  @ApiCreatedResponse({ type: SavedId })
  create(@CurrentCompanyId() companyId: string, @Body() body: OpeningDto): Promise<SavedId> {
    return this.company.create(companyId, body);
  }

  @Get('openings/:id')
  @ApiOperation({ summary: 'Get an opening of mine and who applied' })
  @ApiOkResponse({ type: OpeningWithApplications })
  @ApiNotFoundResponse({ description: 'I have no opening with that id.' })
  opening(@CurrentCompanyId() companyId: string, @Param('id') id: string): Promise<OpeningWithApplications> {
    return this.company.opening(companyId, id);
  }

  @Put('openings/:id')
  @ApiOperation({ summary: 'Edit an opening of mine' })
  @ApiOkResponse({ type: SavedId })
  @ApiNotFoundResponse({ description: 'I have no opening with that id.' })
  update(
    @CurrentCompanyId() companyId: string,
    @Param('id') id: string,
    @Body() body: OpeningDto,
  ): Promise<SavedId> {
    return this.company.update(companyId, id, body);
  }

  @Patch('openings/:id/status')
  @ApiOperation({ summary: 'Close or reopen an opening of mine' })
  @ApiOkResponse({ type: SavedId })
  @ApiNotFoundResponse({ description: 'I have no opening with that id.' })
  setStatus(
    @CurrentCompanyId() companyId: string,
    @Param('id') id: string,
    @Body() { status }: OpeningStatusDto,
  ): Promise<SavedId> {
    return this.company.setStatus(companyId, id, status);
  }

  @Patch('applications/:id')
  @ApiOperation({ summary: 'Move an application on, hire or reject' })
  @ApiOkResponse({ type: SavedApplication })
  @ApiNotFoundResponse({ description: 'Nobody applied to me with that id.' })
  @ApiConflictResponse({ description: 'Its status does not allow that step.' })
  decide(
    @CurrentCompanyId() companyId: string,
    @Param('id') id: string,
    @Body() body: DecisionDto,
  ): Promise<SavedApplication> {
    return this.company.decide(companyId, id, body);
  }
}
