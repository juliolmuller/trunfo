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

type OnMove = (
  playerId: string,
  to: number,
  seen: readonly MatchPlayer[],
  onHop?: (order: readonly MatchPlayer[]) => void,
) => Promise<boolean>;

function renderList(players: MatchPlayer[], onMove: OnMove): ReturnType<typeof renderWithTheme> {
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
  onMove: OnMove,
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

function shownNames(): string[] {
  return screen
    .getAllByRole('listitem')
    .map((item) => item.textContent?.match(/Ana|Bia|Caio|Dani/)?.[0] ?? '');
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
        { ...ana, seat: 1 },
        { ...caio, seat: 2 },
        { ...bia, seat: 3 },
        { ...buildPlayer({ id: 'dani', name: 'Dani', seat: 4 }) },
      ],
      onMove,
    );
    saving.resolve(true);

    await waitFor(() => expect(screen.getByText('Dani')).toBeInTheDocument());
    expect(shownNames()).toEqual(['Ana', 'Caio', 'Bia', 'Dani']);
  });

  it('keeps the chosen order on screen after a second move while the snapshot is pending', async () => {
    const onMove = vi.fn<OnMove>().mockResolvedValueOnce(true).mockResolvedValueOnce(true);

    renderList([ana, bia, caio], onMove);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() => expect(onMove).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mover Caio para cima' })).toBeEnabled(),
    );
    expect(shownNames()).toEqual(['Ana', 'Caio', 'Bia']);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() => expect(onMove).toHaveBeenCalledTimes(2));

    expect(onMove.mock.lastCall?.slice(0, 3)).toEqual([
      'caio',
      0,
      [
        { ...ana, seat: 1 },
        { ...caio, seat: 2 },
        { ...bia, seat: 3 },
      ],
    ]);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mover Ana para cima' })).toBeEnabled(),
    );
    expect(shownNames()).toEqual(['Caio', 'Ana', 'Bia']);
  });

  it('keeps a later move on screen when a snapshot of an earlier move arrives', async () => {
    const second = deferred<boolean>();
    const onMove = vi.fn<OnMove>().mockResolvedValueOnce(true).mockReturnValueOnce(second.promise);
    const page = renderList([ana, bia, caio], onMove);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() => expect(onMove).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mover Caio para cima' })).toBeEnabled(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() => expect(onMove).toHaveBeenCalledTimes(2));

    // The snapshot from the first move arrives while the second one is saving.
    rerenderList(
      page,
      [
        { ...ana, seat: 1 },
        { ...caio, seat: 2 },
        { ...bia, seat: 3 },
      ],
      onMove,
    );
    expect(shownNames()).toEqual(['Caio', 'Ana', 'Bia']);

    second.resolve(true);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mover Ana para cima' })).toBeEnabled(),
    );
    expect(shownNames()).toEqual(['Caio', 'Ana', 'Bia']);

    rerenderList(
      page,
      [
        { ...caio, seat: 1 },
        { ...ana, seat: 2 },
        { ...bia, seat: 3 },
      ],
      onMove,
    );
    expect(shownNames()).toEqual(['Caio', 'Ana', 'Bia']);
  });

  it('keeps the chosen order when an intermediate hop snapshot arrives after the save', async () => {
    const hop = [
      { ...bia, seat: 1 },
      { ...ana, seat: 2 },
      { ...caio, seat: 3 },
    ];
    const onMove: OnMove = (_playerId, _to, _seen, onHop) => {
      onHop?.(hop);

      return Promise.resolve(true);
    };
    const page = renderList([ana, bia, caio], onMove);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Caio para cima' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mover Caio para cima' })).toBeEnabled(),
    );
    expect(shownNames()).toEqual(['Ana', 'Caio', 'Bia']);

    // The save finished while the listener still holds the intermediate hop.
    rerenderList(page, hop, onMove);
    expect(shownNames()).toEqual(['Ana', 'Caio', 'Bia']);

    rerenderList(
      page,
      [
        { ...ana, seat: 1 },
        { ...caio, seat: 2 },
        { ...bia, seat: 3 },
        { ...buildPlayer({ id: 'dani', name: 'Dani', seat: 4 }) },
      ],
      onMove,
    );
    expect(shownNames()).toEqual(['Ana', 'Caio', 'Bia', 'Dani']);
  });
});
