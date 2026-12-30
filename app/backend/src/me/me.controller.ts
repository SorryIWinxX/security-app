import { Body, Controller, Delete, Get, HttpCode, Ip, Param, Post, Put, UseFilters } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SavedApplication } from '../applications/applications.dto';
import { CurrentCandidateId, CurrentUser, Roles } from '../auth/auth.decorators';
import { AuthService } from '../auth/auth.service';
import { TooManyAttemptsFilter } from '../auth/too-many-attempts';
import { User } from '../auth/user.entity';
import { Candidate } from '../candidates/candidate.entity';
import { ApplyDto, DeleteAccountDto, MyApplication, MyData } from './me.dto';
import { MeService } from './me.service';
import { ProfileDto } from './profile.dto';

/** The applicant's own area. No route takes a candidate id: it always comes from the account. */
@Roles('candidate')
@ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
@ApiForbiddenResponse({ description: 'The account is not an applicant.' })
@Controller('me')
export class MeController {
  constructor(
    private readonly me: MeService,
    private readonly auth: AuthService,
  ) {}

  @Put('profile')
  @ApiOperation({ summary: 'Edit my profile' })
  @ApiOkResponse({ type: Candidate })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  updateProfile(@CurrentCandidateId() id: string, @Body() body: ProfileDto): Promise<Candidate> {
    return this.me.updateProfile(id, body);
  }

  @Get('applications')
  @ApiOperation({ summary: 'List my applications' })
  @ApiOkResponse({ type: [MyApplication] })
  applications(@CurrentCandidateId() id: string): Promise<MyApplication[]> {
    return this.me.applications(id);
  }

  @Post('applications')
  @ApiOperation({ summary: 'Apply to a job' })
  @ApiCreatedResponse({ type: SavedApplication })
  @ApiNotFoundResponse({ description: 'The job does not exist or it is closed.' })
  @ApiConflictResponse({ description: 'I already applied.' })
  apply(@CurrentCandidateId() id: string, @Body() body: ApplyDto): Promise<SavedApplication> {
    return this.me.apply(id, body.openingId);
  }

  @Post('applications/:id/withdraw')
  @ApiOperation({ summary: 'Withdraw my application' })
  @HttpCode(200)
  @ApiOkResponse({ type: SavedApplication })
  @ApiNotFoundResponse({ description: 'I have no application with that id.' })
  @ApiConflictResponse({ description: 'It was already withdrawn or rejected.' })
  withdraw(@CurrentCandidateId() candidateId: string, @Param('id') id: string): Promise<SavedApplication> {
    return this.me.withdraw(candidateId, id);
  }

  @Get('data')
  @ApiOperation({ summary: 'Get everything that the app keeps about me' })
  @ApiOkResponse({ type: MyData })
  data(@CurrentUser() user: User, @CurrentCandidateId() id: string): Promise<MyData> {
    return this.me.data(user, id);
  }

  @Delete()
  @UseFilters(TooManyAttemptsFilter)
  @ApiOperation({ summary: 'Delete my account and all my data' })
  @HttpCode(204)
  @ApiNoContentResponse()
  async deleteAccount(
    @CurrentUser() user: User,
    @CurrentCandidateId() id: string,
    @Body() { password }: DeleteAccountDto,
    @Ip() ip: string,
  ): Promise<void> {
    await this.auth.confirmPassword(user, password, ip);
    await this.me.deleteAccount(user.id, id);
  }
}
