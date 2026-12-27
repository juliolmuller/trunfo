import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type MyMatchesState } from '~/data/hooks';
import { MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { matchPass } from '../match/matchPass';
import { HomePage } from './HomePage';

const lists = vi.hoisted(() => ({
  own: { matches: undefined, error: null } as MyMatchesState,
  offers: { matches: undefined, error: null } as MyMatchesState,
  toFollow: { matches: undefined, error: null } as MyMatchesState,
}));

vi.mock('~/data/hooks', () => ({
  useAuth: () => ({ user: { id: 'u1', name: 'Ana Souza' } }),
  useMatchesToFollow: () => lists.toFollow,
  useMyMatches: () => lists.own,
  useOfferedMatches: () => lists.offers,
}));

const findMatchByCode = vi.hoisted(() => vi.fn());

vi.mock('~/data/matches', () => ({
  acceptOwnershipOffer: vi.fn(),
  declineOwnershipOffer: vi.fn(),
  findMatchByCode,
  OfferGoneError: class extends Error {},
}));

vi.mock('../../layout/AccountMenu', () => ({ useSignIn: () => vi.fn() }));

const OWN = buildMatch({ id: 'own', name: 'Sábado', memberIds: ['u1'] });
const CLOSED = buildMatch({
  id: 'closed',
  name: 'Natal passado',
  memberIds: ['u1'],
  status: MatchStatus.CLOSED,
});
const OFFERED = buildMatch({
  id: 'offered',
  name: 'Domingo',
  offer: { id: 'o1', madeAt: new Date(0), name: 'Ana Souza', userId: 'u1' },
});

function renderHome(): void {
  renderWithTheme(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/matches/m1" element="A mesa" />
        <Route path="/matches/new" element="Novo jogo aberto" />
      </Routes>
    </MemoryRouter>,
  );
}

function closedSwitch(): HTMLElement {
  return screen.getByRole('switch', { name: 'Exibir jogos encerrados' });
}

describe('HomePage', () => {
  beforeEach(() => {
    localStorage.clear();
    lists.own = { matches: undefined, error: null };
    lists.offers = { matches: undefined, error: null };
    lists.toFollow = { matches: undefined, error: null };
  });

  describe('when only the own matches have loaded', () => {
    beforeEach(() => {
      lists.own = { matches: [OWN], error: null };
    });

    it('shows them while the offers are still loading', () => {
      renderHome();

      expect(screen.getByText('Sábado')).toBeInTheDocument();
    });

    it('does not say there are no matches yet', () => {
      lists.own = { matches: [], error: null };

      renderHome();

      expect(screen.queryByText('Nenhum jogo por aqui ainda')).not.toBeInTheDocument();
    });
  });

  describe('when only the offers have loaded', () => {
    it('shows them while the own matches are still loading', () => {
      lists.offers = { matches: [OFFERED], error: null };

      renderHome();

      expect(screen.getByText('Domingo')).toBeInTheDocument();
      expect(screen.getByText('Posse oferecida a você')).toBeInTheDocument();
    });
  });

  describe('when the own matches fail while the offers are still loading', () => {
    it('shows the error right away', () => {
      lists.own = { matches: undefined, error: new Error('denied') };

      renderHome();

      expect(screen.getByText('Não deu para carregar seus jogos.')).toBeInTheDocument();
    });
  });

  describe('when a list fails after it has loaded', () => {
    it('keeps showing the offers it had', () => {
      lists.own = { matches: [OWN], error: null };
      lists.offers = { matches: [OFFERED], error: new Error('offline') };

      renderHome();

      expect(screen.getByText('Domingo')).toBeInTheDocument();
    });

    it('keeps showing the own matches it had', () => {
      lists.own = { matches: [OWN], error: new Error('offline') };
      lists.offers = { matches: [], error: null };

      renderHome();

      expect(screen.getByText('Sábado')).toBeInTheDocument();
      expect(screen.getByText('Não deu para carregar seus jogos.')).toBeInTheDocument();
    });
  });

  describe('when both lists have loaded empty', () => {
    it('says there are no matches yet', () => {
      lists.own = { matches: [], error: null };
      lists.offers = { matches: [], error: null };

      renderHome();

      expect(screen.getByText('Nenhum jogo por aqui ainda')).toBeInTheDocument();
    });
  });

  describe('when the own matches fail and there are no offers', () => {
    it('shows only the error', () => {
      lists.own = { matches: undefined, error: new Error('denied') };
      lists.offers = { matches: [], error: null };

      renderHome();

      expect(screen.getByText('Não deu para carregar seus jogos.')).toBeInTheDocument();
      expect(screen.queryByText('Nenhum jogo por aqui ainda')).not.toBeInTheDocument();
    });
  });

  describe('with a closed match in the list', () => {
    beforeEach(() => {
      lists.own = { matches: [OWN, CLOSED], error: null };
      lists.offers = { matches: [], error: null };
    });

    it('leaves it out by default', () => {
      renderHome();

      expect(closedSwitch()).not.toBeChecked();
      expect(screen.getByText('Sábado')).toBeInTheDocument();
      expect(screen.queryByText('Natal passado')).not.toBeInTheDocument();
    });

    it('shows it once the switch is on', async () => {
      renderHome();

      await userEvent.click(closedSwitch());

      expect(screen.getByText('Natal passado')).toBeInTheDocument();
      expect(screen.getByText('Sábado')).toBeInTheDocument();
    });

    it('hides it again once the switch is off', async () => {
      renderHome();

      await userEvent.click(closedSwitch());
      await userEvent.click(closedSwitch());

      expect(screen.queryByText('Natal passado')).not.toBeInTheDocument();
    });
  });

  describe('when every match is closed', () => {
    beforeEach(() => {
      lists.own = { matches: [CLOSED], error: null };
      lists.offers = { matches: [], error: null };
    });

    it('says none is open, instead of that there are none', () => {
      renderHome();

      expect(screen.getByText('Nenhum jogo aberto agora')).toBeInTheDocument();
      expect(screen.queryByText('Nenhum jogo por aqui ainda')).not.toBeInTheDocument();
    });

    it('shows them once the switch is on', async () => {
      renderHome();

      await userEvent.click(closedSwitch());

      expect(screen.getByText('Natal passado')).toBeInTheDocument();
      expect(screen.queryByText('Nenhum jogo aberto agora')).not.toBeInTheDocument();
    });
  });

  describe('when a closed match is offered to the user', () => {
    it('shows it even with the switch off, since it awaits an answer', () => {
      lists.own = { matches: [], error: null };
      lists.offers = { matches: [{ ...OFFERED, status: MatchStatus.CLOSED }], error: null };

      renderHome();

      expect(closedSwitch()).not.toBeChecked();
      expect(screen.getByText('Domingo')).toBeInTheDocument();
    });
  });

  describe('the matches in progress to follow', () => {
    const section = (): HTMLElement | null =>
      screen.queryByRole('region', { name: 'Outros jogos em andamento' });
    const toFollow = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        buildMatch({ id: `other-${index}`, name: `Mesa ${index + 1}` }),
      );

    beforeEach(() => {
      lists.own = { matches: [OWN], error: null };
      lists.offers = { matches: [], error: null };
    });

    it('come above the own matches, linking to each', () => {
      lists.toFollow = { matches: toFollow(1), error: null };

      renderHome();

      const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);

      expect(headings).toEqual(['Outros jogos em andamento', 'Seus jogos']);
      expect(within(section()!).getByRole('link', { name: /Mesa 1/ })).toHaveAttribute(
        'href',
        '/matches/other-0',
      );
    });

    it('take no room when there are none', () => {
      lists.toFollow = { matches: [], error: null };

      renderHome();

      expect(section()).not.toBeInTheDocument();
    });

    it('show six at first, and all of them on request', async () => {
      lists.toFollow = { matches: toFollow(8), error: null };

      renderHome();
      expect(within(section()!).getAllByRole('link')).toHaveLength(6);

      await userEvent.click(screen.getByRole('button', { name: 'Ver todos (8)' }));

      expect(within(section()!).getAllByRole('link')).toHaveLength(8);
      expect(screen.queryByRole('button', { name: /Ver todos/ })).not.toBeInTheDocument();
    });

    it('say when they fail to load, without hiding the own matches', () => {
      lists.toFollow = { matches: undefined, error: new Error('denied') };

      renderHome();

      expect(
        screen.getByText('Não deu para carregar os outros jogos em andamento.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Sábado')).toBeInTheDocument();
    });
  });

  describe('opening a match by its code', () => {
    const enter = async (code: string): Promise<void> => {
      renderHome();
      await userEvent.type(
        screen.getByRole('textbox', { name: 'Entrar com o código do jogo' }),
        `${code}{Enter}`,
      );
    };

    beforeEach(() => {
      findMatchByCode.mockReset();
    });

    it('goes to the match, however the code was typed', async () => {
      findMatchByCode.mockResolvedValue({ status: 'found', matchId: 'm1' });

      await enter('k7m-2qx');

      expect(await screen.findByText('A mesa')).toBeInTheDocument();
      expect(findMatchByCode).toHaveBeenCalledWith('K7M2QX');
    });

    it('keeps the code, so joining the match does not ask for it again', async () => {
      findMatchByCode.mockResolvedValue({ status: 'found', matchId: 'm1' });

      await enter('K7M2QX');
      await screen.findByText('A mesa');

      expect(matchPass('m1')).toBe('K7M2QX');
    });

    it('does not open the match for someone who left the page meanwhile', async () => {
      let found = (_: object): void => undefined;

      findMatchByCode.mockReturnValue(
        new Promise((resolve) => {
          found = resolve;
        }),
      );
      await enter('K7M2QX');
      await userEvent.click(screen.getAllByRole('link', { name: 'Novo jogo' })[0]!);
      await act(async () => found({ status: 'found', matchId: 'm1' }));

      expect(screen.getByText('Novo jogo aberto')).toBeInTheDocument();
      expect(screen.queryByText('A mesa')).not.toBeInTheDocument();
    });

    it('stays on the page when the match is not accepting players', async () => {
      findMatchByCode.mockResolvedValue({ status: 'notJoining' });

      await enter('K7M2QX');

      expect(
        await screen.findByText('Esse jogo não está recebendo jogadores agora.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('A mesa')).not.toBeInTheDocument();
    });

    it('says when no match has the code', async () => {
      findMatchByCode.mockResolvedValue({ status: 'notFound' });

      await enter('K7M2QX');

      expect(await screen.findByText(/^Nenhum jogo tem esse código/)).toBeInTheDocument();
    });

    it('does not look up something that is not a code', async () => {
      await enter('K7M');

      expect(screen.getByText(/^O código tem 6 letras e números/)).toBeInTheDocument();
      expect(findMatchByCode).not.toHaveBeenCalled();
    });
  });

  it('starts a match with N', async () => {
    renderHome();
    await userEvent.keyboard('n');

    expect(screen.getByText('Novo jogo aberto')).toBeInTheDocument();
  });
});
