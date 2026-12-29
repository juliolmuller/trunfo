import { expect, type Page, test } from '@playwright/test';

import {
  addGuest,
  chooseOwnerAction,
  closePeople,
  createMatch,
  dealHand,
  expectTotals,
  leaveHand,
  newPerson,
  openTab,
  pick,
  playHand,
  qrCodeUrl,
  recordFor,
  resetEmulators,
  scoreRow,
  signIn,
} from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test.afterEach(async () => {
  await closePeople();
});

async function giveTurn(owner: Page, name: string): Promise<void> {
  await owner.getByRole('button', { name: `Mais opções: ${name}` }).click();
  await owner.getByRole('menuitem', { name: 'Dar a vez' }).click();
}

test('the owner gives the turn again to change complete bids, and corrects a past hand', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  await signIn(renato, 'Renato');
  await createMatch(renato, 'Troca-troca', { rule: 'Soma deve ser igual' });

  const acacio = await newPerson(browser, baseURL);

  await signIn(acacio, 'Acácio');
  await acacio.goto(await qrCodeUrl(renato));
  await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toBeVisible();
  await addGuest(renato, 'Teca');
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();

  await dealHand(renato, 2);
  await pick(renato, 'Quantas rodadas você vai fazer?', 1);
  await renato.getByRole('button', { name: 'Confirmar palpite' }).click();
  await pick(acacio, 'Quantas rodadas você vai fazer?', 0);
  await acacio.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(renato.getByRole('img', { name: 'Palpite de Teca: 1' })).toBeVisible();

  // Acácio's bid is cleared, but with the others in place he can only repeat it.
  await giveTurn(renato, 'Acácio');
  await expect(acacio.getByRole('img', { name: 'Acácio ainda não palpitou' })).toBeVisible();
  await expect(acacio.getByText('Pela regra, seu palpite tem que ser 0.')).toBeVisible();

  // With the turn given to Renato too, the two of them can swap their bids.
  await giveTurn(renato, 'Renato');
  await expect(acacio.getByText('Vez de Renato', { exact: true })).toBeVisible();
  await pick(renato, 'Quantas rodadas você vai fazer?', 0);
  await renato.getByRole('button', { name: 'Confirmar palpite' }).click();

  for (const person of [renato, acacio]) {
    await expect(person.getByRole('img', { name: 'Palpite de Renato: 0' })).toBeVisible();
    await expect(person.getByRole('img', { name: 'Palpite de Acácio: 1' })).toBeVisible();
    await expect(person.getByText('Todos palpitaram.', { exact: true }).first()).toBeVisible();
  }

  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await renato.getByRole('button', { name: 'Coletar resultados' }).click();

  for (const [name, tricksWon] of [
    ['Renato', 0],
    ['Acácio', 1],
    ['Teca', 1],
  ] as const) {
    await recordFor(renato, 'Resultados', name, 'Registrar resultado', tricksWon);
  }

  await renato.getByRole('button', { name: 'Encerrar a partida' }).click();

  // Acácio looks at his own page while Renato corrects the hand.
  await openTab(acacio, 'Placar');
  await scoreRow(acacio, 'Acácio').getByRole('link', { name: 'Acácio' }).click();
  await expect(acacio.getByText(/^1º lugar · \+10 pontos$/)).toBeVisible();

  await openTab(renato, 'Histórico');
  await renato.getByRole('link', { name: /Partida 1/ }).click();
  await renato.getByRole('button', { name: 'Corrigir' }).click();

  const dialog = renato.getByRole('dialog');

  // In the order of the table: Renato, Acácio, Teca.
  for (const [seat, tricksWon] of [
    [1, '0'],
    [2, '2'],
  ] as const) {
    await dialog.getByRole('combobox', { name: 'Fez' }).nth(seat).click();
    await renato.getByRole('option', { name: tricksWon, exact: true }).click();
  }

  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(acacio.getByText('3º lugar · −10 pontos', { exact: true })).toBeVisible();
  await leaveHand(renato);
  await openTab(renato, 'Placar');
  await expectTotals(renato, { Renato: '0', Acácio: '−10', Teca: '−10' });
});

test('everyone follows the owner back a phase, and a match closed halfway counts only the closed hands', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  await signIn(renato, 'Renato');

  const url = await createMatch(renato, 'Vai e vem');
  const acacio = await newPerson(browser, baseURL);
  const victor = await newPerson(browser, baseURL);

  await signIn(acacio, 'Acácio');
  await acacio.goto(await qrCodeUrl(renato));
  await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toBeVisible();
  await victor.goto(url);

  const offersNoWayBack = async (): Promise<void> => {
    await renato.getByRole('button', { name: 'Ações do dono do jogo' }).click();
    await expect(renato.getByRole('menuitem', { name: 'Encerrar o jogo' })).toBeVisible();
    await expect(
      renato.getByRole('menuitem', { name: /^(Corrigir palpites|Retomar partida)$/ }),
    ).toHaveCount(0);
    await renato.keyboard.press('Escape');
    await expect(renato.getByRole('menu')).toHaveCount(0);
  };

  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await offersNoWayBack();
  await playHand(renato, 1, {
    Renato: { bid: 1, tricksWon: 1 },
    Acácio: { bid: 0, tricksWon: 0 },
  });

  await openTab(renato, 'Mesa');
  await openTab(acacio, 'Mesa');
  await dealHand(renato, 2);
  await offersNoWayBack();
  await recordFor(renato, 'Palpites', 'Acácio', 'Registrar palpite', 2);
  await recordFor(renato, 'Palpites', 'Renato', 'Registrar palpite', 1);
  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await openTab(victor, 'Mesa');

  // Back to the bids, which are all still there.
  await expect(victor.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();
  await chooseOwnerAction(renato, 'Corrigir palpites');

  for (const person of [acacio, victor]) {
    await expect(person.getByRole('heading', { name: 'Palpites' })).toBeVisible();
    await expect(person.getByRole('img', { name: 'Palpite de Acácio: 2' })).toBeVisible();
    await expect(person.getByRole('img', { name: 'Palpite de Renato: 1' })).toBeVisible();
  }

  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await renato.getByRole('button', { name: 'Coletar resultados' }).click();
  await pick(acacio, 'Quantas rodadas você fez?', 2);
  await acacio.getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect(renato.getByRole('img', { name: 'Acácio: palpitou 2, fez 2' })).toBeVisible();

  // Who only watches has no table to see while the results come in.
  await expect(victor.getByText('Coletando resultados', { exact: true })).toBeVisible();
  await expect(victor.getByRole('tab', { name: 'Mesa' })).toHaveCount(0);

  // Back to the tricks, and the result Acácio reported is kept.
  await chooseOwnerAction(renato, 'Retomar partida');

  for (const person of [acacio, victor]) {
    await openTab(person, 'Mesa');
    await expect(person.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();
    await expect(person.getByRole('img', { name: 'Palpite de Acácio: 2' })).toBeVisible();
  }

  await renato.getByRole('button', { name: 'Coletar resultados' }).click();
  await expect(acacio.getByRole('img', { name: 'Acácio: palpitou 2, fez 2' })).toBeVisible();
  await expect(acacio.getByRole('radiogroup')).toHaveCount(0);

  // The match ends there: the open hand counts for nothing.
  await chooseOwnerAction(renato, 'Encerrar o jogo');
  await expect(renato.getByRole('dialog')).toContainText(
    'A partida 2 ainda não terminou e não vai contar no placar.',
  );
  await renato.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();

  for (const person of [renato, acacio, victor]) {
    await openTab(person, 'Mesa');
    await expect(person.getByText('Renato venceu com +10 pontos')).toBeVisible();
    await openTab(person, 'Placar');
    await expectTotals(person, { Renato: '+10', Acácio: '0' });
    await openTab(person, 'Histórico');
    await expect(person.getByRole('link', { name: /^Partida \d/ })).toHaveCount(1);
  }
});
