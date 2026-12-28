import { expect, test } from '@playwright/test';

import {
  addGuest,
  closePeople,
  createMatch,
  dealHand,
  expectTotals,
  newPerson,
  openTab,
  pick,
  qrCodeUrl,
  recordFor,
  resetEmulators,
  signIn,
} from './support';

/**
 * What each setting changes in a match. The other bid sum rule, and a hit zero
 * bid that scores, are in the main journey (`game-night.spec.ts`).
 */
test.beforeEach(async () => {
  await resetEmulators();
});

test.afterEach(async () => {
  await closePeople();
});

test('when the bids must add up to the tricks, the app fills in the ones that have no choice', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  await signIn(renato, 'Renato');
  await createMatch(renato, 'Soma certa', { rule: 'Soma deve ser igual' });

  const acacio = await newPerson(browser, baseURL);

  await signIn(acacio, 'Acácio');
  await acacio.goto(await qrCodeUrl(renato));
  await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toBeVisible();
  await addGuest(renato, 'Teca');
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();

  // With 1 and 0 in a hand of 2, Teca can only bid 1, and nobody is asked for it.
  await dealHand(renato, 2);
  await pick(renato, 'Quantas rodadas você vai fazer?', 1);
  await renato.getByRole('button', { name: 'Confirmar palpite' }).click();
  await pick(acacio, 'Quantas rodadas você vai fazer?', 0);
  await acacio.getByRole('button', { name: 'Confirmar palpite' }).click();

  for (const person of [renato, acacio]) {
    await expect(person.getByText('Todos palpitaram.', { exact: true }).first()).toBeVisible();
    await expect(person.getByRole('img', { name: 'Palpite de Teca: 1' })).toBeVisible();
    await expect(person.getByRole('radiogroup')).toHaveCount(0);
  }

  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await renato.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(renato, 'Resultados', 'Renato', 'Registrar resultado', 1);
  await recordFor(renato, 'Resultados', 'Acácio', 'Registrar resultado', 0);
  await recordFor(renato, 'Resultados', 'Teca', 'Registrar resultado', 1);
  await renato.getByRole('button', { name: 'Encerrar a partida' }).click();

  // Hitting a zero bid is worth nothing in this match.
  await openTab(renato, 'Placar');
  await expectTotals(renato, { Renato: '+10', Acácio: '0', Teca: '+10' });

  // Renato takes every trick of the next hand, so the others are left with 0.
  await openTab(renato, 'Mesa');
  await openTab(acacio, 'Mesa');
  await dealHand(renato, 2, 'Renato');
  await expect(acacio.getByText('Vez de Renato', { exact: true })).toBeVisible();
  await pick(renato, 'Quantas rodadas você vai fazer?', 2);
  await renato.getByRole('button', { name: 'Confirmar palpite' }).click();

  // It never gets to be Acácio's turn.
  await expect(acacio.getByText('Todos palpitaram.', { exact: true }).first()).toBeVisible();
  await expect(acacio.getByRole('radiogroup')).toHaveCount(0);

  for (const name of ['Acácio', 'Teca']) {
    await expect(acacio.getByRole('img', { name: `Palpite de ${name}: 0` })).toBeVisible();
  }

  await expect(renato.getByRole('button', { name: 'Começar as rodadas' })).toBeEnabled();
});

test('without a bid sum rule any sum plays, and a hit zero bid can cost points', async ({
  page,
}) => {
  await signIn(page, 'Renato');
  await createMatch(page, 'Clássico', { rule: 'Livre', zeroBidPoints: -10 });
  await addGuest(page, 'Acácio');
  await addGuest(page, 'Teca');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();

  await dealHand(page, 2);
  await pick(page, 'Quantas rodadas você vai fazer?', 1);
  await page.getByRole('button', { name: 'Confirmar palpite' }).click();
  await pick(page, 'Quantas rodadas Acácio vai fazer?', 0);
  await page.getByRole('button', { name: 'Confirmar palpite' }).click();

  // The last one may bid anything, even what makes the sum equal.
  const lastBid = page.getByRole('radiogroup', { name: 'Quantas rodadas Teca vai fazer?' });

  await expect(lastBid.getByRole('radio')).toHaveCount(3);

  for (const bid of await lastBid.getByRole('radio').all()) {
    await expect(bid).toBeEnabled();
  }

  await pick(page, 'Quantas rodadas Teca vai fazer?', 1);
  await page.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(page.getByRole('img', { name: 'Soma dos palpites: 2 de 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Renato', 'Registrar resultado', 1);
  await recordFor(page, 'Resultados', 'Acácio', 'Registrar resultado', 0);
  await recordFor(page, 'Resultados', 'Teca', 'Registrar resultado', 1);
  await page.getByRole('button', { name: 'Encerrar a partida' }).click();
  await openTab(page, 'Placar');
  await expectTotals(page, { Renato: '+10', Acácio: '−10', Teca: '+10' });

  // A sum below the number of tricks plays too.
  await openTab(page, 'Mesa');
  await dealHand(page, 3);

  for (const name of ['Acácio', 'Teca']) {
    await pick(page, `Quantas rodadas ${name} vai fazer?`, 0);
    await page.getByRole('button', { name: 'Confirmar palpite' }).click();
  }

  await pick(page, 'Quantas rodadas você vai fazer?', 1);
  await page.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(page.getByRole('img', { name: 'Soma dos palpites: 1 de 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Acácio', 'Registrar resultado', 0);
  await recordFor(page, 'Resultados', 'Teca', 'Registrar resultado', 2);
  await recordFor(page, 'Resultados', 'Renato', 'Registrar resultado', 1);
  await page.getByRole('button', { name: 'Encerrar a partida' }).click();
  await openTab(page, 'Placar');
  await expectTotals(page, { Renato: '+20', Acácio: '−20', Teca: '−10' });
});
