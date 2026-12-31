import type { Account } from '@/models/account';
import { request } from '@/services/http';

export function logIn(email: string, password: string): Promise<{ readonly accessToken: string }> {
  return request('POST', '/auth/login', { body: { email, password } });
}

export function changePassword(currentPassword: string, password: string): Promise<{ readonly accessToken: string }> {
  return request('POST', '/auth/password', { body: { currentPassword, password } });
}

export function getAccount(): Promise<Account> {
  return request('GET', '/auth/me');
}
