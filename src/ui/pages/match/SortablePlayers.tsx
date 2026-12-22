import {
  type Announcements,
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  type DropAnimation,
  KeyboardSensor,
  PointerSensor,
  type ScreenReaderInstructions,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import DragIndicator from '@mui/icons-material/DragIndicator';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import IconButton, { type IconButtonProps } from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import { alpha, keyframes, type Theme } from '@mui/material/styles';
import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { movePlayer } from '~/domain/players';
import { type MatchPlayer } from '~/domain/types';

import { PlayerBadge } from '../../components/PlayerBadge';
import { t } from '../../i18n/t';

/**
 * Easing shared by every reorder motion: a quick start and a soft landing.
 */
const EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';

/**
 * How long a dropped row takes to settle into its new place.
 */
const DROP_MS = 280;

/**
 * How long the row of a player who just landed stays lit, after settling.
 */
const LANDING_MS = 900;

/**
 * Class the lifted row gets while it settles, so it can straighten up.
 */
const DROPPING_CLASS = 'player-row-dropping';

/**
 * Class the row in the list gets while the lifted copy settles onto it, so its
 * contents stay hidden until the copy lands.
 */
const SETTLING_CLASS = 'player-row-settling';

/**
 * The lifted row: a little bigger and tilted, like a card picked up. Wide rows
 * tilt less (`--tilt`), so their far end doesn't swing far from the pointer.
 */
const LIFTED = 'scale(1.02) rotate(var(--tilt))';

const lift = keyframes`
  from { transform: none; }
  to { transform: ${LIFTED}; }
`;

function landing(theme: Theme): string {
  return keyframes`
    from { background-color: ${alpha(theme.palette.primary.main, 0.2)}; }
    to { background-color: transparent; }
  `;
}

const screenReaderInstructions: ScreenReaderInstructions = {
  draggable: t('players.drag.instructions'),
};

/**
 * Whether the device asks for less motion. The theme already shortens CSS
 * transitions then; the drop animation runs in script, so it is turned off
 * here.
 */
function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A short buzz, on phones that have it, as the row is picked up.
 */
function buzz(): void {
  if ('vibrate' in navigator) {
    navigator.vibrate(10);
  }
}

/**
 * An order the owner just chose, the table it was chosen from, and whether it
 * was saved yet. A chain of moves can start before the database shows the
 * previous one, so it also keeps the table the chain started from and the
 * orders shown before this one.
 */
interface SavingOrder {
  base: readonly MatchPlayer[];
  earlier: ReadonlyArray<readonly MatchPlayer[]>;
  order: MatchPlayer[];
  saved: boolean;
  seen: readonly MatchPlayer[];
}

/**
 * Whether two tables have the same players in the same seats.
 */
function sameOrder(first: readonly MatchPlayer[], second: readonly MatchPlayer[]): boolean {
  return (
    first.length === second.length
    && first.every((player, index) => {
      const other = second[index];

      return other?.id === player.id && other.seat === player.seat;
    })
  );
}

/**
 * Whether a database table shows the seats of `order` for every player both
 * have. Extra players from a roster change are fine; a snapshot from before the
 * move still has the old seats.
 */
function reflectsOrder(players: readonly MatchPlayer[], order: readonly MatchPlayer[]): boolean {
  const seats = new Map(order.map((player) => [player.id, player.seat]));

  return players.every((player) => {
    const seat = seats.get(player.id);

    return seat === undefined || seat === player.seat;
  });
}

/**
 * Whether a snapshot is the table the chain started from, or an order shown
 * earlier in the same chain, so it is older than the current order.
 */
function isEarlierSnapshot(players: readonly MatchPlayer[], saving: SavingOrder): boolean {
  return (
    sameOrder(players, saving.base) || saving.earlier.some((order) => sameOrder(players, order))
  );
}

type RowVariant = 'idle' | 'lifted' | 'slot';

interface PlayerRowProps {
  actions?: ReactNode;
  handle?: { ref?: Ref<HTMLButtonElement> } & Omit<IconButtonProps, 'ref'>;
  isMe: boolean;
  /**
   * Lights the row up for a moment, to show where the player landed.
   */
  landed?: boolean;
  player: MatchPlayer;
  ref?: Ref<HTMLLIElement>;
  renderCaption: (player: MatchPlayer) => string;
  style?: CSSProperties;
  variant?: RowVariant;
}

/**
 * One player at the table, with the grip to drag them to another seat. The same
 * row is shown in the list (`idle`), as the empty slot the dragged player will
 * land in (`slot`), and as the row held by the pointer (`lifted`).
 */
function PlayerRow({
  actions,
  handle,
  isMe,
  landed = false,
  player,
  renderCaption,
  variant = 'idle',
  ...props
}: PlayerRowProps): ReactNode {
  const lifted = variant === 'lifted';

  return (
    <ListItem
      component={lifted ? 'div' : 'li'}
      disableGutters
      divider={!lifted}
      secondaryAction={actions}
      sx={(theme) => ({
        pr: actions ? 7 : 0,
        py: 1,
        // Above the slot, so the rows gliding past are never painted under it.
        position: 'relative',
        bgcolor: 'background.paper',
        ...(landed && {
          borderRadius: 3,
          animation: `${landing(theme)} ${LANDING_MS}ms ease-out ${DROP_MS}ms`,
        }),
        ...(variant === 'slot' && {
          'borderRadius': 3,
          'borderColor': 'transparent',
          'bgcolor': alpha(theme.palette.primary.main, 0.06),
          'outline': `2px dashed ${alpha(theme.palette.primary.main, 0.45)}`,
          'outlineOffset': -2,
          '& > *': { visibility: 'hidden' },
        }),
        // While the lifted row settles onto it, the row in the list stays empty.
        [`&.${SETTLING_CLASS} > *`]: { visibility: 'hidden' },
        ...(lifted && {
          '--tilt': '-1.5deg',
          [theme.breakpoints.up('md')]: { '--tilt': '-0.5deg' },
          'borderRadius': 3,
          'cursor': 'grabbing',
          'transform': LIFTED,
          'boxShadow': theme.shadows[12],
          'outline': `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
          'animation': `${lift} 180ms ${EASING}`,
          'transition': `transform ${DROP_MS}ms ${EASING}, box-shadow ${DROP_MS}ms ${EASING}`,
          // While dropping, the row straightens up and lands back on the table.
          [`.${DROPPING_CLASS} &`]: { transform: 'none', boxShadow: theme.shadows[1] },
          // Less motion: no lift, tilt or swing.
          '@media (prefers-reduced-motion: reduce)': {
            '--tilt': '0deg',
            'transform': 'none',
            'animation': 'none',
          },
        }),
      })}
      {...props}
    >
      {handle && (
        <IconButton
          size="small"
          aria-label={t('players.drag', { name: player.name })}
          disableRipple={lifted}
          sx={{
            'mr': 0.5,
            'width': 48,
            'height': 48,
            'flexShrink': 0,
            'color': 'text.secondary',
            'cursor': lifted ? 'grabbing' : 'grab',
            // Dragging the grip on a touch screen moves the player, not the page.
            'touchAction': 'none',
            '&.Mui-disabled': { opacity: 0.4 },
          }}
          {...handle}
        >
          <DragIndicator fontSize="small" />
        </IconButton>
      )}
      <PlayerBadge player={player} isMe={isMe} caption={renderCaption(player)} />
    </ListItem>
  );
}

function SortableRow({
  disabled,
  ...props
}: {
  disabled: boolean;
} & Omit<PlayerRowProps, 'handle' | 'ref' | 'style' | 'variant'>): ReactNode {
  const {
    attributes,
    isDragging,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
  } = useSortable({
    id: props.player.id,
    disabled,
    attributes: { roleDescription: t('players.drag.roleDescription') },
    transition: { duration: 300, easing: EASING },
  });

  return (
    <PlayerRow
      ref={setNodeRef}
      handle={{ ref: setActivatorNodeRef, disabled, ...attributes, ...listeners }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      variant={isDragging ? 'slot' : 'idle'}
      {...props}
    />
  );
}

/**
 * Methods a player's menu gets to move them without dragging, for a single
 * pointer (WCAG 2.2 SC 2.5.7).
 */
export interface PlayerReorder {
  canMoveDown: boolean;
  canMoveUp: boolean;
  moveDown: () => Promise<boolean>;
  moveUp: () => Promise<boolean>;
}

export interface SortablePlayersProps {
  /**
   * The owner can drag players to other seats.
   */
  canReorder: boolean;
  meId?: string;
  /**
   * Saves a player's move to the position `to` (from 0), against the table
   * `seen` (the order shown when it was chosen). Resolves to whether it was
   * saved.
   */
  onMove: (
    playerId: string,
    to: number,
    seen: readonly MatchPlayer[],
    onHop?: (order: readonly MatchPlayer[]) => void,
  ) => Promise<boolean>;
  /**
   * Players at the table, in seat order.
   */
  players: readonly MatchPlayer[];
  renderActions?: (player: MatchPlayer, reorder: PlayerReorder) => ReactNode;
  renderCaption: (player: MatchPlayer) => string;
}

/**
 * The players at the table, which the owner reorders by dragging them by their
 * grip, with a mouse, a finger or the keyboard. While a player is dragged,
 * every seat card shows the seat it would get, and the new order shows right
 * away while it is saved.
 */
export function SortablePlayers({
  canReorder,
  meId,
  players,
  renderActions,
  renderCaption,
  onMove,
}: SortablePlayersProps): ReactNode {
  const [activeId, setActiveId] = useState<null | UniqueIdentifier>(null);
  const [overId, setOverId] = useState<null | UniqueIdentifier>(null);
  const [landedId, setLandedId] = useState<null | UniqueIdentifier>(null);
  // The order just chosen, shown until the match from the database shows it
  // too. Only a UI concern: the database stays the source of truth.
  const [saving, setSaving] = useState<null | SavingOrder>(null);
  const [pending, setPending] = useState(false);
  // The table of the last render, to tell when a new order arrives.
  const [lastPlayers, setLastPlayers] = useState(players);
  // The latest table from the database, read when a save finishes.
  const playersRef = useRef(players);
  playersRef.current = players;
  // Orders the database may show on the way through a long move saved in hops.
  const hopOrdersRef = useRef<Array<readonly MatchPlayer[]>>([]);
  // The seat last announced, so a screen reader hears each new seat once.
  const announcedOverRef = useRef<null | UniqueIdentifier>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const isEarlier = (table: readonly MatchPlayer[], current: SavingOrder): boolean =>
    isEarlierSnapshot(table, current)
    || hopOrdersRef.current.some((order) => sameOrder(table, order));

  // A snapshot that shows the chosen seats replaces the optimistic order,
  // even with a roster change. Older snapshots don't; once the save finished,
  // any other snapshot from the database is newer and replaces it too.
  if (!sameOrder(players, lastPlayers)) {
    setLastPlayers(players);

    if (
      saving
      && (reflectsOrder(players, saving.order) || (saving.saved && !isEarlier(players, saving)))
    ) {
      setSaving(null);
    }
  }

  const shown = saving && !reflectsOrder(players, saving.order) ? saving.order : players;
  const ids = useMemo(() => shown.map((player) => player.id), [shown]);
  // While dragging, the seats the players would get if dropped right now.
  const preview = useMemo(() => {
    if (activeId === null || overId === null) {
      return shown;
    }

    return movePlayer(shown, String(activeId), ids.indexOf(String(overId)));
  }, [activeId, ids, overId, shown]);
  const seatOf = (id: UniqueIdentifier): number =>
    preview.find((player) => player.id === id)?.seat ?? 0;
  const withPreviewSeat = (player: MatchPlayer): MatchPlayer => ({
    ...player,
    seat: seatOf(player.id),
  });
  const active = shown.find((player) => player.id === activeId);

  useEffect(() => {
    if (landedId === null) {
      return;
    }

    const timeout = setTimeout(() => setLandedId(null), DROP_MS + LANDING_MS);

    return (): void => clearTimeout(timeout);
  }, [landedId]);

  const nameOf = (id: UniqueIdentifier): string =>
    shown.find((player) => player.id === id)?.name ?? '';
  const seatAt = (id: UniqueIdentifier): number => shown[ids.indexOf(String(id))]?.seat ?? 0;

  const announcements: Announcements = {
    onDragStart: ({ active: picked }) => {
      announcedOverRef.current = picked.id;

      return t('players.drag.picked', { name: nameOf(picked.id), seat: seatAt(picked.id) });
    },
    onDragOver: ({ active: picked, over }) => {
      if (!over || over.id === announcedOverRef.current) {
        return undefined;
      }

      announcedOverRef.current = over.id;

      return t('players.drag.over', { name: nameOf(picked.id), seat: seatAt(over.id) });
    },
    onDragEnd: ({ active: picked, over }) =>
      over
        ? t('players.drag.dropped', { name: nameOf(picked.id), seat: seatAt(over.id) })
        : undefined,
    onDragCancel: ({ active: picked }) =>
      t('players.drag.canceled', { name: nameOf(picked.id), seat: seatAt(picked.id) }),
  };

  const reset = (): void => {
    setActiveId(null);
    setOverId(null);
  };

  const handleDragStart = ({ active: picked }: DragStartEvent): void => {
    setActiveId(picked.id);
    setOverId(picked.id);
    setLandedId(null);
    buzz();
  };

  const handleDragOver = ({ over }: DragOverEvent): void => {
    setOverId(over?.id ?? null);
  };

  const commitMove = async (playerId: string, to: number): Promise<boolean> => {
    const seen = shown;
    const order = movePlayer(seen, playerId, to);

    hopOrdersRef.current = [];
    setSaving((previous) => ({
      base: previous ? previous.base : playersRef.current,
      earlier: previous ? [...previous.earlier, previous.order] : [],
      order,
      saved: false,
      seen,
    }));
    setPending(true);

    const recordHop = (hopOrder: readonly MatchPlayer[]): void => {
      hopOrdersRef.current = [...hopOrdersRef.current, hopOrder];
      setSaving((current) =>
        current ? { ...current, earlier: [...current.earlier, hopOrder] } : current,
      );
    };
    const saved = await onMove(playerId, to, seen, recordHop);

    setPending(false);
    // Saved, the order stays until the match from the database shows it, so
    // the list doesn't flash back to the old order in between. A snapshot that
    // arrived while saving and already shows the result, possibly with a new
    // player, replaces the optimistic order right away; an older one waits for
    // the database to catch up. Failed, the list goes back to the order
    // everyone else sees.
    setSaving((current) => {
      if (!saved || !current) {
        return null;
      }

      const latest = playersRef.current;

      if (reflectsOrder(latest, current.order)) {
        return null;
      }

      return isEarlier(latest, current) ? { ...current, saved: true } : null;
    });

    return saved;
  };

  const handleDragEnd = async ({ active: picked, over }: DragEndEvent): Promise<void> => {
    reset();

    if (!over) {
      return;
    }

    setLandedId(picked.id);

    if (picked.id === over.id) {
      return;
    }

    await commitMove(String(picked.id), ids.indexOf(String(over.id)));
  };

  const reorderFor = (player: MatchPlayer): PlayerReorder => {
    const at = ids.indexOf(player.id);
    const go = (to: number): Promise<boolean> => {
      if (!canReorder || to < 0 || to >= shown.length || to === at) {
        return Promise.resolve(false);
      }

      setLandedId(player.id);

      return commitMove(player.id, to);
    };

    return {
      canMoveDown: canReorder && !pending && at >= 0 && at < shown.length - 1,
      canMoveUp: canReorder && !pending && at > 0,
      moveDown: () => go(at + 1),
      moveUp: () => go(at - 1),
    };
  };

  const reducedMotion = prefersReducedMotion();
  const dropAnimation: DropAnimation | null = reducedMotion
    ? null
    : {
        duration: DROP_MS,
        easing: EASING,
        // Keeps the empty slot in view while the row settles into it, and
        // straightens the lifted row as it lands.
        sideEffects: defaultDropAnimationSideEffects({
          className: { active: SETTLING_CLASS, dragOverlay: DROPPING_CLASS },
        }),
      };

  return (
    <DndContext
      accessibility={{ announcements, screenReaderInstructions }}
      collisionDetection={closestCenter}
      // The row only slides up and down, and never leaves the list.
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      sensors={sensors}
      onDragCancel={reset}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
      onDragStart={handleDragStart}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {shown.map((player) =>
          canReorder ? (
            <SortableRow
              key={player.id}
              actions={renderActions?.(player, reorderFor(player))}
              disabled={pending || shown.length < 2}
              isMe={player.id === meId}
              landed={landedId === player.id}
              player={withPreviewSeat(player)}
              renderCaption={renderCaption}
            />
          ) : (
            <PlayerRow
              key={player.id}
              actions={renderActions?.(player, reorderFor(player))}
              isMe={player.id === meId}
              player={player}
              renderCaption={renderCaption}
            />
          ),
        )}
      </SortableContext>

      <DragOverlay
        dropAnimation={dropAnimation}
        // With the keyboard, the lifted row glides to its next place, or jumps when motion is reduced.
        transition={reducedMotion ? 'none' : undefined}
      >
        {active && (
          // A list of its own, so the lifted row looks the same as in the list.
          // Only a picture of the row being moved: screen readers follow the
          // announcements and the row in the list instead.
          <List component="div" disablePadding aria-hidden inert>
            <PlayerRow
              actions={
                // Only the look of the actions: the lifted row is a picture of the real one.
                renderActions && (
                  <IconButton size="small" tabIndex={-1} aria-hidden>
                    <MoreHoriz fontSize="small" />
                  </IconButton>
                )
              }
              handle={{ tabIndex: -1 }}
              isMe={active.id === meId}
              player={withPreviewSeat(active)}
              renderCaption={renderCaption}
              variant="lifted"
            />
          </List>
        )}
      </DragOverlay>
    </DndContext>
  );
}
