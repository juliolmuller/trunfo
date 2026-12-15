import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { MatchContext, type MatchContextProps } from '~/contexts';

import { HomePage } from './HomePage';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

function renderHomePage() {
  const findMatchByKey = vi.fn().mockResolvedValue(undefined);
  const context = { findMatchByKey } as unknown as MatchContextProps;

  render(
    <MemoryRouter initialEntries={['/']}>
      <MatchContext value={context}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/new" element={<div>Nova partida</div>} />
        </Routes>
      </MatchContext>
    </MemoryRouter>,
  );

  return { findMatchByKey };
}

describe('HomePage', () => {
  describe('when it is rendered', () => {
    it('offers the access and creation actions', () => {
      renderHomePage();

      expect(screen.getByRole('button', { name: 'Acessar um jogo' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Criar um novo jogo' })).toBeInTheDocument();
    });
  });

  describe('when the user chooses to create a match', () => {
    it('navigates to the match form', async () => {
      const user = userEvent.setup();

      renderHomePage();

      await user.click(screen.getByRole('button', { name: 'Criar um novo jogo' }));

      expect(screen.getByText('Nova partida')).toBeInTheDocument();
    });
  });

  describe('when the user chooses to access a match', () => {
    it('reveals the key field and keeps entering disabled', async () => {
      const user = userEvent.setup();

      renderHomePage();

      await user.click(screen.getByRole('button', { name: 'Acessar um jogo' }));

      expect(await screen.findByPlaceholderText('Difite a Chave de acesso')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
    });

    it('normalizes the key to uppercase and limits it to six characters', async () => {
      const user = userEvent.setup();

      renderHomePage();

      await user.click(screen.getByRole('button', { name: 'Acessar um jogo' }));

      const input = await screen.findByPlaceholderText('Difite a Chave de acesso');

      await user.type(input, 'abc1234');

      expect(input).toHaveValue('ABC123');
    });

    it('enables entering once six characters are typed', async () => {
      const user = userEvent.setup();

      renderHomePage();

      await user.click(screen.getByRole('button', { name: 'Acessar um jogo' }));

      const input = await screen.findByPlaceholderText('Difite a Chave de acesso');

      await user.type(input, 'ABC12');
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();

      await user.type(input, '3');
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
    });

    it('searches for the match with the typed key', async () => {
      const user = userEvent.setup();
      const { findMatchByKey } = renderHomePage();

      await user.click(screen.getByRole('button', { name: 'Acessar um jogo' }));
      await user.type(await screen.findByPlaceholderText('Difite a Chave de acesso'), 'ABC123');
      await user.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(findMatchByKey).toHaveBeenCalledWith('ABC123');
    });
  });
});
