import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { test as base, expect, type Page } from '@playwright/test';

const file = join(__dirname, '../.env');
const env = { ...(existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}), ...process.env };

export const ACCOUNTS = {
  admin: { email: 'dana@example.com', password: env.DEMO_ADMIN_PASSWORD ?? '' },
  company: { email: 'dental@example.com', password: env.DEMO_COMPANY_PASSWORD ?? '' },
  otherCompany: { email: 'techos@example.com', password: env.DEMO_COMPANY_PASSWORD ?? '' },
  applicant: { email: 'lucia@example.com', password: env.DEMO_CANDIDATE_PASSWORD ?? '' },
};

/** Every test also fails if the page throws or the Content-Security-Policy blocks something. */
export const test = base.extend<{ noErrors: undefined }>({
  noErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        // The browser also writes each 4xx answer here; the tests check those on the screen.
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          errors.push(message.text());
        }
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export async function logIn(page: Page, { email, password }: { email: string; password: string }) {
  await page.goto('/ingresar');
  await page.getByRole('textbox', { name: 'Correo' }).fill(email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill(password);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page).not.toHaveURL(/ingresar/);
}

export async function logOut(page: Page) {
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByRole('button', { name: 'Salir' })).toHaveCount(0);
}
