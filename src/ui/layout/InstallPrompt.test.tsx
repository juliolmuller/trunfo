import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuth } from '~/data/hooks';
import { type User } from '~/domain/types';
import { renderWithTheme } from '~/test/render';

import { InstallPrompt } from './InstallPrompt';

vi.mock('~/data/hooks', () => ({ useAuth: vi.fn() }));

const OFFER = /^Instale o Trunfo no seu celular/;
const DAY = 24 * 60 * 60 * 1000;
const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const IPHONE_IN_APP =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

const realMatchMedia = window.matchMedia;

function setAccount(user: null | undefined | User): void {
  vi.mocked(useAuth).mockReturnValue({ user });
}

/**
 * Sets the size of the device's screen, and of the page with it.
 */
function setScreen(width: number, height: number): void {
  vi.spyOn(window.screen, 'width', 'get').mockReturnValue(width);
  vi.spyOn(window.screen, 'height', 'get').mockReturnValue(height);
  window.matchMedia = (query) =>
    Object.defineProperty(realMatchMedia(query), 'matches', {
      value: query.includes('orientation: portrait') && height >= width,
    });
}

/**
 * Tells the app, as Chrome does, that it can be installed.
 */
function offerInstallation(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });

  act(() => {
    window.dispatchEvent(event);
  });

  return event;
}

describe('InstallPrompt', () => {
  beforeEach(() => {
    setAccount({ id: 'ana', name: 'Ana' } as User);
    setScreen(412, 915);
  });

  afterEach(() => {
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    window.matchMedia = realMatchMedia;
    localStorage.clear();
  });

  it('offers the installation to a signed-in user on an upright screen', () => {
    renderWithTheme(<InstallPrompt />);
    offerInstallation();

    expect(screen.getByText(OFFER)).toBeVisible();
  });

  it("offers it when the browser was ready before the app's first screen", () => {
    const event = offerInstallation();

    renderWithTheme(<InstallPrompt />);

    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByText(OFFER)).toBeVisible();
  });

  it.each([
    ['signed out', null],
    ['still loading the account', undefined],
  ])('offers nothing when %s', (_, user) => {
    setAccount(user);
    offerInstallation();
    renderWithTheme(<InstallPrompt />);

    expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
  });

  it.each([
    ['wider than tall', 1440, 900],
    ['square', 800, 800],
  ])('offers nothing on a screen that is %s', (_, width, height) => {
    setScreen(width, height);
    offerInstallation();
    renderWithTheme(<InstallPrompt />);

    expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
  });

  it('offers nothing when the browser cannot install the app', () => {
    renderWithTheme(<InstallPrompt />);

    expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
  });

  it('gives way to a more important message', () => {
    offerInstallation();
    renderWithTheme(<InstallPrompt hidden />);

    expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
  });

  describe('when the user accepts', () => {
    it("opens the browser's own installation window and leaves", async () => {
      const event = offerInstallation('accepted');

      renderWithTheme(<InstallPrompt />);
      await userEvent.click(screen.getByRole('button', { name: 'Instalar' }));

      expect(event.prompt).toHaveBeenCalledOnce();
      await waitFor(() => expect(screen.queryByText(OFFER)).not.toBeInTheDocument());
    });

    it("counts giving up in the browser's window as a no", async () => {
      offerInstallation('dismissed');
      renderWithTheme(<InstallPrompt />);
      await userEvent.click(screen.getByRole('button', { name: 'Instalar' }));
      await waitFor(() => expect(screen.queryByText(OFFER)).not.toBeInTheDocument());

      offerInstallation();

      expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
    });
  });

  describe('when the user says not now', () => {
    async function decline(): Promise<void> {
      const { unmount } = renderWithTheme(<InstallPrompt />);

      await userEvent.click(screen.getByRole('button', { name: 'Agora não' }));
      await waitFor(() => expect(screen.queryByText(OFFER)).not.toBeInTheDocument());
      unmount();
    }

    it('stays away for 30 days, then offers again', async () => {
      const now = Date.now();

      offerInstallation();
      await decline();

      vi.spyOn(Date, 'now').mockReturnValue(now + 29 * DAY);

      const early = renderWithTheme(<InstallPrompt />);

      expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
      early.unmount();

      vi.spyOn(Date, 'now').mockReturnValue(now + 31 * DAY);
      renderWithTheme(<InstallPrompt />);

      expect(screen.getByText(OFFER)).toBeVisible();
    });
  });

  it('offers again to someone who comes back to a page left open for 30 days', async () => {
    const now = Date.now();

    offerInstallation();
    renderWithTheme(<InstallPrompt />);
    await userEvent.click(screen.getByRole('button', { name: 'Agora não' }));
    await waitFor(() => expect(screen.queryByText(OFFER)).not.toBeInTheDocument());

    vi.spyOn(Date, 'now').mockReturnValue(now + 31 * DAY);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByText(OFFER)).toBeVisible();
  });

  describe('when in Safari on an iPhone, which has no installation window', () => {
    beforeEach(() => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_SAFARI);
    });

    afterEach(() => {
      Reflect.deleteProperty(navigator, 'standalone');
    });

    it('says how to install it by hand', () => {
      renderWithTheme(<InstallPrompt />);

      expect(screen.getByText(/Compartilhar.*Adicionar à Tela de Início/)).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Entendi' })).toBeVisible();
    });

    it('offers nothing in the installed app', () => {
      Object.assign(navigator, { standalone: true });
      renderWithTheme(<InstallPrompt />);

      expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
    });

    it.each([
      ['Edge', IPHONE_SAFARI.replace('Mobile/', 'EdgiOS/140.0.3485.94 Mobile/')],
      ['Brave', `${IPHONE_SAFARI} Brave`],
      ['DuckDuckGo', `${IPHONE_SAFARI} Ddg/26.0`],
      ['Chrome', IPHONE_SAFARI.replace(/Version\/[\d.]+/, 'CriOS/140.0.7339.101')],
    ])('offers nothing in %s, whose menu differs', (_, userAgent) => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      renderWithTheme(<InstallPrompt />);

      expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
    });

    it("offers nothing inside another app's browser", () => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_IN_APP);
      renderWithTheme(<InstallPrompt />);

      expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
    });
  });
});
