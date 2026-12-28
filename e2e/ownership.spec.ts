import { expect, type Page, test } from '@playwright/test';

import {
  chooseOwnerAction,
  closePeople,
  createMatch,
  dealHand,
  newPerson,
  openTab,
  pick,
  qrCodeUrl,
  resetEmulators,
  signIn,
} from './support';

test.beforeEach(async () => {
  await resetEmulators();
});

test.afterEach(async () => {
  await closePeople();
});

async function offerTo(owner: Page, name: string): Promise<void> {
  await chooseOwnerAction(owner, 'Passar a posse');
  await owner.getByRole('combobox', { name: 'Novo dono' }).click();
  await owner.getByRole('option', { name }).click();
  await owner.getByRole('button', { name: 'Oferecer a posse' }).click();
  await expect(owner.getByText(`Oferta enviada para ${name}.`, { exact: true })).toBeVisible();
  await expect(owner.getByRole('dialog')).toHaveCount(0);
}

test('the owner offers the match until someone takes it, and goes on as a player', async ({
  page: renato,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);

  const isOwner = (person: Page) =>
    expect(person.getByText('Você é o dono deste jogo', { exact: true })).toBeVisible();
  const isNotOwner = async (person: Page): Promise<void> => {
    await expect(person.getByText('Você é o dono deste jogo', { exact: true })).toHaveCount(0);
    await expect(person.getByRole('button', { name: 'Ações do dono do jogo' })).toHaveCount(0);
  };

  await signIn(renato, 'Renato');
  await createMatch(renato, 'Troca de comando');

  const scanned = await qrCodeUrl(renato);
  const acacio = await newPerson(browser, baseURL);
  const kevin = await newPerson(browser, baseURL);

  for (const [person, name] of [
    [acacio, 'Acácio'],
    [kevin, 'Kevin'],
  ] as const) {
    await signIn(person, name);
    await person.goto(scanned);
    await person.getByRole('button', { name: 'Entrar no jogo' }).click();
    await expect(renato.getByRole('listitem').filter({ hasText: name })).toBeVisible();
  }

  await renato.getByRole('button', { name: 'Começar o jogo' }).click();
  await dealHand(renato, 1);

  // Acácio declines, in the middle of a hand: Renato still runs it.
  await offerTo(renato, 'Acácio');
  await acacio.getByRole('button', { name: 'Recusar' }).click();
  await expect(acacio.getByText('Oferta recusada.')).toBeVisible();
  await expect(acacio.getByRole('button', { name: 'Aceitar' })).toHaveCount(0);
  await isNotOwner(acacio);
  await isOwner(renato);

  // Renato takes an offer back.
  await offerTo(renato, 'Acácio');
  await expect(acacio.getByRole('button', { name: 'Aceitar' })).toBeVisible();
  await chooseOwnerAction(renato, 'Passar a posse');
  await expect(renato.getByText(/^Oferta enviada para Acácio\. O jogo continua seu/)).toBeVisible();
  await renato.getByRole('button', { name: 'Cancelar oferta' }).click();
  await expect(renato.getByText('Oferta cancelada.')).toBeVisible();
  await renato.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(acacio.getByRole('button', { name: 'Aceitar' })).toHaveCount(0);

  // A new offer takes the place of the one before.
  await offerTo(renato, 'Acácio');
  await expect(acacio.getByRole('button', { name: 'Aceitar' })).toBeVisible();
  await offerTo(renato, 'Kevin');
  await expect(acacio.getByRole('button', { name: 'Aceitar' })).toHaveCount(0);
  await isNotOwner(kevin);
  await isOwner(renato);

  // Kevin takes it: the controls are his, and Renato is a player like the others.
  await kevin.getByRole('button', { name: 'Aceitar' }).click();
  await isOwner(kevin);
  await isNotOwner(renato);
  await expect(renato.getByRole('button', { name: /^Registrar palpite/ })).toHaveCount(0);
  await pick(renato, 'Quantas rodadas você vai fazer?', 1);
  await renato.getByRole('button', { name: 'Confirmar palpite' }).click();
  await expect(kevin.getByRole('img', { name: 'Palpite de Renato: 1' })).toBeVisible();
  await expect(kevin.getByRole('button', { name: 'Registrar palpite: Renato' })).toBeVisible();
  await renato.goto('/');
  await expect(renato.getByRole('link', { name: /Troca de comando/ })).toBeVisible();
  await expect(renato.getByRole('region', { name: 'Outros jogos em andamento' })).toHaveCount(0);

  // Even a closed match can change hands.
  await chooseOwnerAction(kevin, 'Encerrar o jogo');
  await kevin.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
  await openTab(kevin, 'Mesa');
  await expect(kevin.getByText('Encerrado', { exact: true })).toBeVisible();
  await offerTo(kevin, 'Acácio');
  await acacio.getByRole('button', { name: 'Aceitar' }).click();
  await isOwner(acacio);
  await isNotOwner(kevin);

  // Taking it doesn't open the match again.
  for (const person of [acacio, kevin]) {
    await expect(person.getByText('Encerrado', { exact: true })).toBeVisible();
  }
});
