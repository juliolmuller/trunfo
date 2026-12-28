import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The id a page gets when it loads now.
 */
async function load(): Promise<string> {
  vi.resetModules();

  return (await import('./instanceId')).instanceId;
}

beforeEach(() => sessionStorage.clear());
afterEach(() => sessionStorage.clear());

describe('instanceId', () => {
  it('has the length the security rules ask for', async () => {
    expect(await load()).toHaveLength(32);
  });

  it('is the same after a reload', async () => {
    const id = await load();

    window.dispatchEvent(new Event('pagehide'));

    expect(await load()).toBe(id);
  });

  it('is another in a duplicated tab, which copies the storage of an open one', async () => {
    const id = await load();

    expect(sessionStorage).toHaveLength(0);
    expect(await load()).not.toBe(id);
  });

  it('leaves nothing to copy once the browser brings the page back', async () => {
    await load();
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pageshow'));

    expect(sessionStorage).toHaveLength(0);
  });
});

describe('a known place', () => {
  it('is remembered after a reload, until it is forgotten', async () => {
    await load();
    (await import('./instanceId')).rememberPlace('m1/ana');
    window.dispatchEvent(new Event('pagehide'));
    await load();

    const { forgetPlace, isKnownPlace } = await import('./instanceId');

    expect(isKnownPlace('m1/ana')).toBe(true);
    expect(isKnownPlace('m2/ana')).toBe(false);

    forgetPlace('m1/ana');
    expect(isKnownPlace('m1/ana')).toBe(false);
  });

  it('is not known to a duplicated tab', async () => {
    await load();
    (await import('./instanceId')).rememberPlace('m1/ana');
    await load();

    expect((await import('./instanceId')).isKnownPlace('m1/ana')).toBe(false);
  });
});
