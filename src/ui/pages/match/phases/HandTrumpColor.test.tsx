import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setTrumpColor } from '~/data/matches';
import { type DeckColor, MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { type MatchView } from '../types';
import { PhasePanel } from './PhasePanel';

vi.mock('~/data/firebase', () => ({ auth: { onAuthStateChanged: vi.fn() }, db: {} }));
vi.mock('~/data/matches', async (original) => ({
  ...(await original<typeof import('~/data/matches')>()),
  setTrumpColor: vi.fn(() => Promise.resolve()),
}));

function show(
  status: MatchStatus,
  { canManage, trumpColor = null }: { canManage: boolean; trumpColor?: DeckColor | null },
): void {
  const hand = status === MatchStatus.AWAITING ? null : buildHand({ bids: [1, 1, 0], trumpColor });
  const match = buildMatch({ currentHandId: hand?.id ?? null, status });
  const view: MatchView = {
    canManage,
    currentHand: hand,
    hands: hand ? [hand] : [],
    isOwner: canManage,
    match,
    me: null,
    playerById: (playerId) => match.players.find((player) => player.id === playerId),
    rows: [],
    user: null,
  };

  renderWithTheme(<PhasePanel view={view} />);
}

const PHASES = [MatchStatus.BIDDING, MatchStatus.PLAYING, MatchStatus.SCORING];

describe('the trump color', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  describe.each(PHASES)('while the match is %s', (status) => {
    it('is set by the owner', async () => {
      show(status, { canManage: true });
      await userEvent.click(screen.getByRole('button', { name: 'Definir cor-trunfo' }));
      await userEvent.click(screen.getByRole('button', { name: 'Azul' }));

      expect(setTrumpColor).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(setTrumpColor).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'blue');
    });

    it('is only shown to everyone else', () => {
      show(status, { canManage: false, trumpColor: 'green' });

      expect(screen.getAllByText('Cor-trunfo: Verde').length).toBeGreaterThan(0);
      expect(screen.queryByRole('button', { name: /cor-trunfo/i })).not.toBeInTheDocument();
    });

    it('takes no room for everyone else before it is set', () => {
      show(status, { canManage: false });

      expect(screen.queryByText(/cor-trunfo/i)).not.toBeInTheDocument();
    });
  });

  it('is cleared by the owner', async () => {
    show(MatchStatus.PLAYING, { canManage: true, trumpColor: 'red' });
    await userEvent.click(screen.getByRole('button', { name: 'Mudar cor-trunfo: Vermelho' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tirar a cor' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(setTrumpColor).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', null);
  });

  it('stays chosen when its color is pressed again', async () => {
    show(MatchStatus.PLAYING, { canManage: true, trumpColor: 'red' });
    await userEvent.click(screen.getByRole('button', { name: 'Mudar cor-trunfo: Vermelho' }));
    await userEvent.click(screen.getByRole('button', { name: 'Vermelho' }));

    expect(screen.getByRole('button', { name: 'Vermelho' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('can be drawn, and the draw is read out', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.6);
    show(MatchStatus.BIDDING, { canManage: true });
    await userEvent.click(screen.getByRole('button', { name: 'Definir cor-trunfo' }));

    const dialog = within(screen.getByRole('dialog'));

    await userEvent.click(dialog.getByRole('button', { name: 'Sortear' }));

    expect(dialog.getByRole('button', { name: 'Amarelo' })).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getByText('Cor sorteada: Amarelo')).toBeInTheDocument();
    expect(setTrumpColor).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole('button', { name: 'Salvar' }));

    expect(setTrumpColor).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'yellow');
  });

  it('cannot be changed while it is being saved', async () => {
    vi.mocked(setTrumpColor).mockReturnValueOnce(new Promise(() => {}));
    show(MatchStatus.PLAYING, { canManage: true });
    await userEvent.click(screen.getByRole('button', { name: 'Definir cor-trunfo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Azul' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    for (const name of ['Vermelho', 'Azul', 'Sortear', 'Tirar a cor']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('is not asked for when dealing', async () => {
    show(MatchStatus.AWAITING, { canManage: true });
    await userEvent.click(screen.getByRole('button', { name: 'Dar as cartas' }));

    expect(screen.getByRole('dialog')).not.toHaveTextContent(/cor-trunfo/i);
  });
});
