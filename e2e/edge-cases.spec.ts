import { type Browser, expect, type Page, test } from '@playwright/test';

import {
  addGuest,
  chooseOwnerAction,
  closePeople,
  createMatch,
  dealHand,
  newPerson,
  pick,
  qrCodeUrl,
  recordFor,
  resetEmulators,
  signIn,
} from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test.afterEach(async () => {
  await closePeople();
});

/**
 * Renato, the owner; Acácio, on his own phone; and Teca, a guest, with a hand
 * dealt and Renato's bid placed, so it is Acácio's turn.
 */
async function reachAcacioTurn(
  renato: Page,
  browser: Browser,
  baseURL: string | undefined,
): Promise<{ acacio: Page; url: string }> {
  await signIn(renato, 'Renato');

  const url = await createMatch(renato, 'Ao mesmo tempo');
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

  return { acacio, url };
}

test('a bid sent while the owner enters it never goes to the next player', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const { acacio } = await reachAcacioTurn(renato, browser, baseURL);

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
  await Promise.all(
    [renato, acacio].map((person) =>
      person.getByRole('button', { name: 'Confirmar resultado' }).click(),
    ),
  );

  for (const person of [renato, acacio]) {
    await expect(person.getByRole('img', { name: 'Acácio: palpitou 0, fez 1' })).toBeVisible();
    await expect(person.getByRole('img', { name: /^Teca: palpitou/ })).toHaveCount(0);
  }
});

test('without internet the match is only for reading, and catches up when it is back', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const { acacio } = await reachAcacioTurn(renato, browser, baseURL);
  const offline = acacio.getByText(/^Você está sem internet/);

  await acacio.context().setOffline(true);
  await expect(offline).toBeVisible();
  await expect(acacio.getByRole('img', { name: 'Palpite de Renato: 1' })).toBeVisible();

  // His bid isn't saved, not even for later.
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
  await renato.context().setOffline(true);
  await expect(renato.getByText(/^Você está sem internet/)).toBeVisible();

  // The server may not have noticed yet that the first phone is gone.
  const other = await newPerson(browser, baseURL);
  const elsewhere = { name: 'Este jogo está aberto em outro lugar' };
  const useHere = other.getByRole('button', { name: 'Usar aqui' });
  const menu = other.getByRole('button', { name: 'Ações do dono do jogo' });

  await signIn(other, 'Renato');
  await other.goto(url);
  await expect(useHere.or(menu)).toBeVisible();

  if (await useHere.isVisible()) {
    await useHere.click();
  }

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
