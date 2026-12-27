import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { get, ref, remove, set } from 'firebase/database';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const ALICE = 'alice';
const BOB = 'bob';
// Keys the database makes have 20 characters.
const ENTRY = `presence/m1/${'a'.repeat(20)}`;

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-trunfo-rules',
    database: { rules: readFileSync('firebase/database.rules.json', 'utf8') },
  });
});

beforeEach(async () => {
  await env.clearDatabase();
});

afterAll(async () => {
  await env.cleanup();
});

function at(path: string, user?: string) {
  const context = user ? env.authenticatedContext(user) : env.unauthenticatedContext();

  return ref(context.database(), path);
}

async function seed(value: string | true) {
  await env.withSecurityRulesDisabled(async (context) => {
    await set(ref(context.database(), ENTRY), value);
  });
}

describe('presence', () => {
  it('lets anyone read who is connected to a match', async () => {
    await assertSucceeds(get(at('presence/m1')));
  });

  it('does not let anyone read every match at once', async () => {
    await assertFails(get(at('presence', ALICE)));
  });

  it('lets a signed-out visitor connect as a spectator', async () => {
    await assertSucceeds(set(at(ENTRY), true));
  });

  it('lets a user connect under their own id', async () => {
    await assertSucceeds(set(at(ENTRY, ALICE), ALICE));
  });

  it('does not let anyone connect under the id of someone else', async () => {
    await assertFails(set(at(ENTRY, BOB), ALICE));
    await assertFails(set(at(ENTRY), ALICE));
  });

  it.each([false, 1, { note: 'x' }, 'x'.repeat(1000)])('does not store %j', async (value) => {
    await assertFails(set(at(ENTRY, ALICE), value));
  });

  it('does not accept a key the database would not make', async () => {
    await assertFails(set(at('presence/m1/short'), true));
    await assertFails(set(at(`presence/${'m'.repeat(41)}/${'a'.repeat(20)}`), true));
  });

  it('does not let an entry be changed', async () => {
    await seed(true);
    await assertFails(set(at(ENTRY, ALICE), ALICE));
  });

  it('lets the entry of a player be removed after they signed out', async () => {
    await seed(ALICE);
    await assertSucceeds(remove(at(ENTRY)));
  });

  it('does not let anyone remove every entry of a match', async () => {
    await seed(true);
    await assertFails(remove(at('presence/m1', ALICE)));
  });
});

describe('instances', () => {
  const OWN = `instances/m1/${ALICE}`;
  // Keys the database makes have 20 characters.
  const CONNECTION = 'c'.repeat(20);
  const PLACE = { holder: 'a'.repeat(32), connections: { [CONNECTION]: true } };

  async function seedInstance() {
    await env.withSecurityRulesDisabled(async (context) => {
      await set(ref(context.database(), OWN), PLACE);
    });
  }

  it('lets a user claim a match, and take it over from another instance', async () => {
    await assertSucceeds(set(at(OWN, ALICE), PLACE));
    await assertSucceeds(set(at(OWN, ALICE), { ...PLACE, holder: 'b'.repeat(32) }));
  });

  it('lets only the user know where they have a match open', async () => {
    await assertSucceeds(get(at(OWN, ALICE)));
    await assertFails(get(at(OWN, BOB)));
    await assertFails(get(at(OWN)));
    await assertFails(get(at('instances/m1', ALICE)));
  });

  it('does not let anyone claim a match for someone else', async () => {
    await assertFails(set(at(OWN, BOB), PLACE));
    await assertFails(set(at(`${OWN}/connections/${CONNECTION}`, BOB), true));
    await assertFails(remove(at(OWN, BOB)));
  });

  it('lets a connection be removed after its user signed out, but not the holder', async () => {
    await seedInstance();
    await assertSucceeds(remove(at(`${OWN}/connections/${CONNECTION}`)));
    await assertFails(remove(at(`${OWN}/holder`)));
  });

  it('stores nothing but the holder and its connections', async () => {
    await assertFails(set(at(OWN, ALICE), true));
    await assertFails(set(at(OWN, ALICE), { ...PLACE, holder: 'short' }));
    await assertFails(set(at(OWN, ALICE), { connections: PLACE.connections }));
    await assertFails(set(at(OWN, ALICE), { ...PLACE, connections: { short: true } }));
    await assertFails(set(at(OWN, ALICE), { ...PLACE, connections: { [CONNECTION]: 'x' } }));
    await assertFails(set(at(OWN, ALICE), { ...PLACE, note: 'x' }));
    await assertFails(set(at(`instances/${'m'.repeat(41)}/${ALICE}`, ALICE), PLACE));
  });
});

describe('everything else', () => {
  it('stays closed', async () => {
    await assertFails(get(at('matches', ALICE)));
    await assertFails(set(at('matches/m1', ALICE), true));
    await assertFails(get(at('/', ALICE)));
  });
});
