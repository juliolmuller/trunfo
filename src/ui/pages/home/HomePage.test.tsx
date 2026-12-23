import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type MyMatchesState } from '~/data/hooks';
import { MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { HomePage } from './HomePage';

const lists = vi.hoisted(() => ({
  own: { matches: undefined, error: null } as MyMatchesState,
  offers: { matches: undefined, error: null } as MyMatchesState,
}));

vi.mock('~/data/hooks', () => ({
  useAuth: () => ({ user: { id: 'u1', name: 'Ana Souza' } }),
  useMyMatches: () => lists.own,
  useOfferedMatches: () => lists.offers,
}));

vi.mock('~/data/matches', () => ({
  acceptOwnershipOffer: vi.fn(),
  declineOwnershipOffer: vi.fn(),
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
      <HomePage />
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
});
