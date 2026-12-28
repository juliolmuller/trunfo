import { expect, type Page, test } from '@playwright/test';

import {
  addGuest,
  chooseOwnerAction,
  closePeople,
  createMatch,
  newPerson,
  playHand,
  qrCodeUrl,
  resetEmulators,
  signIn,
  signInHere,
} from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test.afterEach(async () => {
  await closePeople();
});

async function joinByQrCode(person: Page, owner: Page, name: string): Promise<void> {
  await person.goto(await qrCodeUrl(owner));
  await person.getByRole('button', { name: 'Entrar no jogo' }).click();
  await expect(owner.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

test('a visitor signs in on the page of a match and joins it without leaving', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  await signIn(renato, 'Renato');

  const url = await createMatch(renato, 'Do link à mesa');
  const code = await renato.getByLabel('Código do jogo').innerText();
  const victor = await newPerson(browser, baseURL);

  await victor.goto(url);
  await expect(victor.getByText('Entre com sua conta Google para participar.')).toBeVisible();
  await signInHere(victor, 'Victor');
  await victor.getByRole('button', { name: 'Entrar no jogo' }).click();

  const dialog = victor.getByRole('dialog', { name: 'Digite o código do jogo' });
  const field = dialog.getByRole('textbox', { name: 'Código do jogo' });

  // Another code opens nothing, and he can try again right there.
  await field.fill(code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA');
  await field.press('Enter');
  await expect(dialog.getByText(/^Esse não é o código deste jogo/)).toBeVisible();
  await field.fill(code);
  await field.press('Enter');
  await expect(victor.getByText('Você está no jogo!')).toBeVisible();
  await expect(victor).toHaveURL(url);
  await expect(renato.getByRole('listitem').filter({ hasText: 'Victor' })).toBeVisible();
});

test('a player finds their matches on the home page, and a new name changes only the open ones', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);

  const acacio = await newPerson(browser, baseURL);
  const visitor = await newPerson(browser, baseURL);
  const cards = acacio.getByRole('heading', { level: 3 });

  await signIn(renato, 'Renato');
  await signIn(acacio, 'Acácio');

  // A match they played to the end.
  const closedUrl = await createMatch(renato, 'Natal');

  await joinByQrCode(acacio, renato, 'Acácio');
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await playHand(renato, 1, {
    Renato: { bid: 0, tricksWon: 0 },
    Acácio: { bid: 1, tricksWon: 1 },
  });
  await chooseOwnerAction(renato, 'Encerrar o jogo');
  await renato.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();

  // A closed match shows only if asked for.
  await acacio.goto('/');
  await expect(acacio.getByText('Nenhum jogo aberto agora')).toBeVisible();
  await acacio.getByRole('switch', { name: 'Exibir jogos encerrados' }).check();
  await expect(cards).toHaveText(['Natal']);
  await acacio.getByRole('switch', { name: 'Exibir jogos encerrados' }).uncheck();
  await expect(acacio.getByText('Nenhum jogo aberto agora')).toBeVisible();

  // One in progress that isn't his, and one that is.
  await renato.goto('/');
  await createMatch(renato, 'Ano-novo');

  const kevin = await newPerson(browser, baseURL);

  await signIn(kevin, 'Kevin');
  await joinByQrCode(kevin, renato, 'Kevin');
  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await expect(kevin.getByText('Aguardando o dono do jogo dar as cartas.')).toBeVisible();
  await renato.goto('/');

  const openUrl = await createMatch(renato, 'Páscoa');

  await joinByQrCode(acacio, renato, 'Acácio');
  await visitor.goto(openUrl);

  // An offered match comes before his others, even closed.
  await renato.goto(closedUrl);
  await chooseOwnerAction(renato, 'Passar a posse');
  await renato.getByRole('combobox', { name: 'Novo dono' }).click();
  await renato.getByRole('option', { name: 'Acácio' }).click();
  await renato.getByRole('button', { name: 'Oferecer a posse' }).click();
  await expect(renato.getByText('Oferta enviada para Acácio.', { exact: true })).toBeVisible();
  await acacio.goto('/');
  await expect(
    acacio
      .getByRole('region', { name: 'Outros jogos em andamento' })
      .getByRole('heading', { level: 3 }),
  ).toHaveText(['Ano-novo']);
  await expect(cards).toHaveText(['Natal', 'Páscoa', 'Ano-novo']);
  await expect(
    acacio.getByRole('link').filter({ hasText: 'Posse oferecida a você' }),
  ).toContainText('Natal');

  // A match he only runs is his too, though he isn't among its players. It has
  // started, or it couldn't be among the others in progress anyway.
  await createMatch(acacio, 'Só na organização', { ownerPlays: false });
  await addGuest(acacio, 'Teca');
  await addGuest(acacio, 'Victor');
  await acacio.getByRole('button', { name: 'Começar o jogo' }).click();
  await expect(acacio.getByRole('button', { name: 'Dar as cartas' })).toBeVisible();
  await acacio.goto('/');
  await expect(
    acacio
      .getByRole('region', { name: 'Outros jogos em andamento' })
      .getByRole('heading', { level: 3 }),
  ).toHaveText(['Ano-novo']);
  await expect(cards).toHaveText(['Natal', 'Só na organização', 'Páscoa', 'Ano-novo']);

  // The new name reaches the open match, live. The closed one stays as played.
  await acacio.getByRole('button', { name: 'Sua conta' }).click();
  await acacio.getByRole('menuitem', { name: 'Editar perfil' }).click();

  const profile = acacio.getByRole('dialog', { name: 'Seu perfil' });

  await profile.getByRole('textbox', { name: 'Nome' }).fill('Cacá');
  await profile.getByRole('button', { name: 'Salvar' }).click();
  await expect(profile).toBeHidden();
  await expect(visitor.getByRole('listitem').filter({ hasText: 'Cacá' })).toBeVisible();
  await expect(visitor.getByRole('listitem').filter({ hasText: 'Acácio' })).toHaveCount(0);
  await visitor.goto(closedUrl);
  await expect(visitor.getByText('Acácio venceu com +10 pontos')).toBeVisible();
});
