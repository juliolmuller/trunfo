import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * The only branch whose Vercel builds publish the Firestore security rules.
 * Every deployment shares one Firebase project, so a pull request preview must
 * never publish the rules it proposes.
 */
export const RELEASE_BRANCH = 'main';

type Env = Record<string, string | undefined>;

/**
 * Runs the Firebase CLI with `args` and `env`, and returns its exit code.
 */
export type RunFirebase = (args: string[], env: Env) => null | number;

function isServiceAccountKey(value: string): boolean {
  try {
    return (JSON.parse(value) as { type?: unknown } | null)?.type === 'service_account';
  } catch {
    // The parser's message may quote the key, so it is not passed on.
    return false;
  }
}

export interface PublishedRules {
  /**
   * `null` when the app has no Realtime Database.
   */
  database: boolean | null;
  firestore: boolean;
}

/**
 * Publishes the security rules to the Firebase project the app being built
 * uses, when the build is for the release branch, and returns which it
 * published. Throws when it could not publish the ones of Firestore, so the
 * build fails and the app is not released ahead of its rules. The ones of the
 * Realtime Database don't stop a release: only the count of who is connected
 * and the limit of one place at a time need them, and the app does without
 * both. They go to the project's default database, which must be the one in
 * `VITE_FIREBASE_DATABASE_URL`.
 */
export function deployRules(env: Env, runFirebase: RunFirebase): PublishedRules {
  if (env.VERCEL_GIT_COMMIT_REF !== RELEASE_BRANCH) {
    return { database: null, firestore: false };
  }

  const project = env.VITE_FIREBASE_PROJECT_ID;
  const key = env.FIREBASE_SERVICE_ACCOUNT;

  if (!project) {
    throw new Error('VITE_FIREBASE_PROJECT_ID is not set, so the rules have no project to go to.');
  }

  if (!key || !isServiceAccountKey(key)) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT must hold the JSON key of a service account. See "Deploying" in README.md.',
    );
  }

  // The CLI reads the key from a file only.
  const directory = mkdtempSync(path.join(tmpdir(), 'trunfo-rules-'));
  const keyFile = path.join(directory, 'key.json');

  try {
    writeFileSync(keyFile, key, { mode: 0o600 });

    const publish = (target: string): boolean =>
      runFirebase(['deploy', '--only', target, '--project', project, '--non-interactive'], {
        ...env,
        GOOGLE_APPLICATION_CREDENTIALS: keyFile,
      }) === 0;

    if (!publish('firestore:rules')) {
      throw new Error('The Firebase CLI could not publish the Firestore rules.');
    }

    return {
      database: env.VITE_FIREBASE_DATABASE_URL ? publish('database') : null,
      firestore: true,
    };
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
}

if (import.meta.main) {
  const published = deployRules(process.env, (args, env) => {
    const { error, status } = spawnSync('firebase', args, { env, stdio: 'inherit' });

    if (error) {
      throw error;
    }

    return status;
  });

  console.info(
    published.firestore
      ? 'Firestore rules published.'
      : `Firestore rules not published: only builds of ${RELEASE_BRANCH} publish them.`,
  );

  if (published.database) {
    console.info('Realtime Database rules published.');
  } else if (published.database === false) {
    console.warn(
      'Realtime Database rules NOT published, so the app may not show who is connected, nor keep a player to one device at a time. The service account needs the Firebase Realtime Database Admin role. See "Deploying" in README.md.',
    );
  }
}
