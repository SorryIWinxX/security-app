import { Body, Controller, Get, HttpCode, Ip, Post, UseFilters } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AllowTemporaryPassword, CurrentUser, Public, Roles } from './auth.decorators';
import { ChangePasswordDto, LoginDto, Me, Session, SignUpDto } from './auth.dto';
import { AuthService } from './auth.service';
import { TooManyAttemptsFilter } from './too-many-attempts';
import { User } from './user.entity';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @UseFilters(TooManyAttemptsFilter)
  @ApiOperation({ summary: 'Get a token with an email and password', security: [] })
  @HttpCode(200)
  @ApiOkResponse({ type: Session })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiUnauthorizedResponse({ description: 'Wrong email or password.' })
  @ApiForbiddenResponse({ description: 'The account is suspended.' })
  @ApiTooManyRequestsResponse({
    description: 'Too many failed logins.',
    headers: { 'Retry-After': { description: 'Seconds to wait.', schema: { type: 'integer' } } },
  })
  login(@Body() body: LoginDto, @Ip() ip: string): Promise<Session> {
    return this.auth.login(body.email, body.password, ip);
  }

  @Public()
  @Post('signup')
  @UseFilters(TooManyAttemptsFilter)
  @ApiOperation({ summary: 'Create an applicant account and log in', security: [] })
  @ApiCreatedResponse({ type: Session })
  @ApiBadRequestResponse({ description: 'Invalid body, or the data policy was not accepted.' })
  @ApiConflictResponse({ description: 'The email already has an account.' })
  @ApiTooManyRequestsResponse({ description: 'Too many accounts from one address.' })
  signUp(@Body() body: SignUpDto, @Ip() ip: string): Promise<Session> {
    return this.auth.signUp(body, ip);
  }

  @Post('password')
  @Roles('admin', 'company', 'candidate')
  @AllowTemporaryPassword()
  @UseFilters(TooManyAttemptsFilter)
  @ApiOperation({ summary: 'Change my password: other sessions end, and this one gets a new token' })
  @HttpCode(200)
  @ApiOkResponse({ type: Session })
  @ApiBadRequestResponse({ description: 'The new password is not valid, or it is the current one.' })
  @ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
  @ApiForbiddenResponse({ description: 'The current password is wrong.' })
  @ApiTooManyRequestsResponse({ description: 'Too many failed attempts.' })
  changePassword(
    @CurrentUser() user: User,
    @Body() { currentPassword, password }: ChangePasswordDto,
    @Ip() ip: string,
  ): Promise<Session> {
    return this.auth.changePassword(user, currentPassword, password, ip);
  }

  @Get('me')
  @Roles('admin', 'company', 'candidate')
  @AllowTemporaryPassword()
  @ApiOperation({ summary: 'Get the account that is logged in' })
  @ApiOkResponse({ type: Me })
  @ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
  me(@CurrentUser() { id, email, role, company, candidate, mustChangePassword }: User): Me {
    return { id, email, role, company, candidate, mustChangePassword };
  }
}
