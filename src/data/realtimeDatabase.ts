import { connectDatabaseEmulator, type Database, getDatabase } from 'firebase/database';

import { app, EMULATOR_HOST, usesEmulators } from './firebase';

let database: Database | undefined;

/**
 * The Realtime Database, the only Firebase database that notices when a
 * connection drops. Whatever uses it is loaded on demand, so the first screen
 * doesn't wait for its SDK.
 */
export function realtimeDatabase(): Database {
  if (!database) {
    database = getDatabase(app);

    if (usesEmulators) {
      connectDatabaseEmulator(database, EMULATOR_HOST, 9000);
    }
  }

  return database;
}
