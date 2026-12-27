import {
  connectDatabaseEmulator,
  type Database,
  type DatabaseReference,
  getDatabase,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  set,
} from 'firebase/database';

import { type PresenceEntry } from '~/domain/presence';

import { app, EMULATOR_HOST, usesEmulators } from './firebase';

/**
 * Who has a match open right now, in the Realtime Database, the only Firebase
 * database that notices when a connection drops
 * (docs/decisions.md#d42-everyone-sees-how-many-people-follow-a-match). Loaded
 * on demand, so the first screen doesn't wait for its SDK.
 */

let database: Database | undefined;

function realtimeDatabase(): Database {
  if (!database) {
    database = getDatabase(app);

    if (usesEmulators) {
      connectDatabaseEmulator(database, EMULATOR_HOST, 9000);
    }
  }

  return database;
}

function toEntry(value: unknown): PresenceEntry {
  return typeof value === 'string' ? value : null;
}

/**
 * Counts this device among the ones connected to a match, as `playerId` or as a
 * spectator (`null`), and follows everyone connected, until the returned
 * function is called. `onChange` gets `null` while this device is offline.
 */
export function connectToMatch(
  matchId: string,
  playerId: null | string,
  onChange: (entries: null | PresenceEntry[]) => void,
  onError: (error: Error) => void,
): () => void {
  const db = realtimeDatabase();
  const connections = ref(db, `presence/${matchId}`);
  let own: DatabaseReference | null = null;
  let connected = false;
  let entries: null | PresenceEntry[] = null;

  const stopConnected = onValue(ref(db, '.info/connected'), (snapshot) => {
    connected = snapshot.val() === true;

    if (!connected) {
      // The server drops the entry by itself, but may take a minute to notice a
      // lost connection. This reaches it first if the device is back sooner.
      if (own) {
        remove(own).catch(onError);
        own = null;
      }

      onChange(null);

      return;
    }

    if (entries) {
      onChange(entries);
    }

    // A new entry for each connection: the server may remove the last one only
    // after this one is up.
    const entry = push(connections);

    own = entry;
    // The server must know to remove the entry before the entry exists, or a
    // connection lost in between would leave it there for good.
    onDisconnect(entry)
      .remove()
      .then(() => (own === entry ? set(entry, playerId ?? true) : undefined))
      .catch(onError);
  });

  const stopEntries = onValue(
    connections,
    (snapshot) => {
      entries = Object.values((snapshot.val() ?? {}) as Record<string, unknown>).map(toEntry);

      if (connected) {
        onChange(entries);
      }
    },
    (error) => {
      // The server stopped sending the list, so the last one is out of date.
      entries = null;
      onChange(null);
      onError(error);
    },
  );

  return () => {
    stopConnected();
    stopEntries();

    if (own) {
      const entry = own;

      own = null;
      remove(entry)
        .then(() => onDisconnect(entry).cancel())
        .catch(onError);
    }
  };
}
