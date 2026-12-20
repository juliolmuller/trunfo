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
  await dialog.getByRole('radio', { name: 'Avatar 3' }).click();
  await expect(dialog.getByRole('radio', { name: 'Avatar 3' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Salvar' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('listitem').filter({ hasText: 'Aninha' })).toBeVisible();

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
});
