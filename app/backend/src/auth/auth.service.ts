import { randomBytes } from 'node:crypto';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Session } from './auth.dto';
import { TOKEN_SECONDS } from './jwt-options';
import { LoginThrottle } from './login-throttle';
import { hashPassword, verifyPassword } from './password';
import { TooManyAttemptsException } from './too-many-attempts';
import { User } from './user.entity';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Compared when the account does not exist, so both answers take the same time. */
  private readonly unknownUserHash = hashPassword(randomBytes(16).toString('hex'));

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly throttle: LoginThrottle,
  ) {}

  /**
   * Changes an email and password for a token. An unknown account and a wrong password get the
   * same answer after the same work, so nobody can find out which emails have an account.
   *
   * @param email Account, in lower case.
   * @param password Password as typed.
   * @param ip Address of the connection, to limit the attempts.
   * @returns A token and how long it lasts.
   * @throws 401 if they do not match, or 429 after too many failures.
   *
   * @author Daniel Fernando La Rotta Peña
   * @version 2026-12-28
   * @since 1.0.0
   */
  async login(email: string, password: string, ip: string): Promise<Session> {
    const retryAfter = this.throttle.take(ip, email);
    if (retryAfter > 0) {
      this.logger.warn('Login blocked: too many failures.');
      throw new TooManyAttemptsException(retryAfter);
    }

    const user = await this.users.findOne({
      where: { email },
      select: { id: true, passwordHash: true },
    });
    const matches = await verifyPassword(password, user?.passwordHash ?? (await this.unknownUserHash));
    if (user === null || !matches) {
      this.logger.warn(`Login failed: ${user === null ? 'unknown account' : `user ${user.id}`}.`);
      throw new UnauthorizedException('Wrong email or password.');
    }

    this.throttle.succeed(ip, email);
    this.logger.log(`Login: user ${user.id}.`);
    return { accessToken: await this.jwt.signAsync({ sub: user.id }), expiresIn: TOKEN_SECONDS };
  }

  /** The account behind a token, or null if the token is not valid or the account is gone. */
  async userOf(token: string): Promise<User | null> {
    let id: unknown;
    try {
      id = (await this.jwt.verifyAsync<{ sub?: unknown }>(token)).sub;
    } catch {
      return null;
    }
    // TypeORM ignores an undefined condition and would return the first account.
    if (typeof id !== 'string') return null;
    return this.users.findOne({ where: { id }, relations: { recruiter: true } });
  }
}
