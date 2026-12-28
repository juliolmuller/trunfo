import {
  type DatabaseReference,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  runTransaction,
} from 'firebase/database';

import { forgetPlace, instanceId, isKnownPlace, rememberPlace } from './instanceId';
import { realtimeDatabase } from './realtimeDatabase';

/**
 * Where a user has a match open.
 */
interface Place {
  /**
   * The live connections of the holder: one, or two for a moment, around a
   * reload or a change of page.
   */
  connections?: Record<string, true>;
  /**
   * The last instance to use the match. It stays after the instance is gone, so
   * one that comes back can tell that another was here meanwhile.
   */
  holder: string;
}

export interface ClaimOptions {
  onError: (error: Error) => void;
  /**
   * Called once, when another instance is the one in use. This one has stopped
   * by then.
   */
  onTaken: () => void;
  /**
   * Called when this instance can be used: the match is its own, or there is no
   * way to know, while offline.
   */
  onUsable: () => void;
  /**
   * Takes the match from the instance in use, instead of giving way to it.
   */
  takeOver: boolean;
}

/**
 * How long the place is kept after leaving it, so nobody finds it free while
 * this instance goes from one page of the match to another.
 */
export const RELEASE_DELAY = 1000;

/**
 * Makes this instance of the app the only one where the user takes part in the
 * match, until the returned function is called
 * (docs/decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time).
 */
export function claimMatch(
  matchId: string,
  userId: string,
  { onError, onTaken, onUsable, takeOver }: ClaimOptions,
): () => void {
  const db = realtimeDatabase();
  const key = `${matchId}/${userId}`;
  const place = ref(db, `instances/${key}`);
  let known = takeOver || isKnownPlace(key);
  // The choice to take over is good for one attempt that reaches the server.
  let mayTakeOver = takeOver;
  let latest: null | Place = null;
  let mine = false;
  let taken = false;
  // The entry of the current connection. A new one replaces it on each
  // connection, which also tells a late answer to an earlier attempt.
  let own: DatabaseReference | null = null;

  const giveWay = (): void => {
    stop();
    own = null;
    taken = true;
    rememberPlace(key);
    onTaken();
  };

  const checkHolder = (): void => {
    if (mine && !taken && latest && latest.holder !== instanceId) {
      giveWay();
    }
  };

  const claim = async (entry: DatabaseReference): Promise<void> => {
    // The server must know to remove the entry before the entry exists, or a
    // connection lost in between would leave it there for good.
    await onDisconnect(entry).remove();

    if (own !== entry) {
      return;
    }

    const wasKnown = known;
    const takingOver = mayTakeOver;

    // If the answer is lost, the claim may still have been written, and another
    // instance may have taken over since. The next attempt must not undo that.
    mayTakeOver = false;
    known = true;

    // Two instances may open at once, and only one can find the place free.
    const { committed } = await runTransaction(
      place,
      (current: null | Place): Place | undefined => {
        if (own !== entry) {
          return undefined;
        }

        const isHolder = current?.holder === instanceId;
        const isFree = !current?.connections && (!current || !wasKnown);

        return takingOver || isHolder || isFree
          ? {
              holder: instanceId,
              connections: {
                ...(isHolder ? current.connections : undefined),
                [entry.key!]: true,
              },
            }
          : undefined;
      },
      { applyLocally: false },
    );

    if (own !== entry) {
      return;
    }

    if (!committed) {
      giveWay();

      return;
    }

    mine = true;
    rememberPlace(key);
    onUsable();
    // Another may have taken over before this got to know it was its own.
    checkHolder();
  };

  const stopPlace = onValue(
    place,
    (snapshot) => {
      latest = snapshot.val() as null | Place;
      checkHolder();
    },
    onError,
  );

  // Each connection claims again, so nothing waits for the answer to a request
  // that was lost with the connection before it.
  const stopConnected = onValue(ref(db, '.info/connected'), (snapshot) => {
    if (snapshot.val() !== true) {
      if (own) {
        remove(own).catch(onError);
        own = null;
      }

      onUsable();

      return;
    }

    const entry = push(ref(db, `instances/${key}/connections`));

    own = entry;
    claim(entry).catch((error: Error) => {
      if (own === entry) {
        onError(error);
      }
    });
  });

  function stop(): void {
    stopPlace();
    stopConnected();
  }

  return () => {
    if (taken) {
      return;
    }

    stop();

    if (mine) {
      forgetPlace(key);
    }

    if (own) {
      const entry = own;

      own = null;
      setTimeout(() => {
        remove(entry)
          .then(() => onDisconnect(entry).cancel())
          .catch((error: unknown) => {
            console.warn('[instance] could not leave the match', error);
          });
      }, RELEASE_DELAY);
    }
  };
}
