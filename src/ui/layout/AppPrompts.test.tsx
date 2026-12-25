import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { FeedbackProvider, useFeedback } from '../components/Feedback';
import { AppPrompts } from './AppPrompts';

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW: vi.fn() }));
vi.mock('./InstallPrompt', () => ({
  InstallPrompt: ({ hidden }: { hidden: boolean }) => (hidden ? null : <p>Oferta de instalar</p>),
}));

const OFFER = 'Oferta de instalar';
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
  beforeEach(() => {
    setNewVersion(false);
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
