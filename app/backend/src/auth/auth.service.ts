import { randomBytes, randomUUID } from 'node:crypto';
import { ConflictException, ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { Candidate } from '../candidates/candidate.entity';
import type { Session, SignUpDto } from './auth.dto';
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
    private readonly dataSource: DataSource,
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
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }

    this.throttle.succeed(ip, email);
    this.logger.log(`Login: user ${user.id}.`);
    return this.sessionOf(user.id);
  }

  /**
   * Creates a candidate and the account that acts as them. The role is fixed here and the
   * request cannot carry one, so nobody signs up as staff.
   *
   * @throws 409 if the email has an account, or 429 after too many from one address. The 409 does
   * reveal that the email has one: hiding it needs email messages, which the app does not send.
   */
  async signUp({ email, password, name, role, city }: SignUpDto, ip: string): Promise<Session> {
    const retryAfter = this.throttle.takeSignUp(ip);
    if (retryAfter > 0) {
      throw new TooManyAttemptsException(retryAfter, 'Se crearon demasiadas cuentas desde tu red.');
    }
    const passwordHash = await hashPassword(password);
    const candidate = { id: randomUUID(), name, role, city, summary: '' };
    try {
      const userId = await this.dataSource.transaction(async (manager) => {
        await manager.insert(Candidate, candidate);
        const user = manager.create(User, {
          email,
          passwordHash,
          role: 'candidate',
          recruiterId: null,
          candidateId: candidate.id,
          consentedAt: new Date(),
        });
        return (await manager.save(user)).id;
      });
      this.logger.log(`Sign up: user ${userId}.`);
      return await this.sessionOf(userId);
    } catch (error) {
      // The unique index decides, so two requests at once cannot both create it.
      if (error instanceof QueryFailedError && 'code' in error && error.code === 'ER_DUP_ENTRY') {
        throw new ConflictException('Ese correo ya tiene una cuenta. Inicia sesión.');
      }
      throw error;
    }
  }

  /** Asks for the password again before something that cannot be undone. Failures count as logins. */
  async confirmPassword({ id, email }: User, password: string, ip: string): Promise<void> {
    const retryAfter = this.throttle.take(ip, email);
    if (retryAfter > 0) throw new TooManyAttemptsException(retryAfter);
    const { passwordHash } = await this.users.findOneOrFail({
      where: { id },
      select: { id: true, passwordHash: true },
    });
    // Not a 401: the session is still good, and the browser closes it with a 401.
    if (!(await verifyPassword(password, passwordHash))) {
      throw new ForbiddenException('La contraseña no es correcta.');
    }
    this.throttle.succeed(ip, email);
  }

  private async sessionOf(userId: string): Promise<Session> {
    return { accessToken: await this.jwt.signAsync({ sub: userId }), expiresIn: TOKEN_SECONDS };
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
    return this.users.findOne({ where: { id }, relations: { recruiter: true, candidate: true } });
  }
}
