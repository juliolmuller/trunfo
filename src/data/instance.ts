import { onDisconnect, onValue, ref, remove, runTransaction, set } from 'firebase/database';

import { instanceId } from './instanceId';
import { realtimeDatabase } from './realtimeDatabase';

export interface ClaimOptions {
  onError: (error: Error) => void;
  /**
   * Called once, when another instance is the one in use. This one has stopped
   * by then.
   */
  onTaken: () => void;
  /**
   * Takes the match from the instance in use, instead of giving way to it.
   */
  takeOver: boolean;
}

/**
 * Makes this instance of the app the only one where the user takes part in the
 * match, until the returned function is called
 * (docs/decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time).
 * `instances/{matchId}/{userId}` holds the id of the one in use, and the server
 * removes it when its connection drops.
 */
export function claimMatch(
  matchId: string,
  userId: string,
  { onError, onTaken, takeOver }: ClaimOptions,
): () => void {
  const inUse = ref(realtimeDatabase(), `instances/${matchId}/${userId}`);
  const own = ref(realtimeDatabase(), `instances/${matchId}/${userId}/${instanceId}`);
  let stopped = false;
  let stopListening: (() => void) | undefined;

  const fail = (error: Error): void => {
    if (!stopped) {
      onError(error);
    }
  };
  const stop = (): void => {
    stopped = true;
    stopListening?.();
  };
  const giveWay = (): void => {
    if (!stopped) {
      stop();
      onTaken();
    }
  };

  // The server must know to remove the entry before the entry exists, or a
  // connection lost in between would leave it there for good.
  const claim = async (): Promise<void> => {
    await onDisconnect(own).remove();

    if (stopped) {
      return;
    }

    // Two instances may open at once, and only one can find the place free.
    const { committed } = await runTransaction(inUse, (current: null | Record<string, true>) =>
      current === null || instanceId in current ? { [instanceId]: true } : undefined,
    );

    if (!committed) {
      giveWay();
    }
  };

  const listen = (): void => {
    let first = true;

    stopListening = onValue(
      inUse,
      (snapshot) => {
        const current = snapshot.val() as null | Record<string, true>;

        if (current !== null && !(instanceId in current)) {
          giveWay();
        } else if (current === null || first) {
          // Nobody is there, or only this instance, from before a reload. The
          // server may still remove that entry, when it notices the end of the
          // connection that made it, and then this claims the place again.
          claim().catch(fail);
        }

        first = false;
      },
      fail,
    );

    // The listener may have given way before there was anything to stop.
    if (stopped) {
      stopListening();
    }
  };

  if (takeOver) {
    onDisconnect(own)
      .remove()
      .then(() => {
        if (stopped) {
          return undefined;
        }

        const written = set(inUse, { [instanceId]: true });

        // Only now, or it would find the other instance and give way to it.
        listen();

        return written;
      })
      .catch(fail);
  } else {
    listen();
  }

  return () => {
    stop();
    // The request to remove it on disconnection stays: another page of this
    // same instance may have made its own, and there is only one for each entry.
    remove(own).catch((error: unknown) => {
      console.warn('[instance] could not leave the match', error);
    });
  };
}
