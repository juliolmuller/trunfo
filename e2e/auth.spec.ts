import { expect, test } from '@playwright/test';

import { createMatch, resetEmulators, signIn } from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test('a person signs in and signs out @desktop', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Chega de placar no papel.' })).toBeVisible();

  await signIn(page, 'Ana');
  await expect(page.getByRole('link', { name: 'Novo jogo' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Sua conta' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();

  await expect(page.getByRole('heading', { name: 'Chega de placar no papel.' })).toBeVisible();
});

test('on a phone, the sign-in icon in the header is large enough for a thumb', async ({ page }) => {
  await page.goto('/');

  // The top bar shows while the page loads, and again, drawn anew, with it.
  await expect(page.getByRole('heading', { name: 'Chega de placar no papel.' })).toBeVisible();

  const button = page.getByRole('banner').getByRole('button', { name: 'Entrar com Google' });

  await expect(button).toBeVisible();
  await expect(button).toHaveText('');

  // As rendered, so a scaled-down button would fail too.
  const target = (await button.boundingBox())!;

  expect(target.width).toBeGreaterThanOrEqual(48);
  expect(target.height).toBeGreaterThanOrEqual(48);
});

test('a player changes their public name and avatar, and the open match shows them', async ({
  page,
}) => {
  await page.goto('/');
  await signIn(page, 'Ana');
  await createMatch(page, 'Perfil');
  await expect(page.getByRole('listitem').filter({ hasText: 'Ana' })).toBeVisible();

  await page.getByRole('button', { name: 'Sua conta' }).click();
  await page.getByRole('menuitem', { name: 'Editar perfil' }).click();

  const dialog = page.getByRole('dialog', { name: 'Seu perfil' });
  const name = dialog.getByRole('textbox', { name: 'Nome' });

  await name.fill('Aninha');
  await dialog.getByRole('button', { name: 'Pixel' }).click();

  const chosen = dialog.getByRole('radio', { name: 'Avatar 3' });

  await chosen.click();
  await expect(chosen).toBeChecked();

  const avatar = await chosen.locator('img').getAttribute('src');

  expect(avatar).toMatch(/^https:\/\/api\.dicebear\.com\/10\.x\/pixel-art\/svg\?seed=/);
  await dialog.getByRole('button', { name: 'Salvar' }).click();

  await expect(dialog).toBeHidden();

  const row = page.getByRole('listitem').filter({ hasText: 'Aninha' });

  await expect(row).toBeVisible();
  await expect(row.locator(`img[src="${avatar}"]`)).toHaveCount(1);

  await page.getByRole('button', { name: 'Sua conta' }).click();
  await expect(page.getByRole('menu').getByText('Aninha')).toBeVisible();
  await page.keyboard.press('Escape');

  // The profile stays after reloading, and the dialog starts from it.
  await page.reload();
  await page.getByRole('button', { name: 'Sua conta' }).click();
  await page.getByRole('menuitem', { name: 'Editar perfil' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Nome' })).toHaveValue('Aninha');
  await expect(dialog.getByRole('button', { name: 'Pixel' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(dialog.getByRole('radio', { name: 'Avatar 1' })).toBeChecked();
  await expect(dialog.getByRole('radio', { name: 'Avatar 1' }).locator('img')).toHaveAttribute(
    'src',
    avatar ?? '',
  );
});
