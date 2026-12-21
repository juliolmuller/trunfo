import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { type MatchPlayer } from '~/domain/types';
import { buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

import { type PlayerReorder, SortablePlayers } from './SortablePlayers';

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

function renderList(
  players: MatchPlayer[],
  onMove: (playerId: string, to: number, seen: readonly MatchPlayer[]) => Promise<boolean>,
): ReturnType<typeof renderWithTheme> {
  const actions = (player: MatchPlayer, reorder: PlayerReorder) => (
    <>
      <button disabled={!reorder.canMoveUp} onClick={() => reorder.moveUp()} type="button">
        {`Mover ${player.name} para cima`}
      </button>
      <button disabled={!reorder.canMoveDown} onClick={() => reorder.moveDown()} type="button">
        {`Mover ${player.name} para baixo`}
      </button>
    </>
  );

  return renderWithTheme(
    <SortablePlayers
      canReorder
      onMove={onMove}
      players={players}
      renderActions={actions}
      renderCaption={() => ''}
    />,
  );
}

function rerenderList(
  page: ReturnType<typeof renderWithTheme>,
  players: MatchPlayer[],
  onMove: (playerId: string, to: number, seen: readonly MatchPlayer[]) => Promise<boolean>,
): void {
  page.rerender(
    <ThemeProvider theme={theme}>
      <SortablePlayers
        canReorder
        onMove={onMove}
        players={players}
        renderActions={(player, reorder) => (
          <>
            <button disabled={!reorder.canMoveUp} onClick={() => reorder.moveUp()} type="button">
              {`Mover ${player.name} para cima`}
            </button>
            <button
              disabled={!reorder.canMoveDown}
              onClick={() => reorder.moveDown()}
              type="button"
            >
              {`Mover ${player.name} para baixo`}
            </button>
          </>
        )}
        renderCaption={() => ''}
      />
    </ThemeProvider>,
  );
}

describe('SortablePlayers', () => {
  const ana = buildPlayer({ id: 'ana', name: 'Ana', seat: 1 });
  const bia = buildPlayer({ id: 'bia', name: 'Bia', seat: 2 });
  const caio = buildPlayer({ id: 'caio', name: 'Caio', seat: 3 });

  it('shows a roster change received while a move was saving once the save finishes', async () => {
    const saving = deferred<boolean>();
    const onMove = vi.fn(() => saving.promise);
    const page = renderList([ana, bia, caio], onMove);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    // The saved order plus a player who joined meanwhile arrives before the save resolves.
    rerenderList(
      page,
      [
        { ...ana, seat: 2 },
        { ...bia, seat: 3 },
        { ...caio, seat: 1 },
        { ...buildPlayer({ id: 'dani', name: 'Dani', seat: 4 }) },
      ],
      onMove,
    );
    saving.resolve(true);

    await waitFor(() => expect(screen.getByText('Dani')).toBeInTheDocument());
  });

  it('sends the order shown on screen to the next move while the database snapshot is pending', async () => {
    const onMove = vi
      .fn<(playerId: string, to: number, seen: readonly MatchPlayer[]) => Promise<boolean>>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true);

    renderList([ana, bia, caio], onMove);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() => expect(onMove).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() => expect(onMove).toHaveBeenCalledTimes(2));

    expect(onMove).toHaveBeenLastCalledWith('caio', 0, [
      { ...ana, seat: 1 },
      { ...caio, seat: 2 },
      { ...bia, seat: 3 },
    ]);
  });
});
