import { type Browser, expect, type Page, test } from '@playwright/test';

import {
  addGuest,
  chooseOwnerAction,
  closePeople,
  createMatch,
  dealHand,
  instanceHolders,
  newPerson,
  pick,
  qrCodeUrl,
  recordFor,
  resetEmulators,
  signIn,
  storedEntries,
} from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test.afterEach(async () => {
  await closePeople();
});

/**
 * Renato, the owner; Acácio, on his own phone; and Teca, a guest, with a hand
 * dealt and Renato's bid placed, so it is Acácio's turn. Returns Acácio's
 * page.
 */
async function reachAcacioTurn(
  renato: Page,
  browser: Browser,
  baseURL: string | undefined,
): Promise<Page> {
  await signIn(renato, 'Renato');

  await createMatch(renato, 'Ao mesmo tempo');

  const acacio = await newPerson(browser, baseURL);

  await signIn(acacio, 'Acácio');
  await acacio.goto(await qrCodeUrl(renato));
  await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toBeVisible();
  await addGuest(renato, 'Teca');
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(renato, 3);
  await pick(renato, 'Quantas rodadas você vai fazer?', 1);
  await renato.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(acacio.getByText('Sua vez de palpitar!').first()).toBeVisible();

  return acacio;
}

/**
 * How the server answers a write based on a version that is no longer the last
 * one (`FAILED_PRECONDITION` or `ABORTED`).
 */
const CONFLICTS = [400, 409];

/**
 * Everyone presses the button at the same moment: nobody's write reaches the
 * server before all of them are on their way, so they do compete there, and no
 * page is updated by another's before its own button is pressed. Returns once
 * the server has settled everyone's write. The one that comes last is denied,
 * when that person may no longer change the record, or conflicts with the
 * other, and then the app sends it again.
 */
async function pressTogether(people: Page[], button: string): Promise<void> {
  const writes = '**/documents:commit*';
  const onTheirWay = new Set<Page>();
  let release = (): void => undefined;
  const allSent = new Promise<void>((resolve) => {
    release = resolve;
  });

  for (const person of people) {
    await person.route(writes, async (route) => {
      onTheirWay.add(person);

      if (onTheirWay.size === people.length) {
        release();
      }

      await allSent;
      await route.continue();
    });
  }

  const settled = people.map((person) =>
    person.waitForResponse(
      (response) =>
        response.url().includes('/documents:commit') && !CONFLICTS.includes(response.status()),
    ),
  );

  await Promise.all([
    ...settled,
    ...people.map((person) => person.getByRole('button', { name: button }).click()),
  ]);
}

test('a bid sent while the owner enters it never goes to the next player', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await reachAcacioTurn(renato, browser, baseURL);

  // Renato has a number ready for Acácio, who is faster.
  await pick(renato, 'Quantas rodadas Acácio vai fazer?', 2);
  await pick(acacio, 'Quantas rodadas você vai fazer?', 0);
  await acacio.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(renato.getByText('Acácio já registrou. Agora é Teca.')).toBeVisible();

  const tecaBid = renato.getByRole('radiogroup', { name: 'Quantas rodadas Teca vai fazer?' });

  await expect(tecaBid).toBeVisible();
  await expect(tecaBid.getByRole('radio', { checked: true })).toHaveCount(0);

  for (const person of [renato, acacio]) {
    await expect(person.getByRole('img', { name: 'Palpite de Acácio: 0' })).toBeVisible();
    await expect(person.getByRole('img', { name: 'Teca ainda não palpitou' })).toBeVisible();
  }

  // The results come in at once, and both confirm Acácio's at the same moment.
  await recordFor(renato, 'Palpites', 'Teca', 'Registrar palpite', 1);
  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await renato.getByRole('button', { name: 'Coletar resultados' }).click();
  await pick(renato, 'Quantas rodadas você fez?', 1);
  await renato.getByRole('button', { name: 'Confirmar resultado' }).click();
  await pick(renato, 'Quantas rodadas Acácio fez?', 1);
  await pick(acacio, 'Quantas rodadas você fez?', 1);
  await pressTogether([renato, acacio], 'Confirmar resultado');

  const recorded = await storedEntries(renato.url());

  expect(recorded.map(({ tricksWon }) => tricksWon)).toEqual([1, 1, null]);

  for (const person of [renato, acacio]) {
    await expect(person.getByRole('img', { name: 'Acácio: palpitou 0, fez 1' })).toBeVisible();
    await expect(person.getByRole('img', { name: /^Teca: palpitou/ })).toHaveCount(0);
  }
});

test('two bids sent at once for the same player leave one, and the next player without any', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await reachAcacioTurn(renato, browser, baseURL);

  await pick(renato, 'Quantas rodadas Acácio vai fazer?', 2);
  await pick(acacio, 'Quantas rodadas você vai fazer?', 0);
  await pressTogether([renato, acacio], 'Confirmar palpite');

  const [, acacioEntry, tecaEntry] = await storedEntries(renato.url());

  expect([0, 2]).toContain(acacioEntry?.bid);
  expect(tecaEntry?.bid).toBeNull();

  // Teca is next, and everyone sees the bid that the server kept.
  await expect(
    renato.getByRole('radiogroup', { name: 'Quantas rodadas Teca vai fazer?' }),
  ).toBeVisible();

  for (const person of [renato, acacio]) {
    await expect(
      person.getByRole('img', { name: `Palpite de Acácio: ${acacioEntry?.bid}` }),
    ).toBeVisible();
    await expect(person.getByRole('img', { name: 'Teca ainda não palpitou' })).toBeVisible();
  }
});

test('a bid confirmed without internet is not sent when it is back', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await reachAcacioTurn(renato, browser, baseURL);
  const confirm = acacio.getByRole('button', { name: 'Confirmar palpite' });

  await acacio.context().setOffline(true);
  await expect(acacio.getByText(/^Você está sem internet/)).toBeVisible();
  await pick(acacio, 'Quantas rodadas você vai fazer?', 3);
  await confirm.click();
  await expect(acacio.getByText(/^Sem internet, o jogo fica só para consulta/)).toBeVisible();

  // Teca's bid, out of turn, tells when his phone is up to date again.
  await recordFor(renato, 'Palpites', 'Teca', 'Registrar palpite', 1);
  await acacio.context().setOffline(false);
  await expect(acacio.getByRole('img', { name: 'Palpite de Teca: 1' })).toBeVisible();

  for (const person of [renato, acacio]) {
    await expect(person.getByRole('img', { name: 'Acácio ainda não palpitou' })).toBeVisible();
  }

  // It is still his turn, and now his bid goes through.
  await pick(acacio, 'Quantas rodadas você vai fazer?', 2);
  await confirm.click();
  await expect(renato.getByRole('img', { name: 'Palpite de Acácio: 2' })).toBeVisible();
});

test('without internet the match is only for reading, and catches up when it is back', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await reachAcacioTurn(renato, browser, baseURL);
  const offline = acacio.getByText(/^Você está sem internet/);

  await acacio.context().setOffline(true);
  await expect(offline).toBeVisible();
  await expect(acacio.getByRole('img', { name: 'Palpite de Renato: 1' })).toBeVisible();

  // His bid isn't saved.
  await pick(acacio, 'Quantas rodadas você vai fazer?', 3);
  await acacio.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(acacio.getByText(/^Sem internet, o jogo fica só para consulta/)).toBeVisible();

  // The table goes on without his phone.
  await recordFor(renato, 'Palpites', 'Acácio', 'Registrar palpite', 0);
  await recordFor(renato, 'Palpites', 'Teca', 'Registrar palpite', 1);
  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();

  await acacio.context().setOffline(false);
  await expect(offline).toHaveCount(0);
  await expect(acacio.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();

  for (const person of [renato, acacio]) {
    await expect(person.getByRole('img', { name: 'Palpite de Acácio: 0' })).toBeVisible();
  }
});

test('a phone back from offline does not take the match from the one used meanwhile', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  await signIn(renato, 'Renato');

  const url = await createMatch(renato, 'Dois celulares');

  await addGuest(renato, 'Teca');
  await expect.poll(() => instanceHolders(url)).toHaveLength(1);

  const [firstPhone] = await instanceHolders(url);

  await renato.context().setOffline(true);
  await expect(renato.getByText(/^Você está sem internet/)).toBeVisible();

  const other = await newPerson(browser, baseURL);
  const elsewhere = { name: 'Este jogo está aberto em outro lugar' };
  const useHere = other.getByRole('button', { name: 'Usar aqui' });
  const menu = other.getByRole('button', { name: 'Ações do dono do jogo' });

  await signIn(other, 'Renato');
  await other.goto(url);
  // It is asked only if the server hasn't noticed yet that the first phone is
  // gone. The page shows before the server answers, so only the server can tell
  // that the match is in use here now.
  await expect(async () => {
    if (await useHere.isVisible()) {
      await useHere.click();
    }

    expect(await instanceHolders(url)).not.toContain(firstPhone);
  }).toPass({ timeout: 10_000 });
  await expect(menu).toBeVisible();

  await renato.context().setOffline(false);
  await expect(renato.getByRole('dialog', elsewhere)).toBeVisible();
  await expect(menu).toBeVisible();

  // Once the match is closed, there is only the result to look at, anywhere.
  await chooseOwnerAction(other, 'Encerrar o jogo');
  await other.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();

  for (const person of [renato, other]) {
    await expect(person.getByText('Jogo encerrado sem resultados')).toBeVisible();
    await expect(person.getByRole('dialog', elsewhere)).toHaveCount(0);
  }
});
