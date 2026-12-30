import { Body, Controller, Get, HttpCode, Ip, Post, UseFilters } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser, Public, Roles } from './auth.decorators';
import { LoginDto, Me, Session, SignUpDto } from './auth.dto';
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

  @Get('me')
  @Roles('candidate', 'recruiter', 'admin')
  @ApiOperation({ summary: 'Get the account that is logged in' })
  @ApiOkResponse({ type: Me })
  @ApiUnauthorizedResponse({ description: 'The token is missing, expired or not valid.' })
  me(@CurrentUser() { id, email, role, recruiter, candidate }: User): Me {
    return { id, email, role, recruiter, candidate };
  }
}
