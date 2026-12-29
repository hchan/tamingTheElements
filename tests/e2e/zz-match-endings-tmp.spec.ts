// Temporary picture spec (match-endings-not-pictured-1229): removed before the branch is finished.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { frames, framesN, waitForArena } from './support/wait';

const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
const RUN = 1 << 16;
const PRIMARY = 1 << 4;
test.describe.configure({ retries: 0 });

interface Rounds { main: string; sub: string; timer: string; won: number[]; result: { visible: boolean; alpha: number; kicker: string; title: string; headline: string; lines: string[]; tone: string } }

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

const rounds = (page: Page): Promise<Rounds> => page.evaluate<Rounds>('window.__TTE__.arena.rounds()');
const step = (page: Page, n: number, a = 0, b = 0): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(a)}, ${String(b)}])`);
/** Steps until a result card with this kicker is up. */
async function untilCard(page: Page, kicker: string): Promise<Rounds> {
  const r = await page.evaluate<Rounds | null>(`(async () => { const a = window.__TTE__.arena;
    for (let i = 0; i < 1200; i++) { const r = await a.rounds(); if (r.result.visible && r.result.kicker.startsWith(${JSON.stringify(kicker)})) return r; a.step(10); }
    return null; })()`);
  if (!r) throw new Error(`no card ${kicker}: ${JSON.stringify(await rounds(page))}`);
  return r;
}
const said = (page: Page): Promise<string[]> => page.evaluate<string[]>('window.__said');
function log(name: string, value: unknown): void {
  console.log(`SEEN ${name} ${JSON.stringify(value)}`);
}

async function start(page: Page, size: string, p1: string, p2: string): Promise<void> {
  await page.addInitScript(`(() => {
    window.__said = [];
    new MutationObserver(() => { for (const n of document.querySelectorAll('[aria-live]')) { const t = n.textContent.trim(); if (t && window.__said[window.__said.length - 1] !== t) window.__said.push(t); } })
      .observe(document, { subtree: true, childList: true, characterData: true });
    // The match card leaves for the results 1.6 s of wall clock after the last tick: too short for a SwiftShader picture.
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...rest) => real(fn, ms === 1600 ? 12000 : ms, ...rest);
  })()`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption(size);
  await page.getByLabel('Arena').selectOption('air');
  await page.getByLabel('Player 1 hero 1').selectOption(p1);
  await page.getByLabel('Player 2 hero 1').selectOption(p2);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

test('a two-player match drawn on rounds, through sudden death', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await start(page, '1', 'fiara', 'sindarosa');
  for (const [n, kicker] of [[1, 'ROUND 1'], [2, 'ROUND 2']] as const) {
    log(`draw-card-${String(n)}`, await untilCard(page, kicker));
    await step(page, 12);
    await shot(page, `draw-round${String(n)}-card`);
  }
  // The sudden death call, then its last seconds.
  await step(page, 90);
  log('draw-sudden-intro', await rounds(page));
  await shot(page, 'draw-sudden-intro');
  await step(page, 1200);
  log('draw-sudden-late', await rounds(page));
  await shot(page, 'draw-sudden-late');
  log('draw-match-card', await untilCard(page, 'MATCH'));
  await shot(page, 'draw-match-card');
  log('draw-said', await said(page));
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 40_000 });
  await shot(page, 'draw-results-first');
  await framesN(page, 90);
  await shot(page, 'draw-results-later');
  log('draw-results-text', await page.locator('#arcadeResults').innerText());
  log('draw-results-said', await said(page));
  expect(errors).toEqual([]);
});

test('time over in a two-player 3v3: each side wins one and the card names it', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await start(page, '3', 'fiara', 'brazgor');
  for (const [n, loser] of [[1, 1], [2, 0], [3, 0]] as const) {
    await step(page, 100);
    const c = (await characters(page, loser))[0];
    if (!c) throw new Error('no fighter');
    await page.evaluate(`window.__TTE__.arena.setHp(${String(c.id)}, ${String(Math.floor(c.hp / 2))})`);
    log(`time-card-${String(n)}`, await untilCard(page, n === 3 ? 'MATCH' : `ROUND ${String(n)}`));
    if (n !== 3) await step(page, 12);
    await shot(page, `time-${String(n)}-p${String(2 - loser)}-wins`);
  }
  log('time-said', await said(page));
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 40_000 });
  await framesN(page, 90);
  await shot(page, 'time-results');
  log('time-results-text', await page.locator('#arcadeResults').innerText());
  expect(errors).toEqual([]);
});

test('Reduce motion: the run cue, the stun break and the time-over card', async ({ page }) => {
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = collectErrors(page);
  await start(page, '1', 'fiara', 'brazgor');
  await step(page, 300);
  const [a] = await characters(page, 0);
  const [b] = await characters(page, 1);
  if (!a || !b) throw new Error('both fighters');
  const place = (x1: number, x2: number): Promise<unknown> =>
    page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(a.id)}, ${String(x1)}, 360, 0); a.place(${String(b.id)}, ${String(x2)}, 360, 4); })()`);
  log('rm-attr', await page.evaluate('({ ...document.documentElement.dataset, media: matchMedia("(prefers-reduced-motion: reduce)").matches })'));
  await place(560, 760);
  await step(page, 1, RUN, 0);
  for (const t of [1, 2]) {
    await step(page, 12);
    log(`rm-run-${String(t)}`, { c: await characters(page, 0), d: await page.evaluate('window.__TTE__.arena.defence()') });
    await shot(page, `rm-run-${String(t)}`);
  }
  // Wait out the run and its cooldown, then let Player 2 hit and break out on the next tick.
  await step(page, 500);
  await place(600, 690);
  const hit = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const hp = () => a.characters().find((c) => c.id === ${String(a.id)}).hp;
    const before = hp(); for (let i = 0; i < 300; i++) { a.step(1, [0, i % 20 === 0 ? ${String(PRIMARY)} : 0]); if (hp() < before) return i; } return -1; })()`);
  log('rm-hit-tick', hit);
  await step(page, 1, RUN, 0);
  let at = 0;
  for (const t of [2, 14, 30]) {
    await step(page, t - at);
    at = t;
    log(`rm-break-${String(t)}`, await page.evaluate('window.__TTE__.arena.defence()'));
    await shot(page, `rm-break-${String(t)}`);
  }
  await step(page, 200);
  const foe = (await characters(page, 1))[0];
  if (!foe) throw new Error('no foe');
  await page.evaluate(`window.__TTE__.arena.setHp(${String(foe.id)}, ${String(Math.floor(foe.hp / 2))})`);
  let card = await untilCard(page, 'ROUND 1');
  log('rm-card-0', card);
  await shot(page, 'rm-card-first');
  await step(page, 25);
  card = await rounds(page);
  log('rm-card-25', card);
  await shot(page, 'rm-card-later');
  log('rm-said', await said(page));
  expect(errors).toEqual([]);
});
