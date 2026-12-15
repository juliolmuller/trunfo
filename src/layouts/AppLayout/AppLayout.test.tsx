import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { darkTheme, lightTheme } from '~/config';
import { AuthContext, type AuthContextProps } from '~/contexts/auth.context';
import { ThemeProvider } from '~/contexts/theme.context';
import { type User } from '~/models';
import { buildAuthValue } from '~/test/context-mocks';

import { AppLayout } from './AppLayout';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

const user: User = { id: 'user-1', name: 'Ana', avatar: 'ana.svg' };

interface RenderOptions {
  auth?: AuthContextProps;
}

function renderLayout({ auth = buildAuthValue(user) }: RenderOptions = {}) {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthContext value={auth}>
        <ThemeProvider dark={darkTheme} light={lightTheme}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<div>Conteúdo da página</div>} />
            </Route>
          </Routes>
        </ThemeProvider>
      </AuthContext>
    </MemoryRouter>,
  );

  return auth;
}

describe('AppLayout', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('when the page is ready', () => {
    it('shows the app bar over the routed page', () => {
      renderLayout();

      expect(screen.getByText('Trunfo')).toBeInTheDocument();
      expect(screen.getByText('Conteúdo da página')).toBeInTheDocument();
    });
  });

  describe('when the authentication is still loading', () => {
    it('shows the loading indicator in place of the page', () => {
      renderLayout({ auth: { ...buildAuthValue(user), isLoading: true } });

      expect(screen.queryByText('Conteúdo da página')).not.toBeInTheDocument();
      expect(document.querySelector('svg[viewBox="0 0 100 100"]')).toBeInTheDocument();
    });
  });

  describe('when the menu is opened', () => {
    it('shows the theme toggle and the sign-out option', async () => {
      const actions = userEvent.setup();

      renderLayout();

      await actions.click(screen.getByRole('button', { name: 'abrir menu hambúrguer' }));

      expect(await screen.findByText('Tema Escuro')).toBeInTheDocument();
      expect(screen.getByText('Sair')).toBeInTheDocument();
    });

    it('toggles the theme when asked', async () => {
      const actions = userEvent.setup();

      renderLayout();
      await actions.click(screen.getByRole('button', { name: 'abrir menu hambúrguer' }));
      await actions.click(await screen.findByText('Tema Escuro'));

      expect(await screen.findByText('Tema Claro')).toBeInTheDocument();
    });

    it('signs the user out when asked', async () => {
      const actions = userEvent.setup();
      const auth = renderLayout();

      await actions.click(screen.getByRole('button', { name: 'abrir menu hambúrguer' }));
      await actions.click(await screen.findByText('Sair'));

      expect(auth.signOut).toHaveBeenCalledOnce();
    });
  });

  describe('when nobody is signed in', () => {
    it('hides the sign-out option', async () => {
      const actions = userEvent.setup();

      renderLayout({ auth: buildAuthValue() });
      await actions.click(screen.getByRole('button', { name: 'abrir menu hambúrguer' }));

      expect(await screen.findByText('Tema Escuro')).toBeInTheDocument();
      expect(screen.queryByText('Sair')).not.toBeInTheDocument();
    });
  });
});
