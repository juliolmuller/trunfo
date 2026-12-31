import { type Browser, expect, type Page, test } from '@playwright/test';

import {
  addGuest,
  chooseOwnerAction,
  closePeople,
  createMatch,
  dealHand,
  expectOpenTab,
  expectTotals,
  newPerson,
  openTab,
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

/**
 * A match with Renato, the owner; Acácio, on his own phone; and Teca, a guest,
 * in this order at the table.
 */
async function seatFamily(
  renato: Page,
  browser: Browser,
  baseURL: string | undefined,
  name: string,
): Promise<Page> {
  await signIn(renato, 'Renato');
  await createMatch(renato, name);

  const acacio = await newPerson(browser, baseURL);

  await signIn(acacio, 'Acácio');
  await acacio.goto(await qrCodeUrl(renato));
  await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toBeVisible();
  await addGuest(renato, 'Teca');

  return acacio;
}

async function removePlayer(owner: Page, name: string): Promise<void> {
  await owner.getByRole('button', { name: `Mais opções: ${name}` }).click();
  await owner.getByRole('menuitem', { name: 'Tirar da mesa' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Tirar da mesa' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);
}

test('a player leaves the table, comes back without the code and misses the podium if away at the end', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await seatFamily(renato, browser, baseURL, 'Vai e volta');

  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await playHand(renato, 1, {
    Renato: { bid: 0, tricksWon: 0 },
    Acácio: { bid: 1, tricksWon: 1 },
    Teca: { bid: 1, tricksWon: 0 },
  });

  await chooseOwnerAction(renato, 'Gerenciar jogadores');
  await removePlayer(renato, 'Acácio');
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();

  // He is off the scoreboard, unless whoever looks asks for who left.
  await openTab(acacio, 'Placar');
  await expect(scoreRow(acacio, 'Acácio')).toHaveCount(0);
  await acacio.getByRole('switch', { name: 'Incluir inativos' }).check();
  await expectTotals(acacio, { Renato: '0', Acácio: '+10', Teca: '−10' });
  await openTab(acacio, 'Histórico');
  await acacio.getByRole('link', { name: /Partida 1/ }).click();
  await expect(acacio.getByRole('row').filter({ hasText: 'Acácio' }).first()).toBeVisible();

  // The match stays among his own. Loading the page anew also forgets the code
  // he came with.
  await acacio.goto('/');
  await expect(acacio.getByRole('link', { name: /Vai e volta/ })).toBeVisible();
  await expect(acacio.getByRole('region', { name: 'Outros jogos em andamento' })).toHaveCount(0);

  // The next hand is dealt without him.
  await openTab(renato, 'Mesa');
  await dealHand(renato, 2);
  await expect(renato.getByRole('list', { name: 'Palpites' }).getByRole('listitem')).toHaveCount(2);
  await recordFor(renato, 'Palpites', 'Teca', 'Registrar palpite', 1);
  await recordFor(renato, 'Palpites', 'Renato', 'Registrar palpite', 1);
  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await renato.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(renato, 'Resultados', 'Teca', 'Registrar resultado', 1);
  await recordFor(renato, 'Resultados', 'Renato', 'Registrar resultado', 1);
  await renato.getByRole('button', { name: 'Encerrar a partida' }).click();

  // Once the table reopens, he takes his seat back by himself, without the code.
  await chooseOwnerAction(renato, 'Gerenciar jogadores');
  await acacio.getByRole('link', { name: /Vai e volta/ }).click();
  await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(acacio.getByText('Você está no jogo!')).toBeVisible();
  await expect(
    renato.getByRole('list', { name: 'Jogadores na mesa' }).getByRole('listitem'),
  ).toContainText(['Renato', 'Acácio', 'Teca']);
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await openTab(renato, 'Placar');
  await expectTotals(renato, { Renato: '+10', Acácio: '+10', Teca: '0' });

  // Away when the match closes, he is not on the podium.
  await chooseOwnerAction(renato, 'Gerenciar jogadores');
  await removePlayer(renato, 'Acácio');
  await chooseOwnerAction(renato, 'Encerrar o jogo');
  await renato.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();

  for (const person of [renato, acacio]) {
    await openTab(person, 'Placar');
    await expect(person.getByText('Renato venceu com +10 pontos')).toBeVisible();
    await expect(person.getByRole('list', { name: 'Pódio' }).getByRole('listitem')).toHaveText([
      /Renato/,
      /Teca/,
    ]);
  }
});

test('a player removed before any hand was closed is forgotten by the match', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await seatFamily(renato, browser, baseURL, 'Desistência');

  await removePlayer(renato, 'Acácio');
  await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toHaveCount(0);
  await expect(acacio.getByRole('button', { name: 'Entrar no jogo' })).toBeVisible();
  await expect(acacio.getByLabel('Código do jogo')).toHaveCount(0);
  await acacio.goto('/');
  await expect(acacio.getByText('Nenhum jogo por aqui ainda')).toBeVisible();
});

test('the owner cancels a hand in any phase, and nothing of it is kept', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  const acacio = await seatFamily(renato, browser, baseURL, 'Mão errada');
  const cancelHand = async (): Promise<void> => {
    await renato.getByRole('button', { name: 'Mais opções', exact: true }).click();
    await renato.getByRole('menuitem', { name: 'Cancelar esta partida' }).click();
    await renato.getByRole('dialog').getByRole('button', { name: 'Cancelar partida' }).click();
    await expect(renato.getByRole('button', { name: 'Dar as cartas' })).toBeVisible();

    // The table waits for the same hand again, without going to the scoreboard.
    await expect(acacio.getByText('Aguardando o dono do jogo dar as cartas.')).toBeVisible();
    await expectOpenTab(acacio, 'Mesa');
  };

  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(renato, 1);

  // The first deal fixes the rules.
  await chooseOwnerAction(renato, 'Configurações');
  await expect(renato.getByText(/as regras ficam como estão/)).toBeVisible();
  await renato.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await recordFor(renato, 'Palpites', 'Renato', 'Registrar palpite', 1);

  // While bidding. With no hand left, the rules can change again.
  await cancelHand();
  await expect(renato.getByRole('heading', { name: 'Primeira partida' })).toBeVisible();
  await chooseOwnerAction(renato, 'Configurações');
  await renato.getByRole('radio', { name: /^Soma não pode ser igual/ }).check();
  await renato.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();

  await playHand(renato, 1, {
    Renato: { bid: 1, tricksWon: 1 },
    Acácio: { bid: 0, tricksWon: 0 },
    Teca: { bid: 1, tricksWon: 0 },
  });
  await openTab(renato, 'Mesa');
  await openTab(acacio, 'Mesa');

  // While the cards are played.
  await dealHand(renato, 2);
  await expect(acacio.getByRole('img', { name: 'Renato ainda não palpitou' })).toBeVisible();

  for (const name of ['Acácio', 'Teca', 'Renato']) {
    await recordFor(renato, 'Palpites', name, 'Registrar palpite', 1);
  }

  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await expect(acacio.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();
  await cancelHand();
  await expect(renato.getByText('Partida 2', { exact: true })).toBeVisible();

  // While the results come in.
  await dealHand(renato, 2);
  await expect(renato.getByRole('img', { name: 'Nenhum palpite ainda' })).toBeVisible();

  for (const name of ['Acácio', 'Teca', 'Renato']) {
    await recordFor(renato, 'Palpites', name, 'Registrar palpite', 1);
  }

  await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
  await renato.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(renato, 'Resultados', 'Teca', 'Registrar resultado', 2);
  await cancelHand();
  await expect(renato.getByText('Partida 2', { exact: true })).toBeVisible();

  for (const person of [renato, acacio]) {
    await openTab(person, 'Placar');
    await expectTotals(person, { Renato: '+10', Acácio: '0', Teca: '−10' });
    await openTab(person, 'Histórico');
    await expect(person.getByRole('link', { name: /^Partida \d/ })).toHaveCount(1);
  }
});
