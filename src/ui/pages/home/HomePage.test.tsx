import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type MyMatchesState } from '~/data/hooks';
import { type Match, MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { matchPass } from '../match/matchPass';
import { HomePage } from './HomePage';

const lists = vi.hoisted(() => ({
  own: { matches: undefined, error: null } as MyMatchesState,
  offers: { matches: undefined, error: null } as MyMatchesState,
  toFollow: { matches: undefined, error: null } as MyMatchesState,
}));

const auth = vi.hoisted(() => ({
  user: null as { id: string; name: string } | null,
}));

vi.mock('~/data/hooks', () => ({
  useAuth: () => auth,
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

const ANA = { id: 'u1', name: 'Ana Souza' };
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

function GoBack(): ReactNode {
  const navigate = useNavigate();

  return <button onClick={() => navigate(-1)}>Voltar</button>;
}

let opened = 0;

/**
 * Opens the page anew: what it keeps for whoever comes back to it belongs to
 * the `key` of its place in the history.
 */
function renderHome(): void {
  opened += 1;
  renderWithTheme(
    <MemoryRouter initialEntries={[{ pathname: '/', key: `home-${opened}` }]}>
      <Link to="/">Trunfo</Link>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/matches/m1" element="A mesa" />
        <Route path="/matches/:matchId" element={<GoBack />} />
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
    auth.user = ANA;
  });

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

    it('come below the own matches, linking to each', () => {
      lists.toFollow = { matches: toFollow(1), error: null };

      renderHome();

      const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);

      expect(headings).toEqual(['Seus jogos', 'Outros jogos em andamento']);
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

    it('say when they fail to load, without hiding the own matches', () => {
      lists.toFollow = { matches: undefined, error: new Error('denied') };

      renderHome();

      expect(
        screen.getByText('Não deu para carregar os outros jogos em andamento.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Sábado')).toBeInTheDocument();
    });
  });

  describe('with more matches than a section shows at once', () => {
    const matches = (count: number, name: string): Match[] =>
      Array.from({ length: count }, (_, index) =>
        buildMatch({ id: `${name}-${index + 1}`, name: `${name} ${index + 1}` }),
      );
    const section = (name: string) => within(screen.getByRole('region', { name }));
    const own = () => section('Seus jogos');
    const toFollow = () => section('Outros jogos em andamento');
    const more = { name: 'Carregar mais' };

    /**
     * Scrolls the page until the buttons to load more are `top` pixels from the
     * top of the screen; jsdom lays nothing out.
     */
    const scrollUntilButtonsAt = (top: number): void => {
      vi.spyOn(HTMLButtonElement.prototype, 'getBoundingClientRect').mockReturnValue({
        top,
      } as DOMRect);
      fireEvent.scroll(window);
    };

    beforeEach(() => {
      lists.own = { matches: matches(14, 'Meu'), error: null };
      lists.offers = { matches: [], error: null };
      lists.toFollow = { matches: matches(8, 'Mesa'), error: null };
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('shows six in each section', () => {
      renderHome();

      expect(own().getAllByRole('link')).toHaveLength(6);
      expect(toFollow().getAllByRole('link')).toHaveLength(6);
    });

    it('loads six more of the own matches, without touching the other section', async () => {
      renderHome();

      await userEvent.click(own().getByRole('button', more));

      expect(own().getAllByRole('link')).toHaveLength(12);
      expect(toFollow().getAllByRole('link')).toHaveLength(6);
    });

    it('loads more of the matches to follow, without touching the own ones', async () => {
      renderHome();

      await userEvent.click(toFollow().getByRole('button', more));

      expect(toFollow().getAllByRole('link')).toHaveLength(8);
      expect(own().getAllByRole('link')).toHaveLength(6);
    });

    it('takes the button away once everything shows', async () => {
      renderHome();

      await userEvent.click(own().getByRole('button', more));
      await userEvent.click(own().getByRole('button', more));

      expect(own().getAllByRole('link')).toHaveLength(14);
      expect(own().queryByRole('button', more)).not.toBeInTheDocument();
    });

    it('moves the focus to the first match the button loads', async () => {
      renderHome();

      await userEvent.click(own().getByRole('button', more));

      expect(own().getByRole('link', { name: /Meu 7\b/ })).toHaveFocus();
    });

    it('counts the offered matches among the six, before the others', () => {
      lists.offers = { matches: [OFFERED], error: null };

      renderHome();

      const names = own()
        .getAllByRole('heading', { level: 3 })
        .map((node) => node.textContent);

      expect(names).toEqual(['Domingo', 'Meu 1', 'Meu 2', 'Meu 3', 'Meu 4', 'Meu 5']);
    });

    it('shows no button for exactly six', () => {
      lists.own = { matches: matches(6, 'Meu'), error: null };

      renderHome();

      expect(own().queryByRole('button', more)).not.toBeInTheDocument();
    });

    describe('when the page is scrolled to the end', () => {
      it('loads more of the last section only', () => {
        renderHome();

        scrollUntilButtonsAt(window.innerHeight - 1);

        expect(toFollow().getAllByRole('link')).toHaveLength(8);
        expect(own().getAllByRole('link')).toHaveLength(6);
      });

      it('loads more of the own matches when there are none to follow', () => {
        lists.toFollow = { matches: [], error: null };
        renderHome();

        scrollUntilButtonsAt(window.innerHeight - 1);

        expect(own().getAllByRole('link')).toHaveLength(12);
      });
    });

    describe('when the page is scrolled short of the end', () => {
      it('loads nothing', () => {
        renderHome();

        scrollUntilButtonsAt(window.innerHeight + 1);

        expect(toFollow().getAllByRole('link')).toHaveLength(6);
      });
    });

    describe('when the person comes back from a match', () => {
      it('shows as many matches as before', async () => {
        renderHome();
        await userEvent.click(own().getByRole('button', more));
        await userEvent.click(own().getByRole('link', { name: /Meu 9\b/ }));
        await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));

        expect(own().getAllByRole('link')).toHaveLength(12);
        expect(toFollow().getAllByRole('link')).toHaveLength(6);
      });
    });

    describe('when the page is opened anew from itself', () => {
      it('starts again from six', async () => {
        renderHome();
        await userEvent.click(own().getByRole('button', more));
        await userEvent.click(toFollow().getByRole('button', more));
        await userEvent.click(screen.getByRole('link', { name: 'Trunfo' }));

        expect(own().getAllByRole('link')).toHaveLength(6);
        expect(toFollow().getAllByRole('link')).toHaveLength(6);
      });
    });

    describe('when someone else signs in on the same page', () => {
      it('starts from six for them, and keeps what the first person had', async () => {
        const signInAs = (user: typeof auth.user): void => {
          auth.user = user;
          // The switch is only what makes the page render again.
          fireEvent.click(closedSwitch());
        };

        renderHome();
        await userEvent.click(own().getByRole('button', more));

        signInAs({ id: 'u2', name: 'Bia Lima' });
        expect(own().getAllByRole('link')).toHaveLength(6);

        signInAs(ANA);
        expect(own().getAllByRole('link')).toHaveLength(12);
      });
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
