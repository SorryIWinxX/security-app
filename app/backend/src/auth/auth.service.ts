import { randomBytes, randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Candidate } from '../candidates/candidate.entity';
import { isDuplicate } from '../database/is-duplicate';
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
      select: {
        id: true,
        passwordHash: true,
        active: true,
        tokenVersion: true,
        company: { id: true, active: true },
      },
      relations: { company: true },
    });
    const matches = await verifyPassword(password, user?.passwordHash ?? (await this.unknownUserHash));
    if (user === null || !matches) {
      this.logger.warn(`Login failed: ${user === null ? 'unknown account' : `user ${user.id}`}.`);
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }

    this.throttle.succeed(ip, email);
    // Only after the right password, so it does not reveal which emails have an account.
    if (isSuspended(user)) {
      this.logger.warn(`Login blocked: user ${user.id} is suspended.`);
      throw new ForbiddenException('Tu cuenta está suspendida. Comunícate con el administrador.');
    }
    this.logger.log(`Login: user ${user.id}.`);
    return this.sessionOf(user);
  }

  /**
   * Creates a candidate and the account that acts as them. The role is fixed here and the
   * request cannot carry one, so nobody signs up as an admin or a company.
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
      const user = await this.dataSource.transaction(async (manager) => {
        await manager.insert(Candidate, candidate);
        const account = manager.create(User, {
          email,
          passwordHash,
          role: 'candidate',
          companyId: null,
          candidateId: candidate.id,
          consentedAt: new Date(),
        });
        return manager.save(account);
      });
      this.logger.log(`Sign up: user ${user.id}.`);
      return await this.sessionOf(user);
    } catch (error) {
      // The unique index decides, so two requests at once cannot both create it.
      if (isDuplicate(error)) {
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

  /** Saves a new password and ends the other sessions, in case someone else has one. */
  async changePassword(user: User, current: string, next: string, ip: string): Promise<Session> {
    await this.confirmPassword(user, current, ip);
    if (current === next) throw new BadRequestException('Usa una contraseña distinta de la actual.');
    await this.users.update(user.id, {
      passwordHash: await hashPassword(next),
      mustChangePassword: false,
      tokenVersion: () => 'token_version + 1',
    });
    this.logger.log(`Password changed: user ${user.id}.`);
    return this.sessionOf(await this.users.findOneByOrFail({ id: user.id }));
  }

  private async sessionOf({ id, tokenVersion }: User): Promise<Session> {
    const accessToken = await this.jwt.signAsync({ sub: id, ver: tokenVersion });
    return { accessToken, expiresIn: TOKEN_SECONDS };
  }

  /** The account behind a token, or null if the token is not valid or the account cannot be used. */
  async userOf(token: string): Promise<User | null> {
    let id: unknown;
    let version: unknown;
    try {
      ({ sub: id, ver: version } = await this.jwt.verifyAsync<{ sub?: unknown; ver?: unknown }>(token));
    } catch {
      return null;
    }
    // TypeORM ignores an undefined condition and would return the first account.
    if (typeof id !== 'string') return null;
    const user = await this.users.findOne({
      where: { id },
      relations: { company: true, candidate: true },
    });
    return user === null || user.tokenVersion !== version || isSuspended(user) ? null : user;
  }
}

function isSuspended({ active, company }: User): boolean {
  return !active || company?.active === false;
}
