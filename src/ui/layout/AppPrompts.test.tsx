import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuth } from '~/data/hooks';
import { type User } from '~/domain/types';
import { IPHONE_SAFARI, resetScreen, setScreen } from '~/test/device';
import { renderWithTheme } from '~/test/render';

import { FeedbackProvider, useFeedback } from '../components/Feedback';
import { AppPrompts } from './AppPrompts';

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW: vi.fn() }));
vi.mock('~/data/hooks', () => ({ useAuth: vi.fn() }));

const OFFER = /^Instale o Trunfo no seu celular/;
const UPDATE = 'Tem uma versão nova do Trunfo.';

function setNewVersion(ready: boolean): void {
  vi.mocked(useRegisterSW).mockReturnValue({
    needRefresh: [ready, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  });
}

function CopyButton(): ReactNode {
  const { notify } = useFeedback();

  return (
    <button type="button" onClick={() => notify('Código copiado!')}>
      Copiar
    </button>
  );
}

function renderPrompts(): void {
  renderWithTheme(
    <FeedbackProvider>
      <CopyButton />
      <AppPrompts />
    </FeedbackProvider>,
  );
}

describe('AppPrompts', () => {
  // Someone signed in, on Safari on an iPhone, who is offered to install the app.
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'ana', name: 'Ana' } as User });
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_SAFARI);
    setScreen(412, 915);
    setNewVersion(false);
  });

  afterEach(() => {
    resetScreen();
    localStorage.clear();
  });

  it('shows the notice of a new version before the offer to install', () => {
    setNewVersion(true);
    renderPrompts();

    expect(screen.getByText(UPDATE)).toBeVisible();
    expect(screen.queryByText(OFFER)).not.toBeInTheDocument();
  });

  it.each([
    ['the offer to install', OFFER, false],
    ['the notice of a new version', UPDATE, true],
  ])('hides %s while a short message shows, and brings it back', async (_, text, ready) => {
    setNewVersion(ready);
    renderPrompts();
    expect(screen.getByText(text)).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Copiar' }));
    expect(screen.getByText('Código copiado!')).toBeVisible();
    await waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(await screen.findByText(text)).toBeVisible();
  });
});
