import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY diagnosis (long-session-health-1227): why the fourteenth fight did not end. Long gate. Removed in a later commit.
const SUPER = 1 << 13;
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots/long-session-stuck';

interface Pick {
  player: string;
  enemy: string;
  stage: string;
  size: string;
}
const A: Pick = { player: 'sindarosa', enemy: 'pax', stage: 'fire', size: '1' };

async function choose(page: Page, p: Pick): Promise<void> {
  await page.locator('#arcadeSize').selectOption(p.size);
  await page.getByLabel('Your race').selectOption(p.player);
  await page.getByLabel('AI race').selectOption(p.enemy);
  await page.locator('#arcadeStage').selectOption(p.stage);
}

/** The same picks as the measurement: index into the races that are not in the first fight. */
async function picker(page: Page): Promise<(i: number, stage: string, size?: string) => Pick> {
  await page.goto('/?seed=7&ff=arcade#arcade');
  const races = await page.getByLabel('Your race').evaluate<string[]>((el: unknown) => [...(el as { options: Iterable<{ value: string }> }).options].map((o) => o.value).filter((v) => v !== ''));
  const other = races.filter((r) => r !== A.player && r !== A.enemy);
  return (i, stage, size = '1') => ({ player: other[i % other.length] ?? '', enemy: other[(i + 1) % other.length] ?? '', stage, size });
}

async function pressKeys(page: Page): Promise<void> {
  const codes = await page.evaluate<Record<string, string[]>>('window.__TTE__.arena.boundCodes()');
  const keys = Object.values(codes).map((c) => c[0]).filter((c): c is string => !!c && !/Escape|Tab|Enter|Control|Meta|Alt|KeyM/.test(c));
  for (let i = 0; i < 6; i++) {
    const k = keys[i % Math.max(1, keys.length)];
    if (k) await page.keyboard.down(k);
    await framesN(page, 3);
    if (k) await page.keyboard.up(k);
  }
  await page.evaluate('window.__TTE__.arena.step(1)');
}

function state(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate<Record<string, unknown>>(`(async () => { const a = window.__TTE__.arena; if (!a) return { arena: false };
    const r = await a.rounds();
    return { tick: a.tick, paused: a.paused, timer: r && r.timer, banner: r && r.visible ? r.main : '', won: r && r.won,
      heroes: a.characters(), myBench: a.bench(), meter: a.fx().meter, texts: a.arenaTexts().map((t) => t.text) }; })()`);
}

/** The finishing blow of the runs that stopped: the foe 600 px away, twelve times. Returns what the foe had after each. */
async function farBlows(page: Page): Promise<unknown[]> {
  const results = page.locator('#arcadeResults');
  const log: unknown[] = [];
  await page.evaluate('window.__TTE__.arena.step(100)');
  for (let i = 0; i < 12; i++) {
    const after = await page.evaluate<Record<string, unknown>>(`(async () => { const a = window.__TTE__.arena; if (!a) return { ended: true };
      const me = a.characters().find((c) => c.team === 0); const foe = a.characters().find((c) => c.team === 1);
      if (!me || !foe) { a.step(200); return { ended: false, waiting: true }; }
      a.setRoundsWon(1, 0); a.place(me.id, 300, 360, 0); a.place(foe.id, 900, 360, 4); a.setMeter(0, 3000); a.setHp(foe.id, 1);
      a.step(1, [${String(SUPER)}, 0]); const meterAfterPress = a.fx().meter[0]; a.step(300);
      const now = a.characters(); const f = now.find((c) => c.id === foe.id); const m = now.find((c) => c.id === me.id);
      return { ended: false, tick: a.tick, meterAfterPress, me: m && [m.x, m.y, m.w, m.hp], foe: f ? [f.x, f.y, f.w, f.hp] : 'gone' }; })()`);
    log.push(after);
    if (after['ended'] === true) break;
    await framesN(page, 3);
    if (await results.isVisible()) break;
  }
  return log;
}

/** Steps with `cmds` and no other help until the results show, at most 30000 ticks. */
async function playOut(page: Page, cmds: string): Promise<{ ticks: number; ended: boolean; results: string }> {
  const results = page.locator('#arcadeResults');
  let ticks = 0;
  while (ticks < 30_000 && !(await results.isVisible())) {
    await page.evaluate(`window.__TTE__.arena?.step(500, ${cmds})`);
    ticks += 500;
    await framesN(page, 3);
  }
  const ended = await results.isVisible();
  return { ticks, ended, results: ended ? (await results.innerText()).slice(0, 300) : '' };
}

async function diagnose(page: Page, label: string, pick: Pick, cmds: string): Promise<void> {
  await pressKeys(page);
  const before = await state(page);
  const blows = await farBlows(page);
  const stuck = !(await page.locator('#arcadeResults').isVisible());
  const out: Record<string, unknown> = { label, pick, before, blows, stuck };
  const save = (): void => { writeFileSync(`${DIR}/stuck-${label}.json`, JSON.stringify(out, null, 1)); };
  if (stuck) {
    out['stuckState'] = await state(page);
    await page.screenshot({ path: `${DIR}/stuck-${label}.png` });
    await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
    out['after60Ticks'] = await state(page);
    save();
    out['playOut'] = { cmds, ...(await playOut(page, cmds)) };
  }
  save();
  console.log(`${label} ${JSON.stringify({ pick, stuck, playOut: out['playOut'] })}`);
}

test('the fourteenth pick as the first fight of a fresh page', async ({ page }) => {
  test.setTimeout(240_000);
  mkdirSync(DIR, { recursive: true });
  await page.setViewportSize({ width: 640, height: 360 });
  const pickOf = await picker(page);
  const pick = pickOf(7, 'water', '2');
  await choose(page, pick);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  // Both sides left to their own agents: the computer fights an idle player to a normal knock-out.
  await diagnose(page, 'fresh', pick, '[undefined, undefined]');
});

test('the fourteenth fight of one page', async ({ page }) => {
  test.setTimeout(480_000);
  mkdirSync(DIR, { recursive: true });
  await page.setViewportSize({ width: 640, height: 360 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  const pickOf = await picker(page);
  const changes: Record<number, Pick> = { 6: pickOf(0, 'water'), 9: pickOf(2, 'air'), 11: pickOf(4, 'earth', '2'), 14: pickOf(7, 'water', '2') };
  let pick = A;
  for (let fight = 1; fight <= 14; fight++) {
    const change = changes[fight];
    if (fight === 1) {
      await choose(page, A);
      await page.getByRole('button', { name: 'Fight!' }).click();
    } else if (change) {
      pick = change;
      await page.locator('#arcadeChange').click();
      await choose(page, pick);
      await page.getByRole('button', { name: 'Fight!' }).click();
    } else if (fight === 8 || fight === 13) {
      await page.evaluate(`window.location.hash = '#main'`);
      await page.evaluate('window.__TTE__.settled()');
      await framesN(page, 10);
      await page.evaluate(`window.location.hash = '#arcade'`);
      await page.getByRole('button', { name: 'Fight!' }).click();
    } else {
      await page.locator('#arcadeRematch').click();
    }
    await waitForArena(page);
    console.log(`starting fight ${String(fight)} ${pick.player} v ${pick.enemy} ${pick.stage} ${pick.size}`);
    if (fight === 14) break;
    await pressKeys(page);
    await farBlows(page);
    await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 20_000 });
    await page.evaluate('window.__TTE__.settled()');
    await framesN(page, 10);
  }
  // Time alone: no commands on either side.
  await diagnose(page, 'fourteenth', pick, '[0, 0]');
  expect(errors).toEqual([]);
});
