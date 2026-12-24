import { expect, test } from '@playwright/test';

import { createMatch, resetEmulators, signIn } from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test('a signed-in player is offered to install the app on their phone', async ({ page }) => {
  // Chrome decides when to send it, and never does in a test: this stands in for it.
  await page.addInitScript(() => {
    window.addEventListener('load', () => {
      window.dispatchEvent(
        Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: () => {
            document.documentElement.dataset.installation = 'opened';

            return Promise.resolve();
          },
          userChoice: Promise.resolve({ outcome: 'accepted' }),
        }),
      );
    });
  });

  const offer = page.getByText('Instale o Trunfo no seu celular');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Chega de placar no papel.' })).toBeVisible();
  await expect(offer).toBeHidden();

  await signIn(page, 'Ana');
  await expect(offer).toBeVisible();

  // It never covers what is at the end of a page, such as the form's button.
  await createMatch(page, 'Noite de cartas');
  await expect(offer).toBeVisible();

  await page.getByRole('button', { name: 'Instalar' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-installation', 'opened');
  await expect(offer).toBeHidden();
});
