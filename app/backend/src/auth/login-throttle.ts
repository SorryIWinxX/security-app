import { Injectable } from '@nestjs/common';

const WINDOW_MS = 15 * 60 * 1000;
export const ATTEMPTS_PER_ACCOUNT = 5;
/** Higher than the account's: people in one office, or behind Docker, share an address. */
export const ATTEMPTS_PER_IP = 20;
/** Accounts that one address can create. Each one costs a password hash and a row. */
export const SIGN_UPS_PER_IP = 10;
/** Limits the memory that an attack with many addresses can use. */
const MAX_COUNTERS = 10_000;

interface Counter {
  attempts: number;
  readonly resetAt: number;
}

/**
 * Counts failed logins per address and per account. An attempt counts before the password is
 * checked, so many requests at once cannot pass together; a success gives it back. Counters are
 * in memory: they restart with the server and are not shared between servers.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
@Injectable()
export class LoginThrottle {
  private readonly counters = new Map<string, Counter>();

  /** Counts an attempt. Returns 0 if it can go on, or the seconds to wait. */
  take(ip: string, email: string): number {
    const now = Date.now();
    // The address goes first: once blocked, it cannot create counters for more accounts.
    const byIp = this.counter(`ip:${ip}`, now);
    if (byIp.attempts >= ATTEMPTS_PER_IP) return secondsUntil(byIp, now);
    const byAccount = this.counter(`account:${email}`, now);
    if (byAccount.attempts >= ATTEMPTS_PER_ACCOUNT) return secondsUntil(byAccount, now);
    byIp.attempts += 1;
    byAccount.attempts += 1;
    return 0;
  }

  /** Counts a new account. Returns 0 if it can go on, or the seconds to wait. */
  takeSignUp(ip: string): number {
    const now = Date.now();
    const counter = this.counter(`signup:${ip}`, now);
    if (counter.attempts >= SIGN_UPS_PER_IP) return secondsUntil(counter, now);
    counter.attempts += 1;
    return 0;
  }

  /** Forgets the account's failures. The address only gets this attempt back. */
  succeed(ip: string, email: string): void {
    this.counters.delete(`account:${email}`);
    const byIp = this.counters.get(`ip:${ip}`);
    if (byIp !== undefined && byIp.attempts > 0) byIp.attempts -= 1;
  }

  private counter(key: string, now: number): Counter {
    const saved = this.counters.get(key);
    if (saved !== undefined && saved.resetAt > now) return saved;
    this.counters.delete(key);
    // Every window lasts the same, so the first counters are always the oldest.
    for (const [oldKey, { resetAt }] of this.counters) {
      if (resetAt > now && this.counters.size < MAX_COUNTERS) break;
      this.counters.delete(oldKey);
    }
    const created = { attempts: 0, resetAt: now + WINDOW_MS };
    this.counters.set(key, created);
    return created;
  }
}

function secondsUntil({ resetAt }: Counter, now: number): number {
  return Math.ceil((resetAt - now) / 1000);
}
