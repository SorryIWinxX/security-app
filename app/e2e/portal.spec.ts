import { expect } from '@playwright/test';
import { ACCOUNTS, logIn, test } from './app';

test('busca desde la portada', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Vacantes recientes' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Ciudad' }).fill('barranquilla');
  await page.getByRole('button', { name: 'Buscar empleo' }).click();
  await expect(page.getByRole('status')).toHaveText('2 empleos');
  await page.getByRole('link', { name: /Auxiliar contable/ }).click();
  await expect(page.getByRole('article')).toContainText('concilia bancos');
});

test('filtra, pagina y vuelve atrás', async ({ page }) => {
  await page.goto('/empleos');
  await expect(page.getByRole('status')).toHaveText('11 empleos');
  await page.getByRole('combobox', { name: 'Modalidad' }).selectOption('remote');
  await expect(page.getByRole('status')).toHaveText('2 empleos');
  await page.goBack();
  await expect(page.getByRole('status')).toHaveText('11 empleos');
  await page.getByRole('button', { name: /page 2/ }).click();
  await expect(page.getByRole('article')).toContainText('Auxiliar contable');
});

test('elegir una vacante no mueve la lista', async ({ page }) => {
  await page.goto('/empleos');
  const job = page.getByRole('link', { name: /Barista/ });
  await job.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(300);
  await job.click();
  await expect(page.getByRole('article')).toContainText('Prepara bebidas');
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 50);
});

for (const [name, query] of [
  ['un filtro inválido', 'workMode=x'],
  ['una página que no es un número', 'page=abc'],
  ['una página que no existe', 'page=99'],
] as const) {
  test(`muestra vacantes con ${name}`, async ({ page }) => {
    await page.goto(`/empleos?${query}`);
    await expect(page.getByRole('status')).toHaveText('11 empleos', { timeout: 2_000 });
    await expect(page.getByRole('article')).toBeVisible();
  });
}

test('explica una búsqueda sin resultados y una vacante cerrada', async ({ page }) => {
  await page.goto('/empleos?search=zzzz');
  await expect(page.getByText('No hay vacantes con esa búsqueda')).toBeVisible();
  await page.goto('/empleos/o5');
  await expect(page.getByRole('alert')).toHaveText('Esta vacante ya no está disponible.');
});

test('cabe en un teléfono', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await logIn(page, ACCOUNTS.applicant);
  for (const path of ['/', '/empleos', '/empleos/o4', '/mis-postulaciones', '/mi-perfil', '/privacidad']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
