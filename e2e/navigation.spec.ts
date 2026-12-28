import { expect, type Page, test } from '@playwright/test';

import { addGuest, createMatch, newPerson, resetEmulators, signIn } from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

interface MotionWindow {
  motionRunning: boolean;
  seenMotion: Set<string>;
}

/**
 * The names of the animations that ran on the old and the new page while `act`
 * changed the page. It waits for them to end, however slow the machine is, so
 * that none is left for the next call to see. With `still`, no motion is
 * expected, and it only gives one the time to show.
 */
async function motionOf(
  page: Page,
  act: () => Promise<unknown>,
  { still = false } = {},
): Promise<string[]> {
  await page.evaluate(() => {
    const seen = new Set<string>();
    const motion = Object.assign(window, { motionRunning: false, seenMotion: seen });

    const watch = (): void => {
      // The watcher of an earlier call gives way to this one.
      if (motion.seenMotion !== seen) {
        return;
      }

      motion.motionRunning = false;

      for (const animation of document.getAnimations()) {
        const name = (animation as CSSAnimation).animationName;

        if (name?.startsWith('trunfo-page-')) {
          seen.add(name);
          motion.motionRunning = true;
        }
      }

      requestAnimationFrame(watch);
    };

    watch();
  });
  await act();

  if (still) {
    await page.waitForTimeout(600);
  } else {
    await page.waitForFunction(() => {
      const { motionRunning, seenMotion } = window as unknown as MotionWindow;

      return seenMotion.size > 0 && !motionRunning;
    });
  }

  return page.evaluate(() => [...(window as unknown as MotionWindow).seenMotion].sort());
}

const FADE = ['trunfo-page-fade-in', 'trunfo-page-fade-out'];
const FORWARD = [...FADE, 'trunfo-page-from-right', 'trunfo-page-to-left'];
const BACK = [...FADE, 'trunfo-page-from-left', 'trunfo-page-to-right'];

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
    await motionOf(page, () => page.getByRole('link', { name: 'Noite de cartas' }).click(), {
      still: true,
    }),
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

  // Short enough for both pages to scroll, so the browser alone would not bring
  // the home page to its top.
  await page.setViewportSize({ width: 412, height: 360 });
  await page.evaluate(() => window.scrollTo(0, 300));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
  await page.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Oi, Ana!' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  // Checked with the list there, since the page is taller while it loads.
  await expect(page.getByRole('link', { name: /Noite de cartas/ })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeGreaterThan(0);
});

test('a touch before the new page starts to show ends the motion too', async ({ page }) => {
  const errors: string[] = [];

  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /transition/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  await page.goto('/nada-aqui');
  await expect(page.getByRole('link', { name: 'Voltar ao início' })).toBeVisible();

  // The touch comes once the page has changed, while its pictures are still
  // being taken: too short a time for a real one to be aimed at.
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);

    document.startViewTransition = (options) => {
      const transition = start(options);

      transition.updateCallbackDone
        .then(() => window.dispatchEvent(new PointerEvent('pointerdown')))
        .catch(() => undefined);
      transition.ready
        .then(async () => {
          const began = performance.now();

          await transition.finished;
          Object.assign(window, { motionTook: performance.now() - began });
        })
        .catch(() => undefined);

      return transition;
    };
  });
  await page.getByRole('link', { name: 'Voltar ao início' }).click();

  const took = await page.waitForFunction(
    () => (window as unknown as { motionTook?: number }).motionTook,
  );

  // The whole motion takes 450 ms once it starts.
  expect(await took.jsonValue()).toBeLessThan(300);
  expect(errors).toEqual([]);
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

/**
 * Records, from now on, every loader and placeholder that gets into the page,
 * even one too quick to be seen.
 */
async function recordLoaders(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const seen: string[] = [];

    Object.assign(window, { seenLoaders: seen });
    new MutationObserver(() => {
      if (document.querySelector('[role="progressbar"][aria-label], .MuiSkeleton-root')) {
        seen.push(window.location.pathname);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });

  return () => page.evaluate(() => (window as unknown as { seenLoaders: string[] }).seenLoaders);
}

test('pages open complete, without flashing a loader @desktop', async ({
  browser,
  page,
  baseURL,
}) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Noite de cartas');

  const matchHeading = page.getByRole('heading', { level: 1, name: 'Noite de cartas' });
  const homeHeading = page.getByRole('heading', { name: 'Oi, Ana!' });
  const matchLink = page.getByRole('link', { name: /Noite de cartas/ });
  const loaders = await recordLoaders(page);

  await page.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(homeHeading).toBeVisible();
  await expect(matchLink).toBeVisible();
  await matchLink.click();
  await expect(matchHeading).toBeVisible();
  await page.goBack();
  await expect(homeHeading).toBeVisible();
  await page.goForward();
  await expect(matchHeading).toBeVisible();
  expect(await loaders()).toEqual([]);

  // Someone who never opened the match has nothing of it on their device.
  const bia = await newPerson(browser, baseURL);

  await signIn(bia, 'Bia');

  const biaLoaders = await recordLoaders(bia);

  await bia.evaluate((path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, new URL(page.url()).pathname);
  await expect(bia.getByRole('heading', { level: 1, name: 'Noite de cartas' })).toBeVisible();
  expect(await biaLoaders()).toEqual([]);

  // The match is still live after being opened from another page.
  await addGuest(page, 'Caio');
  await expect(bia.getByRole('listitem').filter({ hasText: 'Caio' })).toBeVisible();
  await bia.context().close();
});
