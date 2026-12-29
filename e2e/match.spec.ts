import { expect, type Page, test } from '@playwright/test';

import {
  addGuest,
  chooseOwnerAction,
  closePeople,
  countInstances,
  createMatch,
  dealHand,
  expectOpenTab,
  expectTabsAtBottom,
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

test('the owner creates a match with its settings and adds guest players', async ({ page }) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Natal na casa da vó', {
    rule: 'Soma não pode ser igual',
    zeroBidPoints: -10,
  });

  await expect(page.getByText('Recebendo jogadores').first()).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Ana' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar o jogo' })).toBeDisabled();

  await addGuest(page, 'Vó Lurdes');
  await expect(page.getByRole('button', { name: 'Começar o jogo' })).toBeEnabled();

  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await page.getByRole('menuitem', { name: 'Configurações' }).click();
  await expect(page.getByRole('radio', { name: /^Soma não pode ser igual/ })).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Acertar zero pontua' })).toBeChecked();
  await expect(page.getByRole('slider', { name: /^Pontos por acertar zero/ })).toHaveAttribute(
    'aria-valuenow',
    '-10',
  );
});

test('the QR code of a match shows whole beside many players, where its card is narrowest', async ({
  page,
}) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Mesa cheia');

  for (const name of ['Bia', 'Caio', 'Davi', 'Edu', 'Fê']) {
    await addGuest(page, name);
  }

  // The width at which the welcome card and the players become two columns.
  await page.setViewportSize({ width: 900, height: 1000 });
  await expect(page.getByRole('img', { name: 'QR Code com o link do jogo' })).toBeInViewport({
    ratio: 1,
  });
});

test('the owner drags a player to another seat @desktop', async ({ page }) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Ceia de Natal');
  await addGuest(page, 'Bia');
  await addGuest(page, 'Caio');

  const table = page.getByRole('list', { name: 'Jogadores na mesa' });
  const names = (): Promise<string[]> =>
    table
      .getByRole('listitem')
      .evaluateAll((items) =>
        items.map((item) => item.textContent?.match(/Ana|Bia|Caio/)?.[0] ?? ''),
      );

  await expect.poll(names).toEqual(['Ana', 'Bia', 'Caio']);

  // Caio, dragged by the grip, from the last seat to the first.
  const grip = page.getByRole('button', { name: 'Mudar Caio de lugar na mesa' });
  const first = await table.getByRole('listitem').first().boundingBox();
  const from = await grip.boundingBox();

  if (!first || !from) {
    throw new Error('The players list is not on the screen.');
  }

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();

  for (let step = 1; step <= 10; step += 1) {
    const y = from.y + from.height / 2 + ((first.y - from.y) * step) / 10;

    await page.mouse.move(from.x + from.width / 2, y);
  }

  await page.mouse.up();
  await expect.poll(names).toEqual(['Caio', 'Ana', 'Bia']);
  // The lifted row is gone once it has settled into its new place.
  await expect(
    page.getByRole('button', { name: 'Mudar Caio de lugar na mesa', includeHidden: true }),
  ).toHaveCount(1);

  // With the keyboard: Ana, from the second seat to the last, once the first
  // move is saved.
  const anaGrip = page.getByRole('button', { name: 'Mudar Ana de lugar na mesa' });

  await expect(anaGrip).toBeEnabled();
  await anaGrip.focus();
  // Each step waits for what a screen reader hears, as a person would.
  await page.keyboard.press('Space');
  await expect(page.getByText('Ana na mão, no lugar 2.')).toBeAttached();
  // Waits for the lifted copy and a frame, so dnd-kit has finished measuring
  // the row; a key sent before that is ignored.
  await expect(
    page.getByRole('button', { name: 'Mudar Ana de lugar na mesa', includeHidden: true }),
  ).toHaveCount(2);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText('Ana vai para o lugar 3.')).toBeAttached();
  await page.keyboard.press('Space');
  await expect.poll(names).toEqual(['Caio', 'Bia', 'Ana']);

  // The new order was saved, not only shown.
  await expect(anaGrip).toBeEnabled();
  await page.reload();
  await expect.poll(names).toEqual(['Caio', 'Bia', 'Ana']);
});

test('the owner moves a player from the player menu without dragging', async ({ page }) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Ceia de Natal');
  await addGuest(page, 'Bia');
  await addGuest(page, 'Caio');

  const table = page.getByRole('list', { name: 'Jogadores na mesa' });
  const names = (): Promise<string[]> =>
    table
      .getByRole('listitem')
      .evaluateAll((items) =>
        items.map((item) => item.textContent?.match(/Ana|Bia|Caio/)?.[0] ?? ''),
      );

  await expect.poll(names).toEqual(['Ana', 'Bia', 'Caio']);

  await page.getByRole('button', { name: 'Mais opções: Caio' }).click();
  await page.getByRole('menuitem', { name: 'Mover para cima' }).click();
  await expect.poll(names).toEqual(['Ana', 'Caio', 'Bia']);

  // The new order was saved, not only shown.
  await expect(page.getByRole('button', { name: 'Mudar Caio de lugar na mesa' })).toBeEnabled();
  await page.reload();
  await expect.poll(names).toEqual(['Ana', 'Caio', 'Bia']);
});

test('the owner gives a guest an avatar, and spectators see it', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Avatares');

  await addGuest(page, 'Vó Lurdes');

  const spectator = await newPerson(browser, baseURL);

  await spectator.goto(url);
  await expect(spectator.getByRole('listitem').filter({ hasText: 'Vó Lurdes' })).toBeVisible();

  await page.getByRole('button', { name: 'Mais opções: Vó Lurdes' }).click();
  await page.getByRole('menuitem', { name: 'Mudar avatar' }).click();

  const dialog = page.getByRole('dialog', { name: 'Avatar de Vó Lurdes' });
  const chosen = dialog.getByRole('radio', { name: 'Avatar 3' });

  await dialog.getByRole('button', { name: 'Retratos' }).click();
  await chosen.click();

  const avatar = await chosen.locator('img').getAttribute('src');

  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  for (const viewer of [page, spectator]) {
    await expect(
      viewer.getByRole('listitem').filter({ hasText: 'Vó Lurdes' }).locator(`img[src="${avatar}"]`),
    ).toHaveCount(1);
  }

  await spectator.context().close();
});

test('a player who came by the link types the code to join, and only then sees it', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Domingo');
  const code = await page.getByLabel('Código do jogo').innerText();

  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');
  await bruno.goto(url);
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();

  const qrCode = bruno.getByRole('img', {
    name: 'QR Code com o link do jogo',
    includeHidden: true,
  });
  const dialog = bruno.getByRole('dialog', { name: 'Digite o código do jogo' });
  const field = dialog.getByRole('textbox', { name: 'Código do jogo' });

  await expect(field).toBeFocused();
  await expect(bruno.getByText(code)).toHaveCount(0);
  await expect(qrCode).toHaveCount(0);
  await field.fill('ABCDEF');
  await field.press('Enter');
  await expect(dialog.getByText('Esse não é o código deste jogo.', { exact: false })).toBeVisible();
  await field.fill(code.toLowerCase());
  await field.press('Enter');
  await expect(bruno.getByText('Você está no jogo!')).toBeVisible();
  await expect(bruno.getByText(code)).toBeVisible();
  await expect(qrCode).toBeVisible();

  // The owner sees the new player arrive, live.
  await expect(page.getByRole('listitem').filter({ hasText: 'Bruno' })).toBeVisible();

  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await expect(bruno.getByText('Aguardando o dono do jogo dar as cartas.')).toBeVisible();
  await expect(bruno.getByRole('button', { name: 'Entrar no jogo' })).toBeHidden();
});

test('a player who scans the QR code joins without typing, and the code leaves the address', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Domingo');
  const bruno = await newPerson(browser, baseURL);

  // He signs in only after opening the match, as someone new to the app does.
  await bruno.goto(await qrCodeUrl(page));
  await expect(bruno.getByRole('heading', { level: 1, name: 'Domingo' })).toBeVisible();
  await expect(bruno).toHaveURL(url);
  await bruno.waitForFunction(() => 'trunfoTest' in window);
  await bruno.evaluate(async () => window.trunfoTest.signIn('Bruno', 'bruno@example.com'));
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(bruno.getByText('Você está no jogo!')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Bruno' })).toBeVisible();
});

for (const { ownerPlays, start } of [
  { ownerPlays: true, start: 'with the owner at the table' },
  { ownerPlays: false, start: 'from an empty table' },
]) {
  test(`the title and the QR code stay in place as players arrive, ${start} @desktop`, async ({
    page,
  }) => {
    await signIn(page, 'Ana');
    await createMatch(page, 'Domingo', { ownerPlays });

    const title = page.getByRole('heading', { name: 'Recebendo jogadores' });
    const qrCode = page.getByRole('img', { name: 'QR Code com o link do jogo' });

    await expect(qrCode).toBeVisible();

    const before = [await title.boundingBox(), await qrCode.boundingBox()];

    for (const name of ['Bia', 'Caio', 'Duda', 'Edu', 'Fábio', 'Gabi']) {
      await addGuest(page, name);
    }

    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });

    expect([await title.boundingBox(), await qrCode.boundingBox()]).toEqual(before);
  });
}

test('a player opens a match by its code, only while it is accepting players', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Domingo');
  const code = await page.getByLabel('Código do jogo').innerText();

  expect(code).toMatch(/^[A-Z2-9]{6}$/);

  const bruno = await newPerson(browser, baseURL);
  const field = bruno.getByRole('textbox', { name: 'Entrar com o código do jogo' });

  await signIn(bruno, 'Bruno');
  await field.fill(code.toLowerCase());
  await field.press('Enter');
  await expect(bruno).toHaveURL(url);
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Bruno' })).toBeVisible();

  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await expect(bruno.getByText('Aguardando o dono do jogo dar as cartas.')).toBeVisible();

  // The match started: its code no longer opens it.
  await bruno.goto('/');
  await field.fill(code);
  await field.press('Enter');
  await expect(bruno.getByText('Esse jogo não está recebendo jogadores agora.')).toBeVisible();
  await expect(bruno).toHaveURL(new URL('/', url).href);
});

test('a full hand: bids in turn, the bid sum rule, results and scores for everyone @desktop', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  await createMatch(page, 'Noite de sexta', { rule: 'Soma não pode ser igual' });

  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');
  await bruno.goto(await qrCodeUrl(page));
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  // Wait for Bruno's seat before adding the guest, so the seat order is fixed.
  await expect(page.getByRole('listitem').filter({ hasText: 'Bruno' })).toBeVisible();
  await addGuest(page, 'Vó Lurdes');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();

  // Ana deals 2 cards; seat order is Ana, Bruno, Vó Lurdes and Ana opens.
  await dealHand(page, 2);
  await expect(page.getByText('Sua vez de palpitar!').first()).toBeVisible();
  await expect(bruno.getByText('Vez de Ana', { exact: true })).toBeVisible();

  await pick(page, 'Quantas rodadas você vai fazer?', 1);
  await page.getByRole('button', { name: 'Confirmar palpite' }).click();

  // The turn passes to Bruno, on his own phone.
  await expect(bruno.getByText('Sua vez de palpitar!').first()).toBeVisible();
  await pick(bruno, 'Quantas rodadas você vai fazer?', 0);
  await bruno.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(page.getByText('Vez de Vó Lurdes', { exact: true })).toBeVisible();

  // The guest is last and the owner enters their bid in the card shown on their
  // row: with Σa = 1 and r = 2, a bid of 1 is forbidden.
  const guestBid = page.getByRole('radiogroup', { name: 'Quantas rodadas Vó Lurdes vai fazer?' });

  await expect(guestBid.getByRole('radio', { name: '1', exact: true })).toBeDisabled();
  await pick(page, 'Quantas rodadas Vó Lurdes vai fazer?', 2);
  await page.getByRole('button', { name: 'Confirmar palpite' }).click();

  await expect(page.getByText('Todos palpitaram.', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await expect(bruno.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();

  await page.getByRole('button', { name: 'Coletar resultados' }).click();

  // Players report on their own while the owner collects one result at a time,
  // in table order: Ana's own first, then the guest's, skipping Bruno's.
  await pick(bruno, 'Quantas rodadas você fez?', 1);
  await bruno.getByRole('button', { name: 'Confirmar resultado' }).click();
  await pick(page, 'Quantas rodadas você fez?', 1);
  await page.getByRole('button', { name: 'Confirmar resultado' }).click();
  await pick(page, 'Quantas rodadas Vó Lurdes fez?', 1);
  await page.getByRole('button', { name: 'Confirmar resultado' }).click();

  // Σg = 3 but the hand had 2 tricks: the owner can't close it.
  await expect(page.getByText(/somam 3, mas a partida teve 2/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Encerrar a partida' })).toBeDisabled();

  // Ana hit her bid. The score of each result shows only where there is room.
  await expect(
    page.getByRole('list', { name: 'Resultados' }).getByText('+10', { exact: true }),
  ).toBeVisible({ visible: page.viewportSize()!.width >= 900 });

  // Bruno's result is wrong: the owner corrects it.
  await recordFor(page, 'Resultados', 'Bruno', 'Registrar resultado', 0);

  await page.getByRole('button', { name: 'Encerrar a partida' }).click();

  // Ana hit 1 (+10), Bruno hit 0 (0), Vó Lurdes bid 2 and made 1 (-10).
  // On phones, the end of the hand opens the scoreboard for everyone.
  for (const person of [page, bruno]) {
    await expectOpenTab(person, 'Placar');
    await expect(scoreRow(person, 'Ana')).toContainText('+10');
    await expect(scoreRow(person, 'Vó Lurdes')).toContainText('−10');
    await expectTabsAtBottom(person);
  }

  // The next hand suggests one card more than the last one, and the rules are
  // fixed now: only the name can still change.
  await openTab(page, 'Mesa');
  await expect(page.getByRole('heading', { name: 'Próxima partida' })).toBeVisible();
  await expect(page.getByText(/^3 cartas · quem abre/)).toBeVisible();

  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await page.getByRole('menuitem', { name: 'Configurações' }).click();
  await expect(page.getByText(/as regras ficam como estão/)).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Livre/ })).toBeHidden();
});

test('the owner runs a whole hand from the keyboard @desktop', async ({ page }) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Só no teclado', { ownerPlays: false });
  await addGuest(page, 'Bia');
  await addGuest(page, 'Caio');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();

  const total = (list: string, player: string) =>
    page.getByRole('list', { name: list }).getByRole('listitem').filter({ hasText: player });
  // Ctrl + Enter waits a moment before moving on, so a double tap doesn't.
  const moveOn = async (button: string, heading: string): Promise<void> => {
    await expect(page.getByRole('button', { name: button })).toBeEnabled();
    await expect(async () => {
      await page.keyboard.press('Control+Enter');
      await expect(page.getByRole('heading', { name: heading })).toBeVisible({ timeout: 1000 });
    }).toPass();
  };

  // Two digits: 12 cards for each player.
  await moveOn('Dar as cartas', 'Partida 1');
  await page.keyboard.type('12');
  await expect(page.getByRole('dialog').getByRole('img', { name: '12 cartas' })).toBeVisible();
  await page.keyboard.press('Control+Enter');
  await expect(
    page.getByRole('radiogroup', { name: 'Quantas rodadas Bia vai fazer?' }),
  ).toBeVisible();

  await page.keyboard.type('10');
  await page.keyboard.press('Enter');
  await expect(
    total('Palpites', 'Bia').getByRole('img', { name: 'Palpite de Bia: 10' }),
  ).toBeVisible();
  await expect(page.getByText('Vez de Caio', { exact: true })).toBeVisible();

  // Backspace corrects the last bid: 10, then 9, then 10 again.
  for (const bid of ['9', '10']) {
    await page.keyboard.press('Backspace');
    await expect(page.getByRole('dialog', { name: 'Palpite de Bia' })).toBeVisible();
    await page.keyboard.type(bid);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(
      total('Palpites', 'Bia').getByRole('img', { name: `Palpite de Bia: ${bid}` }),
    ).toBeVisible();
  }

  // Arrows, starting at zero.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(
    total('Palpites', 'Caio').getByRole('img', { name: 'Palpite de Caio: 2' }),
  ).toBeVisible();

  await moveOn('Começar as rodadas', 'Rodadas em curso');
  await moveOn('Coletar resultados', 'Resultados');

  // The page keys choose whose result comes next, and the focus goes along, in
  // sight.
  await page.keyboard.type('1');

  for (const [key, player] of [
    ['PageDown', 'Caio'],
    ['PageUp', 'Bia'],
  ] as const) {
    await page.keyboard.press(key);

    const first = page
      .getByRole('radiogroup', { name: `Quantas rodadas ${player} fez?` })
      .getByRole('radio', { name: '0', exact: true });

    await expect(first).toBeFocused();
    await expect(first).toHaveCSS('outline-style', 'solid');
  }

  // Caio's result is typed without waiting for Bia's to be saved.
  await page.keyboard.type('10');
  await page.keyboard.press('Enter');
  await page.keyboard.type('2');
  await expect(
    page
      .getByRole('radiogroup', { name: 'Quantas rodadas Caio fez?' })
      .getByRole('radio', { name: '2', exact: true }),
  ).toBeChecked();
  await page.keyboard.press('Enter');

  // On phones, the end of the hand opens the scoreboard.
  await moveOn(
    'Encerrar a partida',
    page.viewportSize()!.width >= 900 ? 'Próxima partida' : 'Placar',
  );
  await expectOpenTab(page, 'Placar');
  await expect(scoreRow(page, 'Bia')).toContainText('+100');
  await expect(scoreRow(page, 'Caio')).toContainText('+20');

  // The list has the keys of the table only while the table is on the screen.
  await openTab(page, 'Mesa');
  await page.keyboard.press('Shift+?');
  await expect(page.getByRole('dialog', { name: 'Atalhos do teclado' })).toContainText(
    'Dar as cartas',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // Past hands are corrected by typing too: Caio had bid 3.
  await openTab(page, 'Histórico');
  await page.getByRole('link', { name: /Partida 1/ }).click();
  await page.getByRole('button', { name: 'Corrigir' }).click();
  await expect(page.getByRole('textbox', { name: 'Palpite' }).first()).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await leaveHand(page);
  await openTab(page, 'Placar');
  await expect(scoreRow(page, 'Caio')).toContainText('−10');

  // Letters, right after the window closes: to the players, a new one, then the
  // end.
  await openTab(page, 'Mesa');
  await page.keyboard.press('j');
  await expect(page.getByRole('heading', { name: 'Recebendo jogadores' })).toBeVisible();
  await page.keyboard.press('j');
  await page.keyboard.type('Duda');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('list', { name: 'Jogadores na mesa' })).toContainText('Duda');
  await page.keyboard.press('Escape');
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Jogo encerrado').first()).toBeVisible();
});

test('a spectator without an account follows a match live', async ({ page, browser, baseURL }) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Placar público');

  await addGuest(page, 'Vó Lurdes');

  const visitor = await newPerson(browser, baseURL);

  await visitor.goto(url);
  await expect(visitor.getByRole('heading', { level: 1, name: 'Placar público' })).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Entrar com Google' }).first()).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Ações do dono do jogo' })).toHaveCount(0);

  // Sharing takes an account, and the shortcuts are for who takes part in the match.
  await expect(visitor.getByRole('button', { name: 'Compartilhar' })).toHaveCount(0);
  await expect(visitor.getByRole('button', { name: 'Atalhos' })).toHaveCount(0);

  // On a phone, sharing sits with the icons of the top bar, and works from there.
  await expect(page.getByRole('button', { name: 'Compartilhar' })).toHaveCount(1);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('banner').getByRole('button', { name: 'Compartilhar' }).click();
  await expect(page.getByText('Link copiado!')).toBeVisible();

  // It is left of the owner's account, with their menu beside the title.
  const share = (await page
    .getByRole('banner')
    .getByRole('button', { name: 'Compartilhar' })
    .boundingBox())!;
  const account = (await page.getByRole('button', { name: 'Sua conta' }).boundingBox())!;
  const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
  const menu = (await page.getByRole('button', { name: 'Ações do dono do jogo' }).boundingBox())!;

  expect(share.x + share.width).toBeLessThanOrEqual(account.x);
  expect(menu.x).toBeGreaterThanOrEqual(title.x + title.width);
  expect(menu.y + menu.height / 2).toBeCloseTo(title.y + title.height / 2, 0);

  await addGuest(page, 'Tio Zé');
  await expect(visitor.getByRole('listitem').filter({ hasText: 'Tio Zé' })).toBeVisible();

  // Between hands, whoever isn't at the table sees only the scoreboard.
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await expect(scoreRow(visitor, 'Vó Lurdes')).toBeVisible();
  await expect(visitor.getByText('Aguardando o dono do jogo dar as cartas.')).toHaveCount(0);
  await expect(visitor.getByRole('tab')).toHaveCount(0);

  // Alone on a wide screen, it stays narrow and centered, so each name is near its score.
  const phone = visitor.viewportSize()!;

  await visitor.setViewportSize({ width: 1440, height: 900 });

  // The page changes its layout a moment after the screen does.
  await expect(async () => {
    const board = (await visitor
      .locator('.MuiCard-root')
      .filter({ has: visitor.getByRole('table', { name: 'Placar acumulado do jogo' }) })
      .boundingBox({ timeout: 1000 }))!;

    expect(board.width).toBeLessThanOrEqual(720);
    expect(board.x + board.width / 2).toBeCloseTo(720, 0);
  }).toPass({ timeout: 10_000 });
  await visitor.setViewportSize(phone);

  // With the bids, the table is back, without saying whose turn it is.
  await dealHand(page, 1);
  await expect(visitor.getByRole('list', { name: 'Palpites' })).toBeVisible();
  await expect(visitor.getByText(/^(Vez de|Na vez)/)).toHaveCount(0);

  // The owner sets the trump color, and only they can.
  await page.getByRole('button', { name: 'Definir cor-trunfo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Azul' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('button', { name: 'Mudar cor-trunfo: Azul' })).toBeVisible();
  await expect(visitor.getByText('Cor-trunfo: Azul').last()).toBeVisible();
  await expect(visitor.getByRole('button', { name: /cor-trunfo/i })).toHaveCount(0);

  for (const name of ['Ana', 'Vó Lurdes', 'Tio Zé']) {
    await recordFor(page, 'Palpites', name, 'Registrar palpite', 0);
  }

  await expect(visitor.getByRole('img', { name: 'Palpite de Ana: 0' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await expect(visitor.getByRole('heading', { name: 'Rodadas em curso' })).toBeVisible();

  // The results come in only for the people at the table.
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await expect(scoreRow(visitor, 'Vó Lurdes')).toBeVisible();
  await expect(visitor.getByRole('list', { name: 'Resultados' })).toHaveCount(0);
});

test('the page keeps readable beside the scoreboard on a screen between phone and desktop @desktop', async ({
  page,
}) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Domingo em família');
  await addGuest(page, 'Bia');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await playHand(page, 1, { Ana: { bid: 1, tricksWon: 1 }, Bia: { bid: 0, tricksWon: 0 } });
  await chooseOwnerAction(page, 'Gerenciar jogadores');

  const title = page.getByRole('heading', { level: 1 });
  const welcome = page.getByRole('heading', { name: 'Recebendo jogadores' });
  const players = page.getByRole('list', { name: 'Jogadores na mesa' });
  const menu = page.getByRole('button', { name: 'Ações do dono do jogo' });
  const boxes = async () => ({
    menu: (await menu.boundingBox())!,
    players: (await players.boundingBox())!,
    title: (await title.boundingBox())!,
    welcome: (await welcome.boundingBox())!,
  });

  // The panel leaves about a phone's width: one thing below the other.
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(async () => {
    const at = await boxes();

    expect(at.menu.y).toBeGreaterThanOrEqual(at.title.y + at.title.height);
    expect(at.players.y).toBeGreaterThan(at.welcome.y + at.welcome.height);
    expect(at.players.x).toBeLessThan(at.welcome.x + at.welcome.width);
    expect(at.players.width).toBeGreaterThan(350);
  }).toPass({ timeout: 10_000 });

  // With room for both, they go side by side.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(async () => {
    const at = await boxes();

    expect(at.menu.x).toBeGreaterThanOrEqual(at.title.x + at.title.width);
    expect(at.players.x).toBeGreaterThan(at.welcome.x + at.welcome.width);
  }).toPass({ timeout: 10_000 });

  // On a large phone, the button to add a player still goes under the name.
  await page.setViewportSize({ width: 430, height: 900 });
  await expect(async () => {
    const name = (await page.getByRole('textbox', { name: 'Nome do jogador' }).boundingBox())!;
    const add = (await page.getByRole('button', { name: 'Adicionar', exact: true }).boundingBox())!;

    expect(add.y).toBeGreaterThanOrEqual(name.y + name.height);
  }).toPass({ timeout: 10_000 });
});

test('everyone sees how many players and spectators are connected to the match', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Casa cheia');
  const scanned = await qrCodeUrl(page);

  await expect(page.getByText('Conectados: 1 jogador · nenhum observador')).toBeVisible();

  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');
  await bruno.goto(scanned);
  await expect(page.getByText('Conectados: 1 jogador · 1 observador')).toBeVisible();

  // Joining turns a spectator into a player.
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(page.getByText('Conectados: 2 jogadores · nenhum observador')).toBeVisible();

  const visitor = await newPerson(browser, baseURL);

  await visitor.goto(url);

  for (const person of [page, bruno, visitor]) {
    await expect(person.getByText('Conectados: 2 jogadores · 1 observador')).toBeVisible();
  }

  // Going to another page and closing the app both count as leaving.
  await bruno.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(page.getByText('Conectados: 1 jogador · 1 observador')).toBeVisible();
  await visitor.context().close();
  await expect(page.getByText('Conectados: 1 jogador · nenhum observador')).toBeVisible();
});

test('the owner and a player use a match in one tab at a time, and visitors in many @desktop', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Um lugar só');
  const scanned = await qrCodeUrl(page);
  const title = { level: 1, name: 'Um lugar só' } as const;
  const isUsed = (tab: Page) => expect(tab.getByRole('heading', title)).toBeVisible();
  const isBlocked = async (tab: Page): Promise<void> => {
    await expect(
      tab.getByRole('dialog', { name: 'Este jogo está aberto em outro lugar' }),
    ).toBeVisible();
    await expect(tab.getByRole('heading', title)).toHaveCount(0);
  };

  // The page shows before the server knows the match is in use there.
  await expect.poll(() => countInstances(url)).toBe(1);

  // The owner, in a second tab, moves the match there and back.
  const second = await page.context().newPage();

  await second.goto(url);
  await isBlocked(second);
  await isUsed(page);
  await second.getByRole('button', { name: 'Usar aqui' }).click();
  await isUsed(second);
  await isBlocked(page);
  await page.getByRole('button', { name: 'Usar aqui' }).click();
  await isUsed(page);
  await isBlocked(second);

  // The one that lost the match asks again after a reload, even with the other gone.
  const third = await page.context().newPage();

  await third.goto(url);
  await isBlocked(third);
  await third.getByRole('button', { name: 'Usar aqui' }).click();
  await isUsed(third);
  await isBlocked(page);
  await expect.poll(() => countInstances(url)).toBe(1);
  await third.close();
  await expect.poll(() => countInstances(url)).toBe(0);
  await page.reload();
  await isBlocked(page);
  await page.getByRole('button', { name: 'Usar aqui' }).click();
  await isUsed(page);

  // Giving up goes home, where another match is free to open.
  await second.getByRole('link', { name: 'Voltar ao início' }).click();
  await createMatch(second, 'Outro jogo');

  // A reload doesn't make the tab conflict with the connection it had before.
  await page.reload();
  await isUsed(page);
  await expect(page.getByText('Conectados: 1 jogador · nenhum observador')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Bruno follows it in two tabs, until he joins in one of them.
  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');

  const brunoToo = await bruno.context().newPage();

  await brunoToo.goto(url);
  await bruno.goto(scanned);
  await isUsed(bruno);
  await isUsed(brunoToo);
  await expect(page.getByText('Conectados: 1 jogador · 2 observadores')).toBeVisible();
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect
    .poll(async () => {
      const open = await Promise.all(
        [bruno, brunoToo].map((tab) => tab.getByRole('button', { name: 'Usar aqui' }).count()),
      );

      return open.toSorted();
    })
    .toEqual([0, 1]);
  await expect(page.getByText('Conectados: 2 jogadores · nenhum observador')).toBeVisible();
});

test('a signed-in user finds a match in progress and follows it, until it is closed', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Mesa da Ana');
  await addGuest(page, 'Vó Lurdes');

  const bia = await newPerson(browser, baseURL);

  await signIn(bia, 'Bia');
  await expect(bia.getByText('Nenhum jogo por aqui ainda')).toBeVisible();

  const inProgress = bia.getByRole('region', { name: 'Outros jogos em andamento' });

  // Still accepting players, the match is found only by its link or code.
  await expect(inProgress).toHaveCount(0);

  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await inProgress.getByRole('link', { name: /Mesa da Ana/ }).click();
  await expect(bia.getByRole('heading', { level: 1, name: 'Mesa da Ana' })).toBeVisible();
  await expect(bia.getByRole('button', { name: 'Ações do dono do jogo' })).toHaveCount(0);

  // Ana sees it in her own list only.
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Mesa da Ana/ })).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Outros jogos em andamento' })).toHaveCount(0);

  await bia.goto('/');
  await expect(inProgress.getByRole('link', { name: /Mesa da Ana/ })).toBeVisible();
  await page.getByRole('link', { name: /Mesa da Ana/ }).click();
  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await page.getByRole('menuitem', { name: 'Encerrar o jogo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
  await expect(inProgress).toHaveCount(0);
});

test('the owner corrects a past hand and closes the match; the scoreboard stays read-only', async ({
  page,
}) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Revanche', { ownerPlays: false });
  await addGuest(page, 'Vó Lurdes');
  await addGuest(page, 'Tio Zé');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();

  await dealHand(page, 1);
  await recordFor(page, 'Palpites', 'Vó Lurdes', 'Registrar palpite', 1);
  await recordFor(page, 'Palpites', 'Tio Zé', 'Registrar palpite', 0);
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Vó Lurdes', 'Registrar resultado', 0);
  await recordFor(page, 'Resultados', 'Tio Zé', 'Registrar resultado', 1);
  await page.getByRole('button', { name: 'Encerrar a partida' }).click();

  await openTab(page, 'Placar');
  await expect(scoreRow(page, 'Vó Lurdes')).toContainText('−10');

  // The table says Vó Lurdes actually made her trick: the owner fixes the record.
  await openTab(page, 'Histórico');
  await page.getByRole('link', { name: /Partida 1/ }).click();
  await page.getByRole('button', { name: 'Corrigir' }).click();

  const dialog = page.getByRole('dialog');
  const fields = dialog.getByRole('combobox', { name: 'Fez' });

  await fields.nth(0).click();
  await page.getByRole('option', { name: '1', exact: true }).click();
  await fields.nth(1).click();
  await page.getByRole('option', { name: '0', exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  await leaveHand(page);
  await openTab(page, 'Placar');
  await expect(scoreRow(page, 'Vó Lurdes')).toContainText('+10');
  await expect(scoreRow(page, 'Tio Zé')).toContainText('0');

  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await page.getByRole('menuitem', { name: 'Encerrar o jogo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();

  await expect(
    page.getByText('Jogo encerrado. O placar fica disponível só para consulta.'),
  ).toBeVisible();
  await expectOpenTab(page, 'Placar');
  await expect(page.getByRole('heading', { name: 'Fim de jogo!' })).toBeVisible();
  await expect(page.getByText('Vó Lurdes venceu com +10 pontos')).toBeVisible();
  await openTab(page, 'Histórico');
  await page.getByRole('link', { name: /Partida 1/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Partida 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0);

  // The closed match leaves the owner's list until they ask for it.
  await page.goto('/');
  await expect(page.getByText('Nenhum jogo aberto agora')).toBeVisible();
  await page.getByRole('switch', { name: 'Exibir jogos encerrados' }).check();
  await expect(page.locator('.MuiCard-root').filter({ hasText: 'Encerrado' })).toBeVisible();
});

test('the owner reopens a match closed by mistake before any result', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Sem querer', { ownerPlays: false });

  await addGuest(page, 'Vó Lurdes');
  await addGuest(page, 'Tio Zé');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(page, 1);

  // Setting the status by hand is only for development.
  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await expect(page.getByRole('menuitem', { name: 'Encerrar o jogo' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Mudar status' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Encerrar o jogo' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'A partida 1 ainda não terminou e não vai contar no placar.',
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.getByText('Jogo encerrado sem resultados')).toBeVisible();

  const visitor = await newPerson(browser, baseURL);

  await visitor.goto(url);
  await expect(visitor.getByText('Jogo encerrado sem resultados')).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Reabrir o jogo' })).toHaveCount(0);

  // The hand in progress is gone, so the match starts over with the same players.
  await page.getByRole('button', { name: 'Reabrir o jogo' }).click();
  await expect(visitor.getByRole('heading', { name: 'Recebendo jogadores' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(page, 1);
});

test('the owner goes back a phase after moving the hand on by mistake', async ({ page }) => {
  const ownerMenu = async (item: string): Promise<void> => {
    await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };

  await signIn(page, 'Ana');
  await createMatch(page, 'Volta', { ownerPlays: false });
  await addGuest(page, 'Vó Lurdes');
  await addGuest(page, 'Tio Zé');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(page, 1);
  await recordFor(page, 'Palpites', 'Vó Lurdes', 'Registrar palpite', 0);
  await recordFor(page, 'Palpites', 'Tio Zé', 'Registrar palpite', 0);
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();

  await ownerMenu('Corrigir palpites');
  await recordFor(page, 'Palpites', 'Vó Lurdes', 'Registrar palpite', 1);
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Vó Lurdes', 'Registrar resultado', 1);

  // The result already recorded is kept.
  await ownerMenu('Retomar partida');
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Tio Zé', 'Registrar resultado', 0);
  await page.getByRole('button', { name: 'Encerrar a partida' }).click();
  await openTab(page, 'Placar');
  await expect(scoreRow(page, 'Vó Lurdes')).toContainText('+10');
});

test('anyone opens the page of a player from the scoreboard or the history, and goes back to it @desktop', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Tira-teima', { ownerPlays: false });

  await addGuest(page, 'Vó Lurdes');
  await addGuest(page, 'Tio Zé');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(page, 1);

  // Nothing to show about a player before the first closed hand.
  await expect(page.getByRole('link', { name: /Vó Lurdes/ })).toHaveCount(0);

  await recordFor(page, 'Palpites', 'Vó Lurdes', 'Registrar palpite', 1);
  await recordFor(page, 'Palpites', 'Tio Zé', 'Registrar palpite', 0);
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Vó Lurdes', 'Registrar resultado', 1);
  await recordFor(page, 'Resultados', 'Tio Zé', 'Registrar resultado', 0);
  await page.getByRole('button', { name: 'Encerrar a partida' }).click();

  // A visitor without an account sees it too.
  const visitor = await newPerson(browser, baseURL);

  await visitor.setViewportSize(page.viewportSize()!);
  await visitor.goto(url);
  await expect(visitor.getByRole('heading', { level: 1, name: 'Tira-teima' })).toBeVisible();
  await openTab(visitor, 'Placar');
  // The whole row opens it, not only the name.
  await scoreRow(visitor, 'Vó Lurdes').click();
  await expect(visitor.getByRole('heading', { level: 1, name: 'Vó Lurdes' })).toBeVisible();
  await expect(visitor.getByText('1º lugar · +10 pontos')).toBeVisible();
  await expect(visitor.getByRole('row', { name: /1 · 1 carta/ })).toContainText('+10');
  await visitor.getByRole('link', { name: 'Voltar ao jogo' }).click();
  await expect(scoreRow(visitor, 'Vó Lurdes')).toBeVisible();

  // On a short screen the side panel scrolls by itself, and keeps its place too.
  const panel = visitor.getByRole('complementary');

  if (await panel.isVisible()) {
    const { width, height } = visitor.viewportSize()!;
    const scrolled = (): Promise<number> => panel.evaluate((element) => element.scrollTop);

    await visitor.setViewportSize({ width, height: 260 });
    await scoreRow(visitor, 'Tio Zé').scrollIntoViewIfNeeded();
    await expect.poll(scrolled).toBeGreaterThan(0);

    const place = await scrolled();

    await scoreRow(visitor, 'Tio Zé').click();
    await expect(visitor.getByRole('heading', { level: 1, name: 'Tio Zé' })).toBeVisible();
    await visitor.goBack();
    await expect(scoreRow(visitor, 'Tio Zé')).toBeVisible();
    await expect.poll(scrolled).toBe(place);
    await visitor.setViewportSize({ width, height });
  }

  // A past hand has a page too. Its players lead back to it, and it leads back to
  // the history.
  await openTab(visitor, 'Histórico');
  await visitor.getByRole('link', { name: /Partida 1/ }).click();

  const handHeading = visitor.getByRole('heading', { level: 1, name: 'Partida 1' });

  await expect(handHeading).toBeVisible();
  await visitor
    .getByRole('table', { name: /^Palpite, rodadas feitas e pontos/ })
    .getByRole('link', { name: 'Tio Zé' })
    .click();
  await expect(visitor.getByRole('heading', { level: 1, name: 'Tio Zé' })).toBeVisible();
  await expect(visitor.getByText('Taxa de acertos')).toBeVisible();
  await visitor.getByRole('link', { name: 'Voltar à partida 1' }).click();
  await expect(handHeading).toBeVisible();
  await leaveHand(visitor);
});

test('the owner offers a match to someone from another match, who takes it', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  await createMatch(page, 'Sábado');

  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');
  await bruno.goto(await qrCodeUrl(page));
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(bruno.getByText('Você está no jogo!')).toBeVisible();

  // Bruno never played on Sunday, but played with Ana on Saturday.
  await page.goto('/');
  await createMatch(page, 'Domingo', { ownerPlays: false });
  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await page.getByRole('menuitem', { name: 'Passar a posse' }).click();
  await expect(page.getByRole('combobox', { name: 'Novo dono' })).toHaveText('Bruno');
  await page.getByRole('button', { name: 'Oferecer a posse' }).click();
  await expect(page.getByText('Oferta enviada para Bruno.')).toBeVisible();

  // The offer waits at the top of Bruno's list until he takes it.
  await bruno.goto('/');

  const offer = bruno.locator('.MuiCard-root').filter({
    hasText: 'Posse oferecida a você',
  });

  await expect(offer).toContainText('Domingo');
  await offer.getByRole('button', { name: 'Aceitar' }).click();
  await expect(bruno.getByText('Agora você é o dono deste jogo.')).toBeVisible();
  await expect(
    bruno.locator('.MuiCard-root').filter({ hasText: 'Domingo' }).getByText('Você é o dono'),
  ).toBeVisible();

  // Ana didn't play on Sunday, so the match leaves her list.
  await page.goto('/');
  await expect(page.locator('.MuiCard-root').filter({ hasText: 'Sábado' })).toBeVisible();
  await expect(page.locator('.MuiCard-root').filter({ hasText: 'Domingo' })).toBeHidden();
});

test('the owner of a match in progress hands it over when their battery is low', async ({
  page,
  browser,
  baseURL,
}) => {
  // The test's browser has no battery: this stands in for one.
  await page.addInitScript(() => {
    const battery = Object.assign(new EventTarget(), { charging: false, level: 0.24 });

    Object.assign(navigator, { getBattery: () => Promise.resolve(battery) });
  });

  const warning = page.getByRole('alert').filter({ hasText: 'Bateria abaixo de 25%' });

  await signIn(page, 'Ana');

  await createMatch(page, 'Virada');

  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');
  await bruno.goto(await qrCodeUrl(page));
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(bruno.getByText('Você está no jogo!')).toBeVisible();
  await expect(warning).toBeHidden();

  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await warning.getByRole('button', { name: 'Passar a posse' }).click();
  await expect(page.getByRole('combobox', { name: 'Novo dono' })).toHaveText('Bruno');
  await page.getByRole('button', { name: 'Oferecer a posse' }).click();
  await expect(page.getByText('Oferta enviada para Bruno.')).toBeVisible();

  // Once Bruno runs the match, Ana's battery no longer matters.
  await bruno.getByRole('button', { name: 'Aceitar' }).click();
  await expect(bruno.getByText('Você é o dono deste jogo', { exact: true })).toBeVisible();
  await expect(warning).toBeHidden();
});

test('the owner sets the starting score the table agreed on for a late joiner', async ({
  page,
}) => {
  await signIn(page, 'Ana');
  await createMatch(page, 'Ceia', { ownerPlays: false });
  await addGuest(page, 'Vó Lurdes');
  await addGuest(page, 'Tio Zé');
  await page.getByRole('button', { name: 'Começar o jogo' }).click();

  await dealHand(page, 1);
  await recordFor(page, 'Palpites', 'Vó Lurdes', 'Registrar palpite', 1);
  await recordFor(page, 'Palpites', 'Tio Zé', 'Registrar palpite', 0);
  await page.getByRole('button', { name: 'Começar as rodadas' }).click();
  await page.getByRole('button', { name: 'Coletar resultados' }).click();
  await recordFor(page, 'Resultados', 'Vó Lurdes', 'Registrar resultado', 1);
  await recordFor(page, 'Resultados', 'Tio Zé', 'Registrar resultado', 0);
  await page.getByRole('button', { name: 'Encerrar a partida' }).click();

  // Primo Léo sits down after the first hand and starts at 0.
  await openTab(page, 'Mesa');
  await expect(page.getByText('Gerenciar jogadores')).toHaveCount(0);
  // From another tab, the menu brings the owner to the table.
  await openTab(page, 'Placar');
  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await page.getByRole('menuitem', { name: 'Gerenciar jogadores' }).click();
  await expect(page.getByRole('heading', { name: 'Recebendo jogadores' })).toBeVisible();
  await expect(
    page.getByText('Entra no meio do jogo com 0 pontos.', { exact: false }),
  ).toBeVisible();
  await addGuest(page, 'Primo Léo');

  const leo = page.getByRole('listitem').filter({ hasText: 'Primo Léo' });

  await expect(leo).toContainText('Entrou no meio com 0 pontos');

  // The players who started the match keep 0 as their starting score.
  await page.getByRole('button', { name: 'Mais opções: Tio Zé' }).click();
  await expect(page.getByRole('menuitem', { name: 'Ajustar pontuação inicial' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // The table agrees he starts at −10.
  await page.getByRole('button', { name: 'Mais opções: Primo Léo' }).click();
  await page.getByRole('menuitem', { name: 'Ajustar pontuação inicial' }).click();

  const dialog = page.getByRole('dialog');

  await dialog.getByRole('spinbutton', { name: 'Pontuação inicial' }).fill('-10');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(leo).toContainText('Entrou no meio com −10 pontos');

  // The match goes on from the second hand.
  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await expect(page.getByText('Partida 2', { exact: true })).toBeVisible();

  await openTab(page, 'Placar');
  await expect(scoreRow(page, 'Primo Léo')).toContainText('−10');
});

test('the owner deletes a closed match, and it is gone for everyone', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, 'Ana');

  const url = await createMatch(page, 'Jogo de teste');

  await addGuest(page, 'Vó Lurdes');

  const bruno = await newPerson(browser, baseURL);

  await signIn(bruno, 'Bruno');
  await bruno.goto(await qrCodeUrl(page));
  await bruno.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(page.getByRole('list', { name: 'Jogadores na mesa' })).toContainText('Bruno');

  await page.getByRole('button', { name: 'Começar o jogo' }).click();
  await playHand(page, 1, {
    'Vó Lurdes': { bid: 0, tricksWon: 0 },
    'Bruno': { bid: 1, tricksWon: 1 },
    'Ana': { bid: 0, tricksWon: 0 },
  });

  // There is nothing to delete until the match is closed.
  await page.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await expect(page.getByRole('menuitem', { name: 'Excluir o jogo' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Encerrar o jogo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await chooseOwnerAction(page, 'Excluir o jogo');
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();

  await expect(page.getByRole('heading', { name: 'Oi, Ana!' })).toBeVisible();
  await expect(page.getByText('Jogo excluído.')).toBeVisible();
  await page.getByRole('switch', { name: 'Exibir jogos encerrados' }).check();
  await expect(page.getByText('Jogo de teste')).toHaveCount(0);

  // Bruno had it open, and its link leads nowhere now.
  await expect(bruno.getByRole('heading', { name: 'Jogo não encontrado' })).toBeVisible();
  await bruno.goto(url);
  await expect(bruno.getByRole('heading', { name: 'Jogo não encontrado' })).toBeVisible();
});
