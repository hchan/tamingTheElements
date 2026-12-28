import { test, type Page } from '@playwright/test';
import { START, tapTourSplash } from './parity/helpers';
import { stageHazardCase } from './support/stage-hazard-cases';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY diagnostics for weekly-run-reds-1228; removed before the branch is done.
const log = (k: string, v: unknown): void => { console.log(`DIAG ${k} ${JSON.stringify(v)}`); };
const WEATHER = 1 << 14;
const SUPER = 1 << 13;

async function fan(page: Page): Promise<void> {
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=fiara&foe=echo`);
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(100)');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 760, 360, 0); a.place(f.id, 900, 360, 4); a.setMeter(0, 1000); a.step(1); })()`);
  await framesN(page, 30);
}

test('diag shake: per frame samples from the landing tick', async ({ page }) => {
  test.setTimeout(180_000);
  for (let run = 0; run < 2; run++) {
    await fan(page);
    log('shake', await page.evaluate(`new Promise((done) => { const a = window.__TTE__.arena; const out = []; let prev = performance.now(); const t0 = prev;
      const hp = () => a.characters()[1].hp; const before = hp(); a.step(1, [${String(SUPER)}, 0]);
      const rec = () => { const n = performance.now(); const f = a.hitFx(); out.push([Math.round(n - t0), Math.round(n - prev), a.shaking(), f.shakeX, f.shakeY]); prev = n; };
      rec(); let i = 0; const loop = () => { rec(); if (++i < 8) requestAnimationFrame(loop); else done({ lost: before - hp(), out }); }; requestAnimationFrame(loop); })`));
  }
  // The spec's own flow: a round trip between each read.
  await fan(page);
  const t0 = Date.now();
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(SUPER)}, 0])`);
  await page.evaluate<number>('window.__TTE__.arena.characters()[1].hp');
  await page.evaluate('window.__TTE__.arena.camera()');
  const seen: unknown[] = [[Date.now() - t0, await page.evaluate('window.__TTE__.arena.shaking()')]];
  for (let i = 0; i < 6; i++) {
    await framesN(page, 2);
    seen.push([Date.now() - t0, await page.evaluate('window.__TTE__.arena.hitFx().shakeX')]);
  }
  log('shake-roundtrips', seen);
});

test('diag terrain: chips, bodies and gems when a fighter steps on the shown chip', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(111)`);
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate(`window.__TTE__.arena.step(60)`);
  const dump = async (k: string): Promise<void> => {
    await framesN(page, 2);
    log(k, await page.evaluate(`Promise.all([window.__TTE__.arena.terrain(), window.__TTE__.arena.gems()]).then(([t, g]) => ({ stage: t.stage, chips: t.chips, bodies: t.bodies, gems: g && g.gems }))`));
  };
  await page.evaluate(`(() => { const a = window.__TTE__.arena; for (const c of a.characters()) a.place(c.id, c.team === 0 ? 60 : 1100, 640, 0); a.step(1); })()`);
  for (let i = 0; i < 8; i++) await framesN(page, 2);
  await dump('terrain-parked');
  const first = await page.evaluate<{ x: number; y: number; w: number }>(`window.__TTE__.arena.terrain().then((t) => t.chips.filter((c) => c.alpha > 0)[0])`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const me = a.characters().find((c) => c.team === 0); a.place(me.id, ${String(first.x + first.w / 2 - 40)}, ${String(first.y - 20)}, 0); a.step(1); })()`);
  for (let i = 0; i < 8; i++) await dump(`terrain-near-${String(i)}`);
});

for (const [element, hero, stage] of [['water', 'curomo', 2], ['earth', 'rokcore', 3], ['air', 'echo', 4]] as const) {
  test(`diag hazard ${element}: what the announcer spoke`, async ({ page }) => {
    test.setTimeout(240_000);
    let failed = '';
    await stageHazardCase(page, element, hero, stage).catch((e: unknown) => { failed = String(e).slice(0, 300); });
    log(`hazard-${element}`, { failed, history: await page.evaluate('window.__TTE__.announcer.history()'), region: await page.locator('#liveRegion').textContent() });
  });
}

test('diag splash: how long the tour splash lives and how long the page stalls', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('sindarosa');
  await page.getByLabel('Hero 2').selectOption('pax');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.evaluate(`(() => { const w = window; w.__diag = []; const t0 = performance.now(); let had = false; let prev = t0;
    new MutationObserver(() => { const has = !!document.getElementById('tourSplash'); if (has !== had) { had = has; w.__diag.push([has ? 'splash' : 'gone', Math.round(performance.now() - t0)]); } }).observe(document.body, { childList: true, subtree: true });
    const loop = () => { const n = performance.now(); if (n - prev > 500) w.__diag.push(['stall', Math.round(prev - t0), Math.round(n - prev)]); prev = n; if (n - t0 < 30000) requestAnimationFrame(loop); }; requestAnimationFrame(loop); })()`);
  await page.getByRole('button', { name: 'Fight' }).click();
  const t0 = Date.now();
  let failed = '';
  await tapTourSplash(page).catch((e: unknown) => { failed = String(e).slice(0, 600); });
  log('splash-click', { ms: Date.now() - t0, failed });
  await waitForArena(page);
  log('splash-timeline', await page.evaluate('window.__diag'));
});
