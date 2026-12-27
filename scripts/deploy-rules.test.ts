import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import { deployRules, RELEASE_BRANCH, type RunFirebase } from './deploy-rules';

const key = JSON.stringify({ type: 'service_account', client_email: 'rules@example.test' });
const releaseEnv = {
  VERCEL_GIT_COMMIT_REF: RELEASE_BRANCH,
  VITE_FIREBASE_PROJECT_ID: 'demo-trunfo',
  FIREBASE_SERVICE_ACCOUNT: key,
};

describe('deployRules', () => {
  describe('when the build is for the release branch', () => {
    it('publishes only the Firestore rules, to the project the app uses', () => {
      const runFirebase = vi.fn<RunFirebase>(() => 0);

      expect(deployRules(releaseEnv, runFirebase)).toEqual({ database: null, firestore: true });
      expect(runFirebase).toHaveBeenCalledTimes(1);
      expect(runFirebase.mock.calls[0]?.[0]).toEqual([
        'deploy',
        '--only',
        'firestore:rules',
        '--project',
        'demo-trunfo',
        '--non-interactive',
      ]);
    });

    it('hands the key to the CLI in a file that is gone afterwards', () => {
      let keyFile = '';
      let content = '';

      deployRules(releaseEnv, (_args, env) => {
        keyFile = env.GOOGLE_APPLICATION_CREDENTIALS ?? '';
        content = readFileSync(keyFile, 'utf8');

        return 0;
      });

      expect(content).toBe(key);
      expect(existsSync(keyFile)).toBe(false);
    });
  });

  describe('when the app has a Realtime Database', () => {
    const env = { ...releaseEnv, VITE_FIREBASE_DATABASE_URL: 'https://demo.firebaseio.com' };

    it('publishes its rules too', () => {
      const runFirebase = vi.fn<RunFirebase>(() => 0);

      expect(deployRules(env, runFirebase)).toEqual({ database: true, firestore: true });
      expect(runFirebase.mock.calls.map(([args]) => args[2])).toEqual([
        'firestore:rules',
        'database',
      ]);
    });

    it('releases the app even if they could not be published', () => {
      const runFirebase: RunFirebase = (args) => (args.includes('database') ? 1 : 0);

      expect(deployRules(env, runFirebase)).toEqual({ database: false, firestore: true });
    });
  });

  describe('when the build is for another branch', () => {
    it.each(['feat/new-rules', 'feat/main', undefined])('does not publish from %s', (branch) => {
      const runFirebase = vi.fn<RunFirebase>(() => 0);

      expect(deployRules({ ...releaseEnv, VERCEL_GIT_COMMIT_REF: branch }, runFirebase)).toEqual({
        database: null,
        firestore: false,
      });
      expect(runFirebase).not.toHaveBeenCalled();
    });
  });

  describe('when the CLI fails', () => {
    it('fails the build and removes the key file', () => {
      let keyFile = '';

      expect(() =>
        deployRules(releaseEnv, (_args, env) => {
          keyFile = env.GOOGLE_APPLICATION_CREDENTIALS ?? '';

          return 1;
        }),
      ).toThrow('could not publish');
      expect(keyFile).not.toBe('');
      expect(existsSync(keyFile)).toBe(false);
    });
  });

  describe('when the configuration is incomplete', () => {
    it.each([
      ['the key is missing', { FIREBASE_SERVICE_ACCOUNT: undefined }, 'FIREBASE_SERVICE_ACCOUNT'],
      ['the key is not JSON', { FIREBASE_SERVICE_ACCOUNT: 's3cret' }, 'FIREBASE_SERVICE_ACCOUNT'],
      [
        'the key is of another kind',
        { FIREBASE_SERVICE_ACCOUNT: '{}' },
        'FIREBASE_SERVICE_ACCOUNT',
      ],
      ['the project is missing', { VITE_FIREBASE_PROJECT_ID: '' }, 'VITE_FIREBASE_PROJECT_ID'],
    ])('fails the build without calling the CLI if %s', (_case, change, message) => {
      const runFirebase = vi.fn<RunFirebase>(() => 0);

      expect(() => deployRules({ ...releaseEnv, ...change }, runFirebase)).toThrow(message);
      expect(runFirebase).not.toHaveBeenCalled();
    });
  });
});
