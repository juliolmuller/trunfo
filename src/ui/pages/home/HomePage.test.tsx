import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type MyMatchesState } from '~/data/hooks';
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

describe('HomePage', () => {
  beforeEach(() => {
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

  describe('when the offers stopped updating', () => {
    it('keeps the offer when the own copy carries none, as it may be older', () => {
      lists.own = { matches: [{ ...OFFERED, offer: null }], error: null };
      lists.offers = { matches: [OFFERED], error: new Error('offline') };

      renderHome();

      expect(screen.getByText('Posse oferecida a você')).toBeInTheDocument();
    });

    it('takes the own copy when it carries a later offer', () => {
      const later = {
        ...OFFERED,
        offer: { ...OFFERED.offer!, madeAt: new Date(1000) },
        name: 'Domingo à noite',
      };
      lists.own = { matches: [later], error: null };
      lists.offers = { matches: [OFFERED], error: new Error('offline') };

      renderHome();

      expect(screen.getByText('Domingo à noite')).toBeInTheDocument();
      expect(screen.getByText('Posse oferecida a você')).toBeInTheDocument();
    });

    it('keeps the retained offer when the own copy carries an earlier one', () => {
      const earlier = {
        ...OFFERED,
        offer: { ...OFFERED.offer!, madeAt: new Date(-1000) },
        name: 'Domingo antigo',
      };
      lists.own = { matches: [earlier], error: null };
      lists.offers = { matches: [OFFERED], error: new Error('offline') };

      renderHome();

      expect(screen.getByText('Domingo')).toBeInTheDocument();
      expect(screen.queryByText('Domingo antigo')).not.toBeInTheDocument();
    });
  });

  describe('when both lists stopped updating', () => {
    it('keeps the offer it last had', () => {
      lists.own = { matches: [{ ...OFFERED, offer: null }], error: new Error('offline') };
      lists.offers = { matches: [OFFERED], error: new Error('offline') };

      renderHome();

      expect(screen.getByText('Posse oferecida a você')).toBeInTheDocument();
    });
  });

  describe('when the offers stopped updating and the own list brings a new offer', () => {
    it('shows it as an offer', () => {
      lists.own = { matches: [OFFERED], error: null };
      lists.offers = { matches: [], error: new Error('offline') };

      renderHome();

      expect(screen.getByText('Posse oferecida a você')).toBeInTheDocument();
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
});
