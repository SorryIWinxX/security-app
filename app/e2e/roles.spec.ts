import { expect } from '@playwright/test';
import { ACCOUNTS, logIn, logOut, test } from './app';

test('del registro a la contratación, y borrar la cuenta', async ({ page }) => {
  const elena = { email: `e2e-${String(Date.now())}@example.com`, password: 'una clave de prueba' };
  await page.goto('/empleos/o2');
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
    await expect(page).toHaveURL(/empleos\/o2/);
    await page.getByRole('button', { name: 'Postularme' }).click();
    await expect(page.getByText('Ya te postulaste')).toBeVisible();
    await page.getByRole('link', { name: 'Ver el estado' }).click();
    await expect(page.getByText('Falta que la revise.')).toBeVisible();
    await logOut(page);
  });

  await test.step('la empresa la revisa y la contrata', async () => {
    await logIn(page, ACCOUNTS.company);
    await page.getByRole('link', { name: 'Auxiliar de oficina' }).click();
    await expect(page.getByRole('link', { name: elena.email })).toBeVisible();
    await page.getByRole('button', { name: 'Continuar proceso: Elena Prueba' }).click();
    await page.getByRole('button', { name: 'Contratar: Elena Prueba' }).click();
    await expect(page.getByText('Contratada', { exact: true })).toBeVisible();
    await logOut(page);
  });

  await test.step('ella ve el cambio y elimina su cuenta', async () => {
    await logIn(page, elena);
    await page.goto('/mis-postulaciones');
    await expect(page.getByText('La empresa te eligió para esta vacante.')).toBeVisible();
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
  await page.goto('/empresa');
  await expect(page).toHaveURL(/ingresar\?next=%2Fempresa/);

  await logIn(page, ACCOUNTS.applicant);
  await page.goto('/admin/empresas');
  await expect(page).toHaveURL('/mis-postulaciones');
  await logOut(page);

  await logIn(page, ACCOUNTS.company);
  for (const path of ['/mi-perfil', '/admin/empresas']) {
    await page.goto(path);
    await expect(page).toHaveURL('/empresa');
  }
  await page.goto('/empleos');
  await expect(page.getByText('Solo las cuentas de aspirante pueden postularse.')).toBeVisible();
  await logOut(page);

  await logIn(page, ACCOUNTS.otherCompany);
  await page.goto('/empresa/vacantes/o1');
  await expect(page.getByText('No encontramos esa vacante.')).toBeVisible();
  await logOut(page);

  await logIn(page, ACCOUNTS.admin);
  await page.goto('/empresa');
  await expect(page).toHaveURL('/admin/empresas');
});

test('el admin crea una empresa, que publica una vacante, y la suspende', async ({ page }) => {
  const stamp = String(Date.now());
  const name = `Prueba ${stamp}`;
  const email = `empresa-${stamp}@example.com`;
  const title = `Cargo ${stamp}`;
  await logIn(page, ACCOUNTS.admin);
  await page.getByRole('link', { name: 'Crear empresa' }).click();
  await page.getByRole('textbox', { name: 'Nombre de la empresa' }).fill(name);
  await page.getByRole('textbox', { name: 'NIT' }).fill('123');
  await page.getByRole('textbox', { name: 'Ciudad' }).fill('Pereira');
  await page.getByRole('textbox', { name: 'Correo de acceso' }).fill(email);
  await page.getByRole('button', { name: 'Crear empresa' }).click();
  await expect(page.getByText('Escríbelo así: 900123456-7.')).toBeVisible();
  await page.getByRole('textbox', { name: 'NIT' }).fill(`${stamp.slice(-9)}-1`);
  await page.getByRole('button', { name: 'Crear empresa' }).click();
  const temporary = await page.locator('code').innerText();
  await logOut(page);

  await test.step('la empresa cambia su contraseña temporal', async () => {
    await logIn(page, { email, password: temporary });
    await expect(page).toHaveURL('/clave');
    await page.goto('/empresa');
    await expect(page).toHaveURL('/clave');
    await page.getByRole('textbox', { name: 'Contraseña temporal' }).fill(temporary);
    await page.getByRole('textbox', { name: 'Contraseña nueva', exact: true }).fill('una clave de empresa');
    await page.getByRole('textbox', { name: 'Repite la contraseña nueva' }).fill('una clave de empresa');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page).toHaveURL('/empresa');
  });

  await test.step('publica, edita y cierra una vacante', async () => {
    await page.getByRole('link', { name: 'Publicar vacante' }).click();
    await page.getByRole('textbox', { name: 'Cargo' }).fill(title);
    await page.getByRole('textbox', { name: 'Ciudad' }).fill('Pereira');
    await page.getByRole('combobox', { name: 'Modalidad' }).selectOption('remote');
    await page.getByRole('textbox', { name: 'Salario mínimo' }).fill('3000000');
    await page.getByRole('textbox', { name: 'Salario máximo' }).fill('2000000');
    await page.getByRole('textbox', { name: 'Descripción' }).fill('Una vacante creada por una prueba.');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('No puede ser menor que el mínimo.')).toBeVisible();
    await page.getByRole('textbox', { name: 'Salario máximo' }).fill('4000000');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.getByRole('link', { name: 'Editar' }).click();
    await page.getByRole('textbox', { name: 'Ciudad' }).fill('Armenia');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await page.getByRole('link', { name: 'Ver en el portal' }).click();
    await expect(page.getByRole('article')).toContainText('Armenia');
    await page.goBack();
    await page.getByRole('button', { name: 'Cerrar vacante' }).click();
    await page.getByRole('button', { name: 'Reabrir vacante' }).click();
    await expect(page.getByRole('button', { name: 'Cerrar vacante' })).toBeVisible();
    await logOut(page);
  });

  await test.step('el admin la suspende', async () => {
    await logIn(page, ACCOUNTS.admin);
    await page.getByRole('searchbox').fill(name);
    await page.getByRole('link', { name }).click();
    await page.getByRole('button', { name: 'Suspender empresa' }).click();
    await expect(page.getByRole('button', { name: 'Activar empresa' })).toBeVisible();
    // Leaves nothing published: a suspended company is not on the board.
    await page.goto(`/empleos?search=${encodeURIComponent(title)}`);
    await expect(page.getByText('No hay vacantes con esa búsqueda')).toBeVisible();
    await logOut(page);
    await page.goto('/ingresar');
    await page.getByRole('textbox', { name: 'Correo' }).fill(email);
    await page.getByRole('textbox', { name: 'Contraseña' }).fill('una clave de empresa');
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page.getByText('Tu cuenta está suspendida.')).toBeVisible();
  });
});

test('las zonas privadas caben en un teléfono', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const pages = [
    [ACCOUNTS.company, ['/empresa', '/empresa/vacantes/o1', '/empresa/vacantes/o1/editar', '/empresa/perfil', '/clave']],
    [ACCOUNTS.admin, ['/admin/empresas', '/admin/empresas/c1', '/admin/empresas/nueva', '/admin/vacantes', '/admin/aspirantes']],
  ] as const;
  for (const [account, paths] of pages) {
    await logIn(page, account);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await logOut(page);
  }
});

test('una sesión que no sirve vuelve al ingreso', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    sessionStorage.setItem('accessToken', 'no-sirve');
  });
  await page.goto('/empresa');
  await expect(page.getByText('Tu sesión terminó.')).toBeVisible();
});

test('el enlace de ingreso no lleva a otro sitio', async ({ page }) => {
  await page.goto('/ingresar?next=https://example.org/');
  await page.getByRole('textbox', { name: 'Correo' }).fill(ACCOUNTS.applicant.email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill(ACCOUNTS.applicant.password);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page).toHaveURL('/mis-postulaciones');
});
