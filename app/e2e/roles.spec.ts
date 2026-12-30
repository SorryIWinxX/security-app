import { expect } from '@playwright/test';
import { ACCOUNTS, logIn, logOut, test } from './app';

test('del registro a la empresa, y borrar la cuenta', async ({ page }) => {
  const elena = { email: `e2e-${String(Date.now())}@example.com`, password: 'una clave de prueba' };
  await page.goto('/empleos/o11');
  await page.getByRole('button', { name: 'Ingresa para postularte' }).click();
  await page.getByRole('link', { name: 'Regístrate gratis' }).click();
  await page.getByRole('textbox', { name: 'Nombre completo' }).fill('Elena Prueba');
  await page.getByRole('textbox', { name: 'Cargo que buscas' }).fill('Auxiliar contable');
  await page.getByRole('textbox', { name: 'Ciudad' }).fill('Barranquilla');
  await page.getByRole('textbox', { name: 'Correo' }).fill(elena.email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill(elena.password);
  await page.getByRole('checkbox').check();
  await page.getByRole('main').getByRole('button', { name: 'Crear cuenta' }).click();

  await test.step('se postula a la vacante que estaba viendo', async () => {
    await expect(page).toHaveURL(/empleos\/o11/);
    await page.getByRole('button', { name: 'Postularme' }).click();
    await expect(page.getByText('Ya te postulaste')).toBeVisible();
    await page.getByRole('link', { name: 'Ver el estado' }).click();
    await expect(page.getByText('Un reclutador la revisará.')).toBeVisible();
    await logOut(page);
  });

  await test.step('el reclutador la acepta y la presenta', async () => {
    await logIn(page, ACCOUNTS.recruiter);
    await page.goto('/panel');
    await page.getByRole('searchbox').fill('Elena Prueba');
    await page.getByRole('link', { name: 'Elena Prueba' }).first().click();
    await page.getByRole('button', { name: 'Aceptar', exact: true }).click();
    await expect(page.getByText('necesita un resumen antes de presentarse')).toBeVisible();
    await page.getByRole('button', { name: 'Añadir resumen' }).first().click();
    await page.getByRole('textbox', { name: 'Resumen' }).fill('Dos años conciliando bancos.');
    await page.getByRole('button', { name: 'Guardar resumen' }).click();
    await page.getByRole('button', { name: 'Presentar al cliente' }).click();
    await expect(page.getByText('Presentada', { exact: true })).toBeVisible();
    await logOut(page);
  });

  await test.step('ella ve el cambio y elimina su cuenta', async () => {
    await logIn(page, elena);
    await page.goto('/mis-postulaciones');
    await expect(page.getByText('La empresa ya recibió tu perfil.')).toBeVisible();
    await page.getByRole('link', { name: 'Mi perfil' }).click();
    await page.getByRole('button', { name: 'Eliminar mi cuenta' }).click();
    await page.getByRole('textbox', { name: 'Tu contraseña' }).fill('incorrecta');
    await page.getByRole('button', { name: 'Eliminar cuenta', exact: true }).click();
    await expect(page.getByText('La contraseña no es correcta.')).toBeVisible();
    await page.getByRole('textbox', { name: 'Tu contraseña' }).fill(elena.password);
    await page.getByRole('button', { name: 'Eliminar cuenta', exact: true }).click();
    await expect(page.getByText('Eliminamos tu cuenta y tus datos.')).toBeVisible();
    await expect(page).toHaveURL('/');
  });
});

test('cada cuenta queda en su zona', async ({ page }) => {
  await page.goto('/panel');
  await expect(page).toHaveURL(/ingresar\?next=%2Fpanel/);

  await logIn(page, ACCOUNTS.applicant);
  await page.goto('/panel');
  await expect(page).toHaveURL('/mis-postulaciones');
  await logOut(page);

  await logIn(page, ACCOUNTS.recruiter);
  await page.goto('/mi-perfil');
  await expect(page).toHaveURL('/panel');
  await expect(page.getByRole('button', { name: 'Restaurar datos de ejemplo' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver portal' }).click();
  await expect(page.getByText('Solo las cuentas de aspirante pueden postularse.')).toBeVisible();
  await logOut(page);

  await logIn(page, ACCOUNTS.admin);
  await expect(page.getByRole('button', { name: 'Restaurar datos de ejemplo' })).toBeVisible();
});

test('una sesión que no sirve vuelve al ingreso', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    sessionStorage.setItem('accessToken', 'no-sirve');
  });
  await page.goto('/panel');
  await expect(page.getByText('Tu sesión terminó.')).toBeVisible();
});

test('el enlace de ingreso no lleva a otro sitio', async ({ page }) => {
  await page.goto('/ingresar?next=https://example.org/');
  await page.getByRole('textbox', { name: 'Correo' }).fill(ACCOUNTS.applicant.email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill(ACCOUNTS.applicant.password);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page).toHaveURL('/mis-postulaciones');
});
