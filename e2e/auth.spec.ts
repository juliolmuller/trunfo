import { expect, test } from '@playwright/test';

import { resetEmulators, signIn } from './support';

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
