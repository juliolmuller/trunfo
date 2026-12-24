import { describe, expect, it } from 'vitest';

import { leavePopState, type Navigation, pageMotion } from './pageMotion';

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
