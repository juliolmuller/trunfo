import { expect, type Page, test } from '@playwright/test';

import { addGuest, createMatch, resetEmulators, signIn } from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

/**
 * The names of the animations that ran on the old and the new page while `act`
 * changed the page.
 */
async function motionOf(page: Page, act: () => Promise<unknown>): Promise<string[]> {
  await page.evaluate(() => {
    const seen = new Set<string>();

    Object.assign(window, { seenMotion: seen });

    const watch = (): void => {
      for (const animation of document.getAnimations()) {
        const name = (animation as CSSAnimation).animationName;

        if (name?.startsWith('trunfo-page-')) {
          seen.add(name);
        }
      }

      requestAnimationFrame(watch);
    };

    watch();
  });
  await act();
  await page.waitForTimeout(600);

  return page.evaluate(() =>
    [...(window as unknown as { seenMotion: Set<string> }).seenMotion]
      .filter((name) => !name.includes('fade'))
      .sort(),
  );
}

const FORWARD = ['trunfo-page-from-right', 'trunfo-page-to-left'];
const BACK = ['trunfo-page-from-left', 'trunfo-page-to-right'];

test('a person moves between the pages as in an Android app @desktop', async ({ page }) => {
  await signIn(page, 'Ana');

  const matchHeading = page.getByRole('heading', { level: 1, name: 'Noite de cartas' });
  const homeHeading = page.getByRole('heading', { name: 'Oi, Ana!' });

  // Opening the form and creating the match go forward.
  expect(
    await motionOf(page, () => page.getByRole('link', { name: 'Novo jogo' }).first().click()),
  ).toEqual(FORWARD);
  await page.getByRole('textbox', { name: 'Nome do jogo' }).fill('Noite de cartas');
  expect(
    await motionOf(page, () => page.getByRole('button', { name: 'Criar jogo' }).click()),
  ).toEqual(FORWARD);
  await expect(matchHeading).toBeVisible();

  // The brand in the top bar goes back home.
  expect(
    await motionOf(page, () => page.getByRole('link', { name: 'Início', exact: true }).click()),
  ).toEqual(BACK);
  await expect(homeHeading).toBeVisible();

  // So do the browser's own buttons, each in its direction.
  expect(await motionOf(page, () => page.goBack())).toEqual(BACK);
  await expect(matchHeading).toBeVisible();
  expect(await motionOf(page, () => page.goForward())).toEqual(FORWARD);
  await expect(homeHeading).toBeVisible();

  // Without motion for those who asked their device for less of it.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(
    await motionOf(page, () => page.getByRole('link', { name: 'Noite de cartas' }).click()),
  ).toEqual([]);
  await expect(matchHeading).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // A page that doesn't exist leads back home like any other.
  await page.goto('/nada-aqui');
  expect(
    await motionOf(page, () => page.getByRole('link', { name: 'Voltar ao início' }).click()),
  ).toEqual(BACK);
  await expect(homeHeading).toBeVisible();
});

test('a page opens at its top, however far down the last one was', async ({ page }) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Noite de cartas');

  for (const name of ['Bia', 'Caio', 'Duda', 'Edu', 'Fabi']) {
    await addGuest(page, name);
  }

  await page.evaluate(() => window.scrollTo(0, 300));
  await page.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Oi, Ana!' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('a tap while the page still moves reaches the new page', async ({ page }) => {
  await page.goto('/nada-aqui');

  const session = await page.context().newCDPSession(page);
  const link = page.getByRole('link', { name: 'Voltar ao início' });

  await expect(link).toBeVisible();
  // Slow enough for the tap to land in the middle of the motion.
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: 0.03 });
  await link.click();
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .some((animation) =>
        (animation as CSSAnimation).animationName?.startsWith('trunfo-page-from'),
      ),
  );

  const input = page.getByRole('textbox', { name: 'Entrar com o código do jogo' });
  const box = (await input.boundingBox())!;
  const point = { x: box.x + 30, y: box.y + box.height / 2 };

  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  // As long as a finger stays on the screen.
  await page.waitForTimeout(70);
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(input).toBeFocused();
});
