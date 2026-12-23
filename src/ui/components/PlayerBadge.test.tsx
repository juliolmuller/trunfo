import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { PlayerBadge } from './PlayerBadge';

const PHOTO = 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc';

describe('PlayerBadge', () => {
  it('shows the name without the seat number', () => {
    const { container } = renderWithTheme(
      <PlayerBadge player={buildPlayer({ name: 'Vó Lurdes', seat: 7 })} />,
    );

    expect(screen.getByText('Vó Lurdes')).toBeInTheDocument();
    expect(container).not.toHaveTextContent('7');
  });

  describe('without a photo', () => {
    it('shows the initials, hidden from screen readers', () => {
      renderWithTheme(<PlayerBadge player={buildPlayer({ name: 'Vó Lurdes' })} />);

      expect(screen.getByText('VL')).toHaveAttribute('aria-hidden', 'true');
    });
  });

  describe('with a photo', () => {
    const player = buildPlayer({ kind: 'user', name: 'Ana Souza', photoURL: PHOTO });

    it('shows the photo instead of the initials', () => {
      const { container } = renderWithTheme(<PlayerBadge player={player} />);

      expect(container.querySelector('img')).toHaveAttribute('src', PHOTO);
      expect(screen.queryByText('AS')).not.toBeInTheDocument();
    });

    describe('for a guest', () => {
      it('shows the initials instead of the photo', () => {
        const { container } = renderWithTheme(
          <PlayerBadge
            player={buildPlayer({ kind: 'guest', name: 'Vó Lurdes', photoURL: PHOTO })}
          />,
        );

        expect(container.querySelector('img')).not.toBeInTheDocument();
        expect(screen.getByText('VL')).toBeInTheDocument();
      });
    });
  });
});
