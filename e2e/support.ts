import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

/**
 * The end-to-end build's own emulator project (`.env.emulator`), apart from
 * `demo-trunfo`, which `bun run dev` keeps between runs.
 */
const PROJECT = 'demo-trunfo-e2e';
const FIRESTORE = 'http://127.0.0.1:8180';
const AUTH = 'http://127.0.0.1:9099';
const DATABASE = 'http://127.0.0.1:9000';

/**
 * Clears the end-to-end project in the emulators, so every test starts from an
 * empty database. Only that project: development data is never cleared.
 */
export async function resetEmulators(): Promise<void> {
  await Promise.all([
    fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
      method: 'DELETE',
    }),
    fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' }),
    fetch(`${DATABASE}/.json?ns=${PROJECT}-default-rtdb`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer owner' },
    }),
  ]);
}

interface Place {
  connections?: Record<string, true>;
  holder: string;
}

/**
 * The places where the match is in use, one for each user (`instances` in the
 * Realtime Database), which only their users can read.
 */
async function placesInUse(matchUrl: string): Promise<Place[]> {
  const matchId = new URL(matchUrl).pathname.split('/').pop();
  const response = await fetch(`${DATABASE}/instances/${matchId}.json?ns=${PROJECT}-default-rtdb`, {
    headers: { Authorization: 'Bearer owner' },
  });

  if (!response.ok) {
    throw new Error(`Could not read the instances: ${response.status}`);
  }

  return Object.values(((await response.json()) as null | Record<string, Place>) ?? {});
}

/**
 * How many connections the server counts in the places where the match is in
 * use.
 */
export async function countInstances(matchUrl: string): Promise<number> {
  const places = await placesInUse(matchUrl);

  return places.flatMap(({ connections }) => Object.keys(connections ?? {})).length;
}

/**
 * Which instance of the app the server has as the one in use, for each user in
 * the match. It stays after that instance is gone, until another takes over.
 */
export async function instanceHolders(matchUrl: string): Promise<string[]> {
  const places = await placesInUse(matchUrl);

  return places.map(({ holder }) => holder);
}

interface StoredHand {
  fields: {
    entries: {
      mapValue: {
        fields: Record<
          string,
          { mapValue: { fields: Record<'bid' | 'tricksWon', { integerValue?: string }> } }
        >;
      };
    };
    players: { arrayValue: { values: Array<{ stringValue: string }> } };
  };
}

/**
 * What the server has for the match's only hand: one record for each player, in
 * the order they sit.
 */
export async function storedEntries(
  matchUrl: string,
): Promise<Array<Record<'bid' | 'tricksWon', null | number>>> {
  const matchId = new URL(matchUrl).pathname.split('/').pop();
  const response = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/matches/${matchId}/hands`,
    { headers: { Authorization: 'Bearer owner' } },
  );

  if (!response.ok) {
    throw new Error(`Could not read the hand: ${response.status}`);
  }

  const { documents = [] } = (await response.json()) as { documents?: StoredHand[] };
  const [hand] = documents;

  if (!hand || documents.length > 1) {
    throw new Error(`Expected one hand, found ${documents.length}`);
  }

  const { entries, players } = hand.fields;
  const numberOf = ({ integerValue }: { integerValue?: string }): null | number =>
    integerValue === undefined ? null : Number(integerValue);

  return players.arrayValue.values.map(({ stringValue: playerId }) => {
    const { bid, tricksWon } = entries.mapValue.fields[playerId]!.mapValue.fields;

    return { bid: numberOf(bid), tricksWon: numberOf(tricksWon) };
  });
}

declare global {
  interface Window {
    trunfoTest: { signIn: (name: string, email: string) => Promise<void> };
  }
}

/**
 * Signs in a fake Google account through the emulator build's test hook, on the
 * page that is open.
 */
export async function signInHere(page: Page, name: string): Promise<void> {
  // An address takes no accents, unlike a name.
  const account = name.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();

  await page.waitForFunction(() => 'trunfoTest' in window);
  await page.evaluate(
    async ([displayName, email]) =>
      window.trunfoTest.signIn(displayName as string, email as string),
    [name, `${account}@example.com`],
  );
}

/**
 * Opens the app and signs in from its home page.
 */
export async function signIn(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await signInHere(page, name);
  await expect(page.getByRole('heading', { name: `Oi, ${name}!` })).toBeVisible();
}

const people: BrowserContext[] = [];

/**
 * A new browser context, as another person on another phone.
 */
export async function newPerson(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 412, height: 915 },
    locale: 'pt-BR',
  });

  people.push(context);

  return context.newPage();
}

/**
 * Closes the browsers of everyone `newPerson` brought, which Playwright leaves
 * open, still listening to the database, for the tests after.
 */
export async function closePeople(): Promise<void> {
  await Promise.all(people.splice(0).map((context) => context.close()));
}

export interface MatchOptions {
  ownerPlays?: boolean;
  rule?: 'Livre' | 'Soma deve ser igual' | 'Soma não pode ser igual';
  /**
   * Turns on scoring for a hit zero bid, with these points (−20 to +20, in
   * steps of 5, from the default of +5).
   */
  zeroBidPoints?: number;
}

/**
 * Creates a match through the form and returns its URL.
 */
export async function createMatch(
  page: Page,
  name: string,
  options: MatchOptions = {},
): Promise<string> {
  await page.getByRole('link', { name: 'Novo jogo' }).first().click();
  await page.getByRole('textbox', { name: 'Nome do jogo' }).fill(name);

  if (options.ownerPlays === false) {
    await page.getByRole('switch', { name: 'Eu também vou jogar' }).uncheck();
  }

  if (options.rule) {
    await page.getByRole('radio', { name: new RegExp(`^${options.rule}`) }).check();
  }

  if (options.zeroBidPoints !== undefined) {
    await page.getByRole('switch', { name: 'Acertar zero pontua' }).check();

    const slider = page.getByRole('slider', { name: /^Pontos por acertar zero/ });
    const steps = (options.zeroBidPoints - 5) / 5;

    await slider.focus();

    for (let step = 0; step < Math.abs(steps); step += 1) {
      await slider.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft');
    }

    await expect(slider).toHaveAttribute('aria-valuenow', String(options.zeroBidPoints));
  }

  await page.getByRole('button', { name: 'Criar jogo' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  return page.url();
}

/**
 * The address in the QR code of the match, as a phone that scans it opens it:
 * the owner's page shows the code it carries.
 */
export async function qrCodeUrl(owner: Page): Promise<string> {
  await expect(owner.getByRole('img', { name: 'QR Code com o link do jogo' })).toBeVisible();

  const code = await owner.getByLabel('Código do jogo').innerText();

  return `${owner.url()}?pass=${code}`;
}

export async function addGuest(page: Page, name: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Nome do jogador' }).fill(name);
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

/**
 * Picks a number card in a picker (bid or tricks won).
 */
export async function pick(page: Page, group: string, value: number): Promise<void> {
  await page
    .getByRole('radiogroup', { name: group })
    .getByRole('radio', { name: String(value), exact: true })
    .click();
}

/**
 * The owner records a value for a player by pressing their row.
 */
export async function recordFor(
  page: Page,
  list: string,
  player: string,
  action: string,
  value: number,
): Promise<void> {
  await page
    .getByRole('list', { name: list })
    .getByRole('button', { name: `${action}: ${player}` })
    .click();

  const dialog = page.getByRole('dialog');

  await dialog.getByRole('radio', { name: String(value), exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

export async function dealHand(page: Page, cards: number, lead?: string): Promise<void> {
  await page.getByRole('button', { name: 'Dar as cartas' }).click();

  const dialog = page.getByRole('dialog');
  const shown = async (): Promise<number> =>
    Number(
      (await dialog.getByRole('img', { name: /cartas?$/ }).getAttribute('aria-label'))?.split(
        ' ',
      )[0],
    );

  while ((await shown()) < cards) {
    await dialog.getByRole('button', { name: 'Mais uma carta' }).click();
  }

  while ((await shown()) > cards) {
    await dialog.getByRole('button', { name: 'Menos uma carta' }).click();
  }

  if (lead) {
    await dialog.getByRole('combobox', { name: 'Quem abre os palpites' }).click();
    await page.getByRole('option', { name: lead }).click();
  }

  await dialog.getByRole('button', { name: 'Abrir palpites' }).click();
  await expect(page.getByRole('heading', { name: 'Palpites' })).toBeVisible();
}

/**
 * The owner deals a hand and records everyone's bid and tricks won, in the
 * order given, until the hand is closed.
 */
export async function playHand(
  owner: Page,
  cards: number,
  entries: Record<string, { bid: number; tricksWon: number }>,
): Promise<void> {
  await openTab(owner, 'Mesa');
  await dealHand(owner, cards);

  for (const [player, { bid }] of Object.entries(entries)) {
    await recordFor(owner, 'Palpites', player, 'Registrar palpite', bid);
  }

  await owner.getByRole('button', { name: 'Começar as rodadas' }).click();
  await owner.getByRole('button', { name: 'Coletar resultados' }).click();

  for (const [player, { tricksWon }] of Object.entries(entries)) {
    await recordFor(owner, 'Resultados', player, 'Registrar resultado', tricksWon);
  }

  await owner.getByRole('button', { name: 'Encerrar a partida' }).click();
  await expectOpenTab(owner, 'Placar');
}

/**
 * The owner chooses an action from the menu beside the match's name.
 */
export async function chooseOwnerAction(owner: Page, action: string): Promise<void> {
  await owner.getByRole('button', { name: 'Ações do dono do jogo' }).click();
  await owner.getByRole('menuitem', { name: action }).click();
}

/**
 * The total score shown for a player on the scoreboard.
 */
export function scoreRow(page: Page, player: string) {
  return page
    .getByRole('table', { name: 'Placar acumulado do jogo' })
    .getByRole('row')
    .filter({ hasText: player });
}

/**
 * The total of each player on the scoreboard, whatever their order there.
 */
export async function expectTotals(page: Page, totals: Record<string, string>): Promise<void> {
  for (const [player, total] of Object.entries(totals)) {
    await expect(scoreRow(page, player).getByRole('cell').last()).toHaveText(total);
  }
}

/**
 * Goes back from the page of a hand to the history it was opened from, once the
 * match is there again.
 */
export async function leaveHand(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Voltar ao jogo' }).click();
  await expect(page.getByRole('heading', { name: 'Histórico de partidas' })).toBeVisible();
}

/**
 * On phones the match page shows one section at a time; on wide screens every
 * section is visible.
 */
export async function openTab(page: Page, name: 'Histórico' | 'Mesa' | 'Placar'): Promise<void> {
  const tab = page.getByRole('tab', { name });

  // While a dialog or menu closes, the page behind it is still hidden from assistive technology.
  await expect(page.locator('[role="dialog"], [role="menu"]')).toHaveCount(0);

  if (await tab.count()) {
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
}

/**
 * On phones, the tab that is open, without anyone tapping it here. Wide screens
 * have no tabs.
 */
export async function expectOpenTab(
  page: Page,
  name: 'Histórico' | 'Mesa' | 'Placar',
): Promise<void> {
  if (page.viewportSize()!.width < 900) {
    await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }
}

/**
 * On phones the tabs sit at the bottom edge of the screen, and the end of the
 * page scrolls clear of them. Wide screens have no tabs.
 */
export async function expectTabsAtBottom(page: Page): Promise<void> {
  const tabs = page.getByRole('tablist', { name: 'Seções do jogo' });
  const screen = page.viewportSize()!;

  if (screen.width >= 900) {
    await expect(tabs).toHaveCount(0);

    return;
  }

  // Short enough for the page to scroll, however few players are in it.
  await page.setViewportSize({ width: screen.width, height: 400 });
  await expect(tabs).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

  const bar = (await tabs.boundingBox())!;
  const panel = (await page.getByRole('tabpanel').boundingBox())!;

  expect(bar.y + bar.height).toBeCloseTo(400, 0);
  expect(panel.y + panel.height).toBeLessThanOrEqual(bar.y);

  await page.setViewportSize(screen);
}
