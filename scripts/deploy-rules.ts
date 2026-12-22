import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * The only branch whose Vercel builds publish the Firestore security rules.
 * Every deployment shares one Firebase project, so a pull request preview must
 * never publish the rules it proposes. Change it to `main` when the rewrite
 * moves there.
 */
export const RELEASE_BRANCH = 'rewrite/from-scratch';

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

/**
 * Publishes `firebase/firestore.rules` to the Firebase project the app being
 * built uses, when the build is for the release branch. Returns whether it
 * published them, and throws when it should have but could not, so the build
 * fails and the app is not released ahead of its rules.
 */
export function deployRules(env: Env, runFirebase: RunFirebase): boolean {
  if (env.VERCEL_GIT_COMMIT_REF !== RELEASE_BRANCH) {
    return false;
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

    const exitCode = runFirebase(
      ['deploy', '--only', 'firestore:rules', '--project', project, '--non-interactive'],
      { ...env, GOOGLE_APPLICATION_CREDENTIALS: keyFile },
    );

    if (exitCode !== 0) {
      throw new Error('The Firebase CLI could not publish the Firestore rules.');
    }
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }

  return true;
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
    published
      ? 'Firestore rules published.'
      : `Firestore rules not published: only builds of ${RELEASE_BRANCH} publish them.`,
  );
}
