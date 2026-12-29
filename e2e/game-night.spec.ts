import { expect, test } from '@playwright/test';

import {
  addGuest,
  closePeople,
  createMatch,
  dealHand,
  expectOpenTab,
  expectTotals,
  leaveHand,
  newPerson,
  openTab,
  pick,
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
 * The main journey: a whole match, from its creation to the podium, seen at the
 * same time by the owner, a player, a signed-in user who joins halfway and a
 * visitor without an account. What each one sees changes with the status, so
 * every step checks the other screens too.
 */
test('a family plays a whole match while others follow it, from the first player to the podium', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  // Four phones and two hands take about three times as long as the other journeys.
  test.setTimeout(180_000);

  const name = 'Noite de jogo';
  const acacio = await newPerson(browser, baseURL);
  const kevin = await newPerson(browser, baseURL);
  const victor = await newPerson(browser, baseURL);
  const outsiders = [kevin, victor];

  await signIn(renato, 'Renato');
  await signIn(acacio, 'Acácio');
  await signIn(kevin, 'Kevin');

  let url = '';
  let code = '';

  await test.step('Renato creates the match and plays in it', async () => {
    url = await createMatch(renato, name, { rule: 'Soma não pode ser igual', zeroBidPoints: 5 });
    code = await renato.getByLabel('Código do jogo').innerText();

    await expect(renato.getByRole('img', { name: 'QR Code com o link do jogo' })).toBeVisible();
    await expect(renato.getByText('Falta 1 jogador para começar.')).toBeVisible();
    await expect(renato.getByRole('button', { name: 'Começar o jogo' })).toBeDisabled();

    // Nobody else finds it yet.
    for (const person of [acacio, kevin]) {
      await expect(person.getByText('Nenhum jogo por aqui ainda')).toBeVisible();
      await expect(person.getByRole('link', { name: new RegExp(name) })).toHaveCount(0);
    }
  });

  await test.step('Acácio joins with the code and Renato adds Teca', async () => {
    await acacio.getByRole('textbox', { name: 'Entrar com o código do jogo' }).fill(code);
    await acacio.getByRole('button', { name: 'Abrir o jogo' }).click();
    await acacio.getByRole('button', { name: 'Entrar no jogo' }).click();
    await expect(acacio.getByText('Você está no jogo!')).toBeVisible();
    await expect(acacio.getByLabel('Código do jogo')).toHaveText(code);
    await expect(acacio.getByRole('img', { name: 'QR Code com o link do jogo' })).toBeVisible();

    // Acácio sits down before Teca, so the seat order is fixed.
    await expect(renato.getByRole('listitem').filter({ hasText: 'Acácio' })).toBeVisible();
    await addGuest(renato, 'Teca');
    await expect(renato.getByRole('button', { name: 'Começar o jogo' })).toBeEnabled();

    for (const person of outsiders) {
      await person.goto(url);

      for (const player of ['Renato', 'Acácio', 'Teca']) {
        await expect(person.getByRole('listitem').filter({ hasText: player })).toBeVisible();
      }

      await expect(person.getByLabel('Código do jogo')).toHaveCount(0);
      await expect(person.getByRole('img', { name: 'QR Code com o link do jogo' })).toHaveCount(0);
    }

    await expect(kevin.getByRole('button', { name: 'Entrar no jogo' })).toBeVisible();
    await expect(victor.getByRole('button', { name: 'Entrar com Google' }).first()).toBeVisible();
    await expect(victor.getByRole('button', { name: 'Entrar no jogo' })).toHaveCount(0);
  });

  await test.step('Renato starts the match', async () => {
    await renato.getByRole('button', { name: 'Começar o jogo' }).click();
    await expect(renato.getByRole('heading', { name: 'Primeira partida' })).toBeVisible();
    await expect(renato.getByText('1 carta · quem abre: Renato')).toBeVisible();
    await expect(acacio.getByText('Aguardando o dono do jogo dar as cartas.')).toBeVisible();

    for (const person of outsiders) {
      await expectTotals(person, { Renato: '0', Acácio: '0', Teca: '0' });
      await expect(person.getByRole('button', { name: 'Entrar no jogo' })).toHaveCount(0);
      await expect(person.getByRole('tab')).toHaveCount(0);
    }

    // The code no longer opens the match, but now Kevin finds it on his home page.
    await kevin.goto('/');
    await kevin.getByRole('textbox', { name: 'Entrar com o código do jogo' }).fill(code);
    await kevin.getByRole('button', { name: 'Abrir o jogo' }).click();
    await expect(kevin.getByText('Esse jogo não está recebendo jogadores agora.')).toBeVisible();
    await kevin
      .getByRole('region', { name: 'Outros jogos em andamento' })
      .getByRole('link', { name: new RegExp(name) })
      .click();
    await expect(kevin).toHaveURL(url);
  });

  await test.step('Renato deals 2 cards', async () => {
    await dealHand(renato, 2);
    await expect(renato.getByText('Sua vez de palpitar!').first()).toBeVisible();
    await expect(acacio.getByText('Vez de Renato', { exact: true })).toBeVisible();
    await expect(acacio.getByRole('radiogroup')).toHaveCount(0);

    for (const person of outsiders) {
      await expect(person.getByRole('img', { name: 'Renato ainda não palpitou' })).toBeVisible();
      await expect(person.getByText(/^(Vez de|Na vez)/)).toHaveCount(0);
    }
  });

  await test.step('the bids come in turn, and the last one cannot make the sum equal', async () => {
    await pick(renato, 'Quantas rodadas você vai fazer?', 1);
    await renato.getByRole('button', { name: 'Confirmar palpite' }).click();

    for (const person of outsiders) {
      await expect(person.getByText('Coletando palpites')).toBeVisible();
      await expect(person.getByRole('img', { name: 'Palpite de Renato: 1' })).toBeVisible();
      await expect(person.getByRole('img', { name: 'Soma dos palpites: 1 de 2' })).toBeVisible();
    }

    await expect(acacio.getByText('Sua vez de palpitar!').first()).toBeVisible();
    await pick(acacio, 'Quantas rodadas você vai fazer?', 0);
    await acacio.getByRole('button', { name: 'Confirmar palpite' }).click();

    // Once placed, only the owner can change it.
    await expect(acacio.getByText('Vez de Teca', { exact: true })).toBeVisible();
    await expect(acacio.getByRole('radiogroup')).toHaveCount(0);
    await expect(acacio.getByRole('button', { name: /^Registrar palpite/ })).toHaveCount(0);

    await expect(
      renato
        .getByRole('radiogroup', { name: 'Quantas rodadas Teca vai fazer?' })
        .getByRole('radio', { name: '1', exact: true }),
    ).toBeDisabled();
    await pick(renato, 'Quantas rodadas Teca vai fazer?', 2);
    await renato.getByRole('button', { name: 'Confirmar palpite' }).click();

    for (const person of outsiders) {
      await expect(person.getByRole('img', { name: 'Soma dos palpites: 3 de 2' })).toBeVisible();
    }
  });

  await test.step('Renato starts the tricks and sets the trump color', async () => {
    await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
    // The dialog would close with the phase it was opened in.
    await expect(renato.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();
    await renato.getByRole('button', { name: 'Definir cor-trunfo' }).click();
    await renato.getByRole('dialog').getByRole('button', { name: 'Azul' }).click();
    await renato.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
    await expect(renato.getByRole('button', { name: 'Mudar cor-trunfo: Azul' })).toBeVisible();
    await expect(renato.getByRole('button', { name: 'Coletar resultados' })).toBeVisible();

    for (const person of [acacio, ...outsiders]) {
      await expect(person.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();
      await expect(person.getByRole('img', { name: 'Palpite de Teca: 2' })).toBeVisible();
      await expect(person.getByText('Cor-trunfo: Azul').last()).toBeVisible();
      await expect(person.getByRole('button', { name: /cor-trunfo/i })).toHaveCount(0);
      await expect(person.getByRole('button', { name: 'Coletar resultados' })).toHaveCount(0);
    }
  });

  await test.step('a wrong result keeps the hand open until Renato corrects it', async () => {
    await renato.getByRole('button', { name: 'Coletar resultados' }).click();
    await pick(acacio, 'Quantas rodadas você fez?', 1);
    await acacio.getByRole('button', { name: 'Confirmar resultado' }).click();
    await expect(acacio.getByRole('img', { name: 'Acácio: palpitou 0, fez 1' })).toBeVisible();
    await expect(acacio.getByRole('radiogroup')).toHaveCount(0);

    await pick(renato, 'Quantas rodadas você fez?', 1);
    await renato.getByRole('button', { name: 'Confirmar resultado' }).click();
    await pick(renato, 'Quantas rodadas Teca fez?', 1);
    await renato.getByRole('button', { name: 'Confirmar resultado' }).click();
    await expect(renato.getByText(/somam 3, mas a partida teve 2/)).toBeVisible();
    await expect(renato.getByRole('button', { name: 'Encerrar a partida' })).toBeDisabled();

    // Who is not at the table sees no result until the hand is closed.
    for (const person of outsiders) {
      await expect(person.getByText('Coletando resultados')).toBeVisible();
      await expect(person.getByRole('list', { name: 'Resultados' })).toHaveCount(0);
      await expectTotals(person, { Renato: '0', Acácio: '0', Teca: '0' });
    }

    await recordFor(renato, 'Resultados', 'Acácio', 'Registrar resultado', 0);
    await expect(acacio.getByRole('img', { name: 'Acácio: palpitou 0, fez 0' })).toBeVisible();
  });

  await test.step('Renato closes the hand and everyone sees the scores', async () => {
    await renato.getByRole('button', { name: 'Encerrar a partida' }).click();

    for (const person of [renato, acacio]) {
      await expectOpenTab(person, 'Placar');
    }

    for (const person of [renato, acacio, ...outsiders]) {
      await expectTotals(person, { Renato: '+10', Acácio: '+5', Teca: '−10' });
    }

    for (const person of outsiders) {
      await openTab(person, 'Histórico');
      await expect(person.getByRole('link', { name: /Partida 1/ })).toBeVisible();
    }
  });

  await test.step('Renato reopens the table and Kevin joins with −10 points', async () => {
    await renato.getByRole('button', { name: 'Ações do dono do jogo' }).click();
    await renato.getByRole('menuitem', { name: 'Gerenciar jogadores' }).click();
    await expect(renato.getByRole('heading', { name: 'Recebendo jogadores' })).toBeVisible();

    for (const person of [acacio, ...outsiders]) {
      await openTab(person, 'Mesa');
    }

    await kevin.getByRole('button', { name: 'Entrar no jogo' }).click();
    await kevin.getByRole('dialog').getByRole('textbox', { name: 'Código do jogo' }).fill(code);
    await kevin.getByRole('dialog').getByRole('button', { name: 'Entrar no jogo' }).click();
    await expect(kevin.getByText('Você está no jogo!')).toBeVisible();

    for (const person of [acacio, victor]) {
      await expect(person.getByRole('listitem').filter({ hasText: 'Kevin' })).toBeVisible();
    }

    await renato.getByRole('button', { name: 'Mais opções: Kevin' }).click();
    await renato.getByRole('menuitem', { name: 'Ajustar pontuação inicial' }).click();
    await renato.getByRole('spinbutton', { name: 'Pontuação inicial' }).fill('-10');
    await renato.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
    await expect(renato.getByRole('listitem').filter({ hasText: 'Kevin' })).toContainText(
      'Entrou no meio com −10 pontos',
    );
    await renato.getByRole('button', { name: 'Começar o jogo' }).click();
    await expectTotals(victor, { Renato: '+10', Acácio: '+5', Teca: '−10', Kevin: '−10' });
  });

  await test.step('the second hand leaves Renato and Acácio tied', async () => {
    // Acácio opens it, so Renato bids last.
    await dealHand(renato, 3);
    await pick(acacio, 'Quantas rodadas você vai fazer?', 1);
    await acacio.getByRole('button', { name: 'Confirmar palpite' }).click();
    await pick(renato, 'Quantas rodadas Teca vai fazer?', 1);
    await renato.getByRole('button', { name: 'Confirmar palpite' }).click();
    await pick(kevin, 'Quantas rodadas você vai fazer?', 0);
    await kevin.getByRole('button', { name: 'Confirmar palpite' }).click();
    await expect(
      renato
        .getByRole('radiogroup', { name: 'Quantas rodadas você vai fazer?' })
        .getByRole('radio', { name: '1', exact: true }),
    ).toBeDisabled();
    await pick(renato, 'Quantas rodadas você vai fazer?', 0);
    await renato.getByRole('button', { name: 'Confirmar palpite' }).click();
    await renato.getByRole('button', { name: 'Começar as rodadas' }).click();
    await renato.getByRole('button', { name: 'Coletar resultados' }).click();

    for (const [person, tricksWon] of [
      [acacio, 1],
      [kevin, 0],
    ] as const) {
      await pick(person, 'Quantas rodadas você fez?', tricksWon);
      await person.getByRole('button', { name: 'Confirmar resultado' }).click();
    }

    await recordFor(renato, 'Resultados', 'Teca', 'Registrar resultado', 2);
    await recordFor(renato, 'Resultados', 'Renato', 'Registrar resultado', 0);
    await renato.getByRole('button', { name: 'Encerrar a partida' }).click();

    for (const person of [renato, acacio, kevin, victor]) {
      await openTab(person, 'Placar');
      await expectTotals(person, { Renato: '+15', Acácio: '+15', Kevin: '−5', Teca: '−20' });

      // Tied on every tiebreaker, they share the first place.
      for (const player of ['Renato', 'Acácio']) {
        await expect(scoreRow(person, player).getByRole('cell').first()).toHaveText('1');
      }
    }
  });

  await test.step('Renato corrects the first hand, and the scores change at once', async () => {
    await openTab(renato, 'Histórico');
    await renato.getByRole('link', { name: /Partida 1/ }).click();
    await renato.getByRole('button', { name: 'Corrigir' }).click();

    const dialog = renato.getByRole('dialog');

    // In the order of the table: Renato, Acácio, Teca.
    for (const [seat, tricksWon] of [
      [1, '1'],
      [2, '0'],
    ] as const) {
      await dialog.getByRole('combobox', { name: 'Fez' }).nth(seat).click();
      await renato.getByRole('option', { name: tricksWon, exact: true }).click();
    }

    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog).toBeHidden();
    await leaveHand(renato);
    await openTab(renato, 'Placar');

    for (const person of [renato, acacio, kevin, victor]) {
      await expectTotals(person, { Renato: '+15', Acácio: '0', Kevin: '−5', Teca: '−30' });
    }

    await openTab(acacio, 'Histórico');
    await acacio.getByRole('link', { name: /Partida 1/ }).click();
    await expect(acacio.getByRole('heading', { level: 1, name: 'Partida 1' })).toBeVisible();
    await expect(acacio.getByRole('button', { name: 'Corrigir' })).toHaveCount(0);
    await leaveHand(acacio);
  });

  await test.step('Renato closes the match and everyone sees the podium', async () => {
    await renato.getByRole('button', { name: 'Ações do dono do jogo' }).click();
    await renato.getByRole('menuitem', { name: 'Encerrar o jogo' }).click();
    await renato.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();

    for (const person of [renato, acacio, kevin, victor]) {
      await expect(
        person.getByText('Jogo encerrado. O placar fica disponível só para consulta.'),
      ).toBeVisible();
      // The scoreboard comes below the podium, and there is no table anymore.
      await openTab(person, 'Placar');
      await expect(person.getByRole('tab', { name: 'Mesa' })).toHaveCount(0);
      await expect(person.getByRole('complementary')).toHaveCount(0);
      await expectTotals(person, { Renato: '+15', Acácio: '0', Kevin: '−5' });
      await expect(person.getByText('Renato venceu com +15 pontos')).toBeVisible();
      await expect(person.getByRole('list', { name: 'Pódio' }).getByRole('listitem')).toHaveText([
        /Renato1º\+15 pontos/,
        /Acácio2º0 pontos/,
        /Kevin3º−5 pontos/,
      ]);
    }

    // The owner can only hand the match over, or delete it, now.
    await renato.getByRole('button', { name: 'Ações do dono do jogo' }).click();
    await expect(renato.getByRole('menuitem')).toHaveText(['Passar a posse', 'Excluir o jogo']);

    // The link stays open to anyone.
    await victor.reload();
    await expect(victor.getByText('Renato venceu com +15 pontos')).toBeVisible();
  });
});
