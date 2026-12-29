import { act, render, screen, waitForElementToBeRemoved } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QRCodeSVG } from 'qrcode.react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MatchStatus, type User } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { FeedbackProvider } from '../../../components/Feedback';
import { KeyboardProvider } from '../../../keyboard/KeyboardProvider';
import { forgetMatchPass, keepMatchPass, matchPass } from '../matchPass';
import { type MatchView } from '../types';
import { JoiningPanel } from './JoiningPanel';

const data = vi.hoisted(() => ({
  joinMatch: vi.fn(),
  PublicMatchCodeError: class extends Error {},
  WrongMatchCodeError: class extends Error {},
}));

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));
vi.mock('~/data/matches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...data,
}));
// The code as the database gives it: only to someone who may see it.
vi.mock('~/data/hooks', () => ({
  useMatchCode: (_matchId: string, { canSee }: { canSee: boolean }) => (canSee ? 'K7M2QX' : null),
}));

const BRUNO: User = { id: 'u2', name: 'Bruno', photoURL: null, accountPhotoURL: null };

type Person = 'former player' | 'owner' | 'player' | 'visitor';

function renderPanel(person: Person): void {
  const me =
    person === 'player' || person === 'former player'
      ? buildPlayer({ id: 'u2', kind: 'user', seat: 1, userId: 'u2', active: person === 'player' })
      : null;
  const isOwner = person === 'owner';
  const match = buildMatch({
    owner: isOwner ? 'u2' : 'owner-uid',
    players: me ? [me] : [],
    status: MatchStatus.PLAYERS_JOINING,
  });
  const view: MatchView = {
    canManage: isOwner,
    currentHand: null,
    hands: [],
    isOwner,
    match,
    me,
    playerById: () => undefined,
    rows: [],
    user: BRUNO,
  };

  renderWithTheme(
    <FeedbackProvider>
      <KeyboardProvider>
        <JoiningPanel view={view} />
      </KeyboardProvider>
    </FeedbackProvider>,
  );
}

const modulesOf = (qrCode: Element): null | string | undefined =>
  qrCode.querySelector('path:last-of-type')?.getAttribute('d');

const pressJoin = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Entrar no jogo' }));

const codeField = (): HTMLElement => screen.getByRole('textbox', { name: 'Código do jogo' });

beforeEach(() => {
  data.joinMatch.mockReset().mockResolvedValue(undefined);
  forgetMatchPass('match-1');
});

describe('JoiningPanel', () => {
  describe.each(['owner', 'player'] as const)('for the %s', (person) => {
    it('shows a QR code that carries the code and, below it, the code', () => {
      renderPanel(person);

      const qrCode = screen.getByRole('img', { name: 'QR Code com o link do jogo' });
      const { container } = render(
        <QRCodeSVG
          value={`${window.location.origin}/matches/match-1?pass=K7M2QX`}
          level="M"
          marginSize={4}
        />,
      );

      expect(modulesOf(container)).toEqual(expect.any(String));
      expect(modulesOf(qrCode)).toBe(modulesOf(container));
      expect(qrCode.compareDocumentPosition(screen.getByText('K7M2QX'))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
  });

  it('tells a player they are in the match between its status and the QR code', () => {
    renderPanel('player');

    const joined = screen.getByText('Você está no jogo!');
    const status = screen.getByRole('heading', { name: 'Recebendo jogadores' });
    const qrCode = screen.getByRole('img', { name: 'QR Code com o link do jogo' });

    expect(status.compareDocumentPosition(joined)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(joined.compareDocumentPosition(qrCode)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  describe.each(['visitor', 'former player'] as const)('for a %s', (person) => {
    it('shows neither the code nor the QR code', () => {
      renderPanel(person);

      expect(screen.queryByText('K7M2QX')).not.toBeInTheDocument();
      expect(screen.queryByRole('img', { name: /QR Code/ })).not.toBeInTheDocument();
    });
  });

  describe('joining', () => {
    const joinedWith = (): unknown => data.joinMatch.mock.lastCall?.[2];

    it('needs no typing from someone who scanned the QR code', async () => {
      keepMatchPass('match-1', 'K7M2QX');
      renderPanel('visitor');
      await pressJoin();

      expect(joinedWith()).toBe('K7M2QX');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('needs no typing from the owner', async () => {
      renderPanel('owner');
      await pressJoin();

      expect(joinedWith()).toBe('K7M2QX');
    });

    it('needs no code from a player who comes back', async () => {
      renderPanel('former player');
      await pressJoin();

      expect(data.joinMatch).toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('asks anyone else for the code, however they type it', async () => {
      renderPanel('visitor');
      await pressJoin();

      expect(data.joinMatch).not.toHaveBeenCalled();

      await userEvent.type(codeField(), 'k7m-2qx{Enter}');

      expect(joinedWith()).toBe('K7M2QX');
    });

    it('says when what was typed is not a code', async () => {
      renderPanel('visitor');
      await pressJoin();
      await userEvent.type(codeField(), 'K7M{Enter}');

      expect(screen.getByText(/^O código tem 6 letras e números/)).toBeInTheDocument();
      expect(data.joinMatch).not.toHaveBeenCalled();
    });

    it('says when the code is not the one of the match', async () => {
      data.joinMatch.mockRejectedValue(new data.WrongMatchCodeError());
      renderPanel('visitor');
      await pressJoin();
      await userEvent.type(codeField(), 'ABCDEF{Enter}');

      expect(await screen.findByText(/^Esse não é o código deste jogo/)).toBeInTheDocument();
    });

    it('sends someone with the public code of an older match to its owner', async () => {
      data.joinMatch.mockRejectedValue(new data.PublicMatchCodeError());
      keepMatchPass('match-1', 'K7M2QX');
      renderPanel('visitor');
      await pressJoin();

      expect(await screen.findByText(/Peça para o dono abrir o jogo/)).toBeInTheDocument();
    });

    it('stays closed when the code is refused after the user cancelled', async () => {
      let refuse: (error: Error) => void = () => undefined;

      data.joinMatch.mockReturnValue(
        new Promise((_, reject) => {
          refuse = reject;
        }),
      );
      renderPanel('visitor');
      await pressJoin();
      await userEvent.type(codeField(), 'ABCDEF{Enter}');
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
      await act(async () => refuse(new data.WrongMatchCodeError()));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('asks for the code when the one from the QR code is wrong', async () => {
      data.joinMatch.mockRejectedValue(new data.WrongMatchCodeError());
      keepMatchPass('match-1', 'ABCDEF');
      renderPanel('visitor');
      await pressJoin();

      expect(await screen.findByText(/^Esse não é o código deste jogo/)).toBeInTheDocument();
      expect(codeField()).toBeInTheDocument();
      expect(matchPass('match-1')).toBeNull();
    });
  });
});
