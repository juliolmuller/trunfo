import { screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { FeedbackProvider } from '../../components/Feedback';
import { MatchCode } from './MatchCode';

async function copy(user: UserEvent): Promise<void> {
  renderWithTheme(
    <FeedbackProvider>
      <MatchCode code="K7M2QX" />
    </FeedbackProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Copiar o código' }));
}

describe('MatchCode', () => {
  it('copies the code', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');

    await copy(user);

    expect(write).toHaveBeenCalledExactlyOnceWith('K7M2QX');
    expect(screen.getByText('Código copiado!')).toBeInTheDocument();
  });

  it('says so when the browser does not let it copy', async () => {
    const user = userEvent.setup();

    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));

    await copy(user);

    expect(screen.getByText(/^O navegador não deixou copiar/)).toBeInTheDocument();
    expect(screen.queryByText('Código copiado!')).not.toBeInTheDocument();
  });
});
