import { render, screen } from '@testing-library/react';
import { QRCodeSVG } from 'qrcode.react';
import { describe, expect, it, vi } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { FeedbackProvider } from '../../../components/Feedback';
import { KeyboardProvider } from '../../../keyboard/KeyboardProvider';
import { type MatchView } from '../types';
import { JoiningPanel } from './JoiningPanel';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));
vi.mock('~/data/hooks', () => ({ useEnsureMatchCode: () => undefined }));

function renderPanel({ isOwner }: { isOwner: boolean }): void {
  const match = buildMatch({ code: 'K7M2QX', status: MatchStatus.PLAYERS_JOINING });
  const view: MatchView = {
    canManage: isOwner,
    currentHand: null,
    hands: [],
    isOwner,
    match,
    me: null,
    playerById: () => undefined,
    rows: [],
    user: null,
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

describe('JoiningPanel', () => {
  describe('when the person owns the match', () => {
    it('shows a QR code with the link of the match below its code', () => {
      renderPanel({ isOwner: true });

      const qrCode = screen.getByRole('img', { name: 'QR Code com o link do jogo' });
      const { container } = render(
        <QRCodeSVG value={`${window.location.origin}/matches/match-1`} level="M" marginSize={4} />,
      );

      expect(modulesOf(container)).toEqual(expect.any(String));
      expect(modulesOf(qrCode)).toBe(modulesOf(container));
      expect(screen.getByText('K7M2QX').compareDocumentPosition(qrCode)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
  });

  describe('when the person does not own the match', () => {
    it('shows the code of the match without the QR code', () => {
      renderPanel({ isOwner: false });

      expect(screen.getByText('K7M2QX')).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: /QR Code/ })).not.toBeInTheDocument();
    });
  });
});
