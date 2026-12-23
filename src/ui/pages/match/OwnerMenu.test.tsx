import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { OwnerMenu } from './OwnerMenu';
import { type MatchView } from './types';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));

describe('OwnerMenu', () => {
  const view: MatchView = {
    canManage: true,
    currentHand: null,
    hands: [],
    isOwner: true,
    match: buildMatch(),
    me: null,
    playerById: () => undefined,
    rows: [],
    user: null,
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens below the button, aligned to its right edge', () => {
    renderWithTheme(<OwnerMenu view={view} />);

    const button = screen.getByRole('button', { name: 'Ações do dono do jogo' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });

  describe('from the keyboard', () => {
    const show = (shown = view): void => {
      renderWithTheme(
        <KeyboardProvider>
          <OwnerMenu view={shown} />
        </KeyboardProvider>,
      );
    };

    it.each([
      ['c', 'Configurações do jogo'],
      ['s', 'Mudar o status do jogo'],
      ['e', 'Encerrar o jogo?'],
    ])('opens its window with %s', async (key, title) => {
      show();
      await userEvent.keyboard(key);

      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    });

    it('takes the letters shown in the menu while it is open', async () => {
      show();
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
      await userEvent.keyboard('s');

      expect(screen.getByRole('heading', { name: 'Mudar o status do jogo' })).toBeInTheDocument();
    });

    it('opens nothing once the match is closed', async () => {
      show({ ...view, match: buildMatch({ status: MatchStatus.CLOSED }) });
      await userEvent.keyboard('cse');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
