import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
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
import { CurrentUser, Roles } from '../auth/auth.decorators';
import { User } from '../auth/user.entity';
import { CompanyDto } from '../companies/company.dto';
import { OpeningStatusDto } from '../company-area/company-area.dto';
import { SavedId } from '../openings/saved-id.dto';
import {
  AccessDto,
  ActiveDto,
  AdminCompany,
  ApplicantPage,
  CompanyAccess,
  CompanyPage,
  ListDto,
  NewCompanyDto,
  OpeningPage,
} from './admin.dto';
import { AdminService } from './admin.service';

@Roles('admin')
@ApiBadRequestResponse({ description: 'Invalid request.' })
@ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
@ApiForbiddenResponse({ description: 'The account is not an admin.' })
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('companies')
  @ApiOperation({ summary: 'List companies' })
  @ApiOkResponse({ type: CompanyPage })
  companies(@Query() query: ListDto): Promise<CompanyPage> {
    return this.admin.companies(query);
  }

  @Post('companies')
  @ApiOperation({ summary: 'Create a company and its account, with a temporary password' })
  @ApiCreatedResponse({ type: CompanyAccess })
  @ApiConflictResponse({ description: 'The NIT or the email is already used.' })
  createCompany(@Body() body: NewCompanyDto, @CurrentUser() { id }: User): Promise<CompanyAccess> {
    return this.admin.createCompany(body, id);
  }

  @Get('companies/:id')
  @ApiOperation({ summary: 'Get a company' })
  @ApiOkResponse({ type: AdminCompany })
  @ApiNotFoundResponse({ description: 'It does not exist.' })
  company(@Param('id') id: string): Promise<AdminCompany> {
    return this.admin.company(id);
  }

  @Put('companies/:id')
  @ApiOperation({ summary: 'Edit a company' })
  @ApiOkResponse({ type: SavedId })
  @ApiNotFoundResponse({ description: 'It does not exist.' })
  @ApiConflictResponse({ description: 'Another company has that NIT.' })
  updateCompany(
    @Param('id') id: string,
    @Body() body: CompanyDto,
    @CurrentUser() user: User,
  ): Promise<SavedId> {
    return this.admin.updateCompany(id, body, user.id);
  }

  @Patch('companies/:id/status')
  @ApiOperation({ summary: 'Suspend or activate a company' })
  @ApiOkResponse({ type: SavedId })
  @ApiNotFoundResponse({ description: 'It does not exist.' })
  setCompanyActive(
    @Param('id') id: string,
    @Body() { active }: ActiveDto,
    @CurrentUser() user: User,
  ): Promise<SavedId> {
    return this.admin.setCompanyActive(id, active, user.id);
  }

  @Post('companies/:id/access')
  @ApiOperation({ summary: 'Give a company an account, or a new email and temporary password' })
  @ApiCreatedResponse({ type: CompanyAccess })
  @ApiNotFoundResponse({ description: 'It does not exist.' })
  @ApiConflictResponse({ description: 'Another account has that email.' })
  giveAccess(
    @Param('id') id: string,
    @Body() { email }: AccessDto,
    @CurrentUser() user: User,
  ): Promise<CompanyAccess> {
    return this.admin.giveAccess(id, email, user.id);
  }

  @Get('openings')
  @ApiOperation({ summary: 'List the openings of every company' })
  @ApiOkResponse({ type: OpeningPage })
  openings(@Query() query: ListDto): Promise<OpeningPage> {
    return this.admin.openings(query);
  }

  @Patch('openings/:id/status')
  @ApiOperation({ summary: 'Close or reopen any opening' })
  @ApiOkResponse({ type: SavedId })
  @ApiNotFoundResponse({ description: 'It does not exist.' })
  setOpeningStatus(
    @Param('id') id: string,
    @Body() { status }: OpeningStatusDto,
    @CurrentUser() user: User,
  ): Promise<SavedId> {
    return this.admin.setOpeningStatus(id, status, user.id);
  }

  @Get('applicants')
  @ApiOperation({ summary: 'List the accounts of applicants' })
  @ApiOkResponse({ type: ApplicantPage })
  applicants(@Query() query: ListDto): Promise<ApplicantPage> {
    return this.admin.applicants(query);
  }

  @Patch('applicants/:id/status')
  @ApiOperation({ summary: 'Suspend or activate an applicant' })
  @ApiOkResponse({ type: SavedId })
  @ApiNotFoundResponse({ description: 'No applicant has that id.' })
  setApplicantActive(
    @Param('id') id: string,
    @Body() { active }: ActiveDto,
    @CurrentUser() user: User,
  ): Promise<SavedId> {
    return this.admin.setApplicantActive(id, active, user.id);
  }
}
