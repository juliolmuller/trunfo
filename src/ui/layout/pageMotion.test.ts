import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdPage, leavePopState, type Navigation, pageMotion } from './pageMotion';

function buildNavigation(overrides: Partial<Navigation> = {}): Navigation {
  return {
    action: 'PUSH',
    animatedByBrowser: false,
    from: '/',
    pathname: '/matches/new',
    steps: 1,
    ...overrides,
  };
}

function popState(hasUAVisualTransition: boolean): void {
  window.dispatchEvent(Object.assign(new Event('popstate'), { hasUAVisualTransition }));
}

describe('pageMotion', () => {
  describe('when a link opens a page', () => {
    it('goes forward', () => {
      expect(pageMotion(buildNavigation())).toBe('forward');
    });
  });

  describe('when a link opens the home page', () => {
    it('goes back', () => {
      expect(pageMotion(buildNavigation({ pathname: '/' }))).toBe('back');
    });
  });

  describe('when a link opens the page the current one belongs to', () => {
    it('goes back', () => {
      expect(
        pageMotion(buildNavigation({ from: '/matches/1/players/2', pathname: '/matches/1' })),
      ).toBe('back');
    });
  });

  describe('when a new match takes the place of its form', () => {
    it('goes forward', () => {
      expect(
        pageMotion(
          buildNavigation({ action: 'REPLACE', from: '/matches/new', pathname: '/matches/1' }),
        ),
      ).toBe('forward');
    });
  });

  describe('when the back button is pressed', () => {
    it('goes back, whatever the page', () => {
      expect(pageMotion(buildNavigation({ action: 'POP', steps: -1 }))).toBe('back');
    });
  });

  describe('when the forward button is pressed', () => {
    it('goes forward, even to the home page', () => {
      expect(pageMotion(buildNavigation({ action: 'POP', pathname: '/', steps: 1 }))).toBe(
        'forward',
      );
    });
  });

  describe('when the browser animated the way back itself', () => {
    it('does not move again', () => {
      expect(
        pageMotion(buildNavigation({ action: 'POP', animatedByBrowser: true, steps: -1 })),
      ).toBe('none');
    });
  });

  describe('when a link is followed after the browser animated a way back', () => {
    it('moves as usual', () => {
      expect(pageMotion(buildNavigation({ animatedByBrowser: true }))).toBe('forward');
    });
  });
});

describe('leavePopState', () => {
  const settledWithinEvent = async (waiting: Promise<null>): Promise<boolean> => {
    let settled = false;

    waiting
      .then(() => {
        settled = true;
      })
      .catch(() => undefined);
    await Promise.resolve();
    await Promise.resolve();

    return settled;
  };

  it('waits for the browser to finish its event', async () => {
    popState(false);

    const waiting = leavePopState();

    expect(await settledWithinEvent(waiting)).toBe(false);
    await expect(waiting).resolves.toBeNull();
  });

  describe('when the browser animated the way back itself', () => {
    it('does not wait', async () => {
      popState(true);

      expect(await settledWithinEvent(leavePopState())).toBe(true);
    });
  });
});

describe('holdPage', () => {
  const never = (): Promise<never> => new Promise(() => undefined);
  let opened: boolean;

  const open = (load: () => Promise<unknown>, hold = holdPage): void => {
    opened = false;
    hold(load).then(() => {
      opened = true;
    });
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    popState(false);
    // The first page of the app has limits of its own.
    await holdPage(() => Promise.resolve());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens the page once its data is there', async () => {
    let finish: (value: unknown) => void = () => undefined;

    open(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await vi.advanceTimersByTimeAsync(300);
    expect(opened).toBe(false);

    finish(null);
    await vi.advanceTimersByTimeAsync(0);
    expect(opened).toBe(true);
  });

  it('opens the page without its data when it takes long', async () => {
    open(never);
    await vi.advanceTimersByTimeAsync(799);
    expect(opened).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(opened).toBe(true);
  });

  it('holds the first page of the app for longer', async () => {
    vi.resetModules();

    const fresh = await import('./pageMotion');

    open(never, fresh.holdPage);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(opened).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(opened).toBe(true);
  });

  it('opens the page when its data fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    open(() => Promise.reject(new Error('offline')));
    await vi.advanceTimersByTimeAsync(0);

    expect(opened).toBe(true);
  });

  describe('when the browser already animated the change', () => {
    it('opens the page at once', async () => {
      popState(true);
      open(never);
      await Promise.resolve();
      await Promise.resolve();

      expect(opened).toBe(true);
    });

    it('holds the next page a link opens', async () => {
      popState(true);
      await vi.advanceTimersByTimeAsync(0);
      open(never);
      await vi.advanceTimersByTimeAsync(300);

      expect(opened).toBe(false);
    });
  });
});
