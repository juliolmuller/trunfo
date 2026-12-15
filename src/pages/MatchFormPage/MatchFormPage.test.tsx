import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MatchContext, type MatchContextProps } from '~/contexts';

import { MatchFormPage } from './MatchFormPage';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

function renderForm(createMatch = vi.fn().mockResolvedValue(undefined)) {
  const context = { createMatch } as unknown as MatchContextProps;

  render(
    <MemoryRouter initialEntries={['/new']}>
      <MatchContext value={context}>
        <Routes>
          <Route path="/new" element={<MatchFormPage />} />
          <Route path="/" element={<div>Página inicial</div>} />
        </Routes>
      </MatchContext>
    </MemoryRouter>,
  );

  return { createMatch };
}

const labels = {
  standard: 'Multiplicação pelo número de apostas',
  simplified: 'Simplificada (+10 para acertos e -10 para erros)',
  zeroBidScores: 'Pontuar em acertos com zero apostas (+5 pontos)',
  mustNotEqual: 'Quantidade total de apostas sempre diferente do número de rodadas',
  mustEqual: 'Quantidade total de apostas sempre igual ao número de rodadas',
};

describe('MatchFormPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('when it is rendered', () => {
    it('starts with the default settings', () => {
      renderForm();

      expect(screen.getByRole('radio', { name: labels.standard })).toBeChecked();
      expect(screen.getByRole('radio', { name: labels.simplified })).not.toBeChecked();
      expect(screen.getByRole('switch', { name: labels.zeroBidScores })).not.toBeChecked();
      expect(screen.getByRole('switch', { name: labels.mustNotEqual })).not.toBeChecked();
      expect(screen.getByRole('switch', { name: labels.mustEqual })).not.toBeChecked();
    });
  });

  describe('when the form is submitted with the defaults', () => {
    it('creates a match with the default settings', async () => {
      const user = userEvent.setup();
      const { createMatch } = renderForm();

      await user.click(screen.getByRole('button', { name: 'Próximo' }));

      expect(createMatch).toHaveBeenCalledWith({
        name: '',
        scoringMode: 'standard',
        zeroBidScores: false,
        bidSumRule: 'free',
      });
    });
  });

  describe('when the user fills the form', () => {
    it('creates a match with the chosen settings', async () => {
      const user = userEvent.setup();
      const { createMatch } = renderForm();

      await user.type(screen.getByLabelText('Nome do jogo (opcional)'), 'Copa da Família');
      await user.click(screen.getByRole('radio', { name: labels.simplified }));
      await user.click(screen.getByRole('switch', { name: labels.zeroBidScores }));
      await user.click(screen.getByRole('switch', { name: labels.mustNotEqual }));
      await user.click(screen.getByRole('button', { name: 'Próximo' }));

      expect(createMatch).toHaveBeenCalledWith({
        name: 'Copa da Família',
        scoringMode: 'simplified',
        zeroBidScores: true,
        bidSumRule: 'mustNotEqual',
      });
    });
  });

  describe('when the bids must not equal the number of rounds', () => {
    it('disables the must-equal option', async () => {
      const user = userEvent.setup();

      renderForm();

      await user.click(screen.getByRole('switch', { name: labels.mustNotEqual }));

      expect(screen.getByRole('switch', { name: labels.mustEqual })).toBeDisabled();
    });

    it('restores the free rule when the option is turned off', async () => {
      const user = userEvent.setup();
      const { createMatch } = renderForm();

      await user.click(screen.getByRole('switch', { name: labels.mustNotEqual }));
      await user.click(screen.getByRole('switch', { name: labels.mustNotEqual }));
      await user.click(screen.getByRole('button', { name: 'Próximo' }));

      expect(createMatch).toHaveBeenCalledWith(expect.objectContaining({ bidSumRule: 'free' }));
    });
  });

  describe('when the bids must equal the number of rounds', () => {
    it('disables the must-not-equal option', async () => {
      const user = userEvent.setup();

      renderForm();

      await user.click(screen.getByRole('switch', { name: labels.mustEqual }));

      expect(screen.getByRole('switch', { name: labels.mustNotEqual })).toBeDisabled();
    });

    it('restores the free rule when the option is turned off', async () => {
      const user = userEvent.setup();
      const { createMatch } = renderForm();

      await user.click(screen.getByRole('switch', { name: labels.mustEqual }));
      await user.click(screen.getByRole('switch', { name: labels.mustEqual }));
      await user.click(screen.getByRole('button', { name: 'Próximo' }));

      expect(createMatch).toHaveBeenCalledWith(expect.objectContaining({ bidSumRule: 'free' }));
    });
  });

  describe('when the user cancels', () => {
    it('returns to the home page', async () => {
      const user = userEvent.setup();

      renderForm();

      await user.click(screen.getByRole('button', { name: 'Cancelar' }));

      expect(screen.getByText('Página inicial')).toBeInTheDocument();
    });
  });

  describe('when match creation fails', () => {
    it('re-enables the form after the submission finishes', async () => {
      const user = userEvent.setup();
      let rejectCreation: (error: Error) => void = () => {};

      const createMatch = vi.fn(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectCreation = reject;
          }),
      );

      renderForm(createMatch);

      const cancelButton = screen.getByRole('button', { name: 'Cancelar' });

      await user.click(screen.getByRole('button', { name: 'Próximo' }));
      expect(cancelButton).toBeDisabled();

      await act(async () => rejectCreation(new Error('creation failed')));

      expect(cancelButton).toBeEnabled();
    });
  });
});
