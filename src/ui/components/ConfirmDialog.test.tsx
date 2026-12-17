import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { ConfirmDialog } from './ConfirmDialog';

describe('ConfirmDialog', () => {
  it('can be dismissed while its action is still running', async () => {
    const onClose = vi.fn();

    renderWithTheme(
      <ConfirmDialog
        open
        pending
        title="Encerrar o jogo?"
        body="Ninguém poderá mais jogar."
        confirmLabel="Encerrar"
        onConfirm={vi.fn()}
        onClose={onClose}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalled();
  });
});
