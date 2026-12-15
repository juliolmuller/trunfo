import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PromptModal, type PromptModalProps } from './PromptModal';

function renderModal(props: Partial<PromptModalProps> = {}) {
  const onClose = vi.fn();
  const onSave = vi.fn();

  render(
    <PromptModal
      open
      title="Novo jogador"
      label="Nome do jogador"
      onClose={onClose}
      onSave={onSave}
      {...props}
    />,
  );

  return { onClose, onSave };
}

describe('PromptModal', () => {
  describe('when it is opened', () => {
    it('shows the title and the current value', () => {
      renderModal({ value: 'João' });

      expect(screen.getByText('Novo jogador')).toBeInTheDocument();
      expect(screen.getByRole('textbox')).toHaveValue('João');
    });
  });

  describe('when the form is submitted', () => {
    it('saves the typed value and closes', async () => {
      const user = userEvent.setup();
      const { onClose, onSave } = renderModal();

      await user.type(screen.getByRole('textbox'), 'Ana');
      await user.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(onSave).toHaveBeenCalledWith('Ana');
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe('when the user cancels', () => {
    it('closes without saving', async () => {
      const user = userEvent.setup();
      const { onClose, onSave } = renderModal();

      await user.click(screen.getByRole('button', { name: 'Cancelar' }));

      expect(onClose).toHaveBeenCalledOnce();
      expect(onSave).not.toHaveBeenCalled();
    });
  });
});
