import { expect, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { test } from './support/test';
import { frames, framesN, waitFor, waitForArena } from './support/wait';

// TEMPORARY (morning-fixes-in-a-browser-1228): look at this morning's fixes in the real game. Removed in a later commit.
const dir = process.env['SHOT_DIR'];
const note = (...a: unknown[]): void => { console.log('NOTE', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))); };
const shot = async (page: Page, name: string): Promise<void> => {
  await frames(page);
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, timeout: 90_000 });
};
const ev = <T>(page: Page, js: string): Promise<T> => page.evaluate<T>(js);
const route = (page: Page): Promise<string> => ev(page, `window.__TTE__.state().mountedRoute + ' | ' + window.location.hash`);
const clicks = (page: Page): Promise<string[]> => ev(page, `window.__clicks.splice(0)`);
const where = (page: Page): Promise<string> =>
  ev(page, `(() => { const h = document.querySelector('h1'); return [window.location.hash, h && h.textContent, document.getElementById('arcadeResults') ? 'RESULTS' : '', document.getElementById('game') ? 'BATTLE' : ''].join(' | '); })()`);

test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(`window.__clicks = []; document.addEventListener('click', (e) => { const t = e.target.closest ? e.target.closest('button,a,summary,label,select') : null; window.__clicks.push(e.detail + ':' + (t ? (t.id || t.textContent.trim().slice(0, 30)) : e.target.nodeName + '.' + e.target.className)); }, true);`);
});

async function versusLocal(page: Page, url: string, team: '1' | '2', one: string[], two: string[]): Promise<void> {
  await page.goto(url);
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption(team);
  for (const [i, h] of one.entries()) await page.getByLabel(`Player 1 hero ${String(i + 1)}`).selectOption(h);
  for (const [i, h] of two.entries()) await page.getByLabel(`Player 2 hero ${String(i + 1)}`).selectOption(h);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

const REAL = '/?seed=7&ff=arcade#arcade';
const paused = (page: Page, on: boolean): Promise<void> => waitFor(page, `paused ${String(on)}`, `window.__TTE__.state().paused === ${String(on)}`);

/** A real double-click: two presses on the same spot, about 100 ms apart, the second with click count 2. */
async function humanDouble(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await framesN(page, 6);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await framesN(page, 30);
}

test('1 double-clicks after the pause menu and results', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, REAL, '1', ['sindarosa'], ['fiara']);
  await page.keyboard.press('Escape');
  await paused(page, true);
  await page.locator('#pauseGiveUp').click();
  await framesN(page, 40);
  await clicks(page);
  await humanDouble(page, '#pauseGiveUp');
  note('give up, human dblclick', await clicks(page), await where(page));
  await clicks(page);
  await humanDouble(page, '#arcadeChange');
  note('Change fighters, human dblclick', await clicks(page), await where(page), await ev<string>(page, `[...document.querySelectorAll('select')].slice(0, 6).map((s) => s.value).join(',')`));
  await shot(page, '1-after-change-dblclick-fixed');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.keyboard.press('Escape');
  await paused(page, true);
  await clicks(page);
  await humanDouble(page, '#pauseExit');
  note('Quit to menu, human dblclick', await clicks(page), await route(page));
  for (const name of ['World Tour', 'Versus', 'Online', 'Settings', 'Help']) {
    await page.goto('/?seed=7&ff=arcade#main');
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).waitFor();
    await clicks(page);
    await humanDouble(page, `button:has-text("${name}")`);
    note('menu dblclick', name, await clicks(page), await route(page));
    const back = page.locator('a:visible', { hasText: /Back|Main Menu/ }).first();
    if (await back.count()) {
      await humanDouble(page, 'a:visible:has-text("Main Menu"), a:visible:has-text("Back")');
      note('back dblclick', name, await clicks(page), await route(page));
    }
  }
  await page.goto('/?seed=7&ff=arcade#main');
  await page.getByRole('button', { name: /^Settings/ }).focus();
  await page.keyboard.down('Enter');
  for (let i = 0; i < 6; i++) { await framesN(page, 4); await page.keyboard.down('Enter'); }
  await page.keyboard.up('Enter');
  await framesN(page, 20);
  note('held Enter on Settings', await route(page), await ev<string>(page, `document.activeElement.textContent.slice(0, 30)`));
  expect(errors).toEqual([]);
});

const RUN = '{"v":1,"seed":7,"hero":["fiara","rokcore","curomo"],"stage":3,"continues":3,"status":"playing","bonusOwed":true}';

test('2 the end of the Bonus Stage under double-clicks and mashing', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#main');
  const enter = async (): Promise<void> => {
    await ev(page, `localStorage.setItem('tte.tour.v1', ${JSON.stringify(RUN)})`);
    await page.goto('/?seed=7&ff=arcade#main');
    await page.goto('/?seed=7&ff=arcade#tour');
    await page.getByRole('button', { name: 'Resume' }).click();
    await page.locator('#bonusStage').waitFor();
    await framesN(page, 20);
  };
  const left = page.locator('.bonusTarget:not([disabled])');
  await enter();
  while ((await left.count()) > 1) await left.first().click();
  await clicks(page);
  await humanDouble(page, '.bonusTarget:not([disabled])');
  note('mouse: dblclick on the last target', await clicks(page), await where(page), String(await page.locator('#bonusResult').count()));
  await page.locator('#bonusContinue').click();
  await framesN(page, 10);
  note('mouse: then Continue', await where(page));
  for (const key of ['Enter', 'Space']) {
    await enter();
    await left.first().focus();
    let presses = 0;
    while ((await left.count()) > 0) { await page.keyboard.press(key); presses++; await framesN(page, 6); if (presses > 30) break; }
    for (let i = 0; i < 6; i++) { await page.keyboard.press(key); await framesN(page, 6); }
    note(`${key}: ${String(presses)} presses smashed all, 6 more`, await where(page), String(await page.locator('#bonusResult').count()));
    if (key === 'Enter') await shot(page, '2-bonus-result-after-mash');
    await framesN(page, 60);
    await page.keyboard.press(key);
    await framesN(page, 10);
    note(`${key}: after a rest`, await where(page), String(await page.locator('#bonusResult').count()));
  }
  expect(errors).toEqual([]);
});

/** Steps with the held keys, one tick at a time, adding up the health each side lost, until the round card is up or `n` ticks. */
const FIGHT = `async (n, keep) => {
  const a = window.__TTE__.arena;
  const hp = () => { const m = {}; for (const c of a.characters()) m[c.team] = c.hp; return m; };
  const lost = [0, 0];
  for (let i = 0; i < n; i++) {
    const before = hp();
    if (keep) { for (const c of a.characters()) a.place(c.id, c.team === 0 ? 500 : 640, 360, c.team === 0 ? 0 : 4); }
    a.stepLive(1);
    const after = hp();
    for (const t of [0, 1]) lost[t] += Math.max(0, (before[t] || 0) - (after[t] || 0));
    if (i % 10 === 9) { const r = await a.rounds(); if (r.result.visible) break; }
  }
  return { lost, hp: hp() };
}`;
interface Fought { lost: [number, number]; hp: Record<string, number> }
const fight = (page: Page, n: number, keep = true): Promise<Fought> => ev<Fought>(page, `(${FIGHT})(${String(n)}, ${String(keep)})`);
const card = (page: Page): Promise<unknown> =>
  ev(page, `window.__TTE__.arena.rounds().then((r) => ({ title: r.result.title, headline: r.result.headline, lines: r.result.lines, won: r.won, main: r.main }))`);

test('4 damage on both sides', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, `${START}&ff=arcade#arcade`, '1', ['sindarosa'], ['sindarosa']);
  await ev(page, `window.__TTE__.arena.step(91)`);
  await page.keyboard.down('KeyU');
  const a = await fight(page, 100);
  await page.keyboard.up('KeyU');
  await page.keyboard.down('Space');
  const [p2] = await characters(page, 1);
  const b = await fight(page, 60);
  await ev(page, `(() => { const a = window.__TTE__.arena; a.setHp(${String(p2?.id)}, 7); a.step(1); })()`);
  const c = await fight(page, 600);
  await page.keyboard.up('Space');
  note('lost by [P1,P2]', [a.lost[0] + b.lost[0] + c.lost[0], a.lost[1] + b.lost[1] + c.lost[1]], 'hp', c.hp);
  note('card', await card(page));
  expect(errors).toEqual([]);
});

test('5 round 2 starts clean', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, `${START}&ff=arcade#arcade`, '2', ['curomo', 'fiara'], ['sindarosa', 'rokcore']);
  await ev(page, `window.__TTE__.arena.ageFx(true)`);
  await ev(page, `window.__TTE__.arena.step(91)`);
  await ev(page, `window.__TTE__.arena.step(4380)`);
  const [p1] = await characters(page, 0);
  const [p2] = await characters(page, 1);
  if (!p1 || !p2) throw new Error('no fighters');
  await ev(page, `(() => { const a = window.__TTE__.arena; a.place(${String(p1.id)}, 500, 360, 0); a.place(${String(p2.id)}, 620, 360, 4); a.setHp(3, 20); })()`);
  await page.keyboard.down('Digit2');
  await fight(page, 8, false);
  await page.keyboard.up('Digit2');
  await fight(page, 45, false);
  await page.keyboard.down('BracketRight');
  await fight(page, 3, false);
  await page.keyboard.up('BracketRight');
  await ev(page, `(() => { const a = window.__TTE__.arena; a.place(${String(p1.id)}, 150, 360, 4); a.place(${String(p2.id)}, 1100, 200, 0); })()`);
  await page.keyboard.down('KeyU');
  await page.keyboard.down('Space');
  await fight(page, 12, false);
  await shot(page, '5-round1-busy');
  const probe = `Promise.all([window.__TTE__.arena.statusFx(), window.__TTE__.arena.ccFx()]).then(([s, c]) => ({ s, c, numbers: window.__TTE__.arena.fx().numbers, traps: window.__TTE__.arena.traps() }))`;
  note('r1 busy probes', await ev(page, probe));
  await fight(page, 60, false);
  await page.keyboard.up('KeyU');
  await page.keyboard.up('Space');
  note('r1 card', await card(page));
  await shot(page, '5-round1-end');
  for (let i = 0; i < 40; i++) {
    await ev(page, `window.__TTE__.arena.step(5)`);
    if (await ev<boolean>(page, `window.__TTE__.arena.rounds().then((r) => r.main === 'ROUND 2')`)) break;
  }
  await framesN(page, 4);
  note('r2 start probes', await ev(page, probe), await card(page));
  await shot(page, '5-round2-first');
  await ev(page, `window.__TTE__.arena.step(20)`);
  await shot(page, '5-round2-later');
  expect(errors).toEqual([]);
});

test('6 the Lavax drill from Learn this hero, with real keys', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.locator('.heroTile', { hasText: 'Lavax' }).first().click();
  await page.locator('summary.heroDetailsTitle:visible').first().click();
  await page.locator('summary.heroLessonTitle:visible').first().click();
  await page.locator('button.heroPractise:visible').first().click();
  await waitForArena(page);
  const title = page.locator('#tutorialTitle');
  const titleNow = (): Promise<string> => ev(page, `(document.getElementById('tutorialTitle')?.textContent ?? '') + ' | ' + (document.getElementById('tutorialCard')?.textContent ?? '').slice(0, 260)`);
  const near = `(() => { const a = window.__TTE__.arena; const cs = a.characters(); const me = cs.find((c) => c.team === 0); const foe = cs.find((c) => c.team === 1); if (me && foe) a.place(me.id, foe.x - 110, foe.y, 0); })()`;
  await framesN(page, 120);
  note('drill 1', await titleNow());
  // Hold both the heal key and the attack key from the start, as an eager player does.
  const until = async (text: string, keys: string[], tries: number): Promise<void> => {
    for (let i = 0; i < tries; i++) {
      if (((await title.textContent().catch(() => '')) ?? '').includes(text)) break;
      await ev(page, near);
      for (const k of keys) await page.keyboard.down(k);
      await framesN(page, 20);
      for (const k of keys) await page.keyboard.up(k);
      await framesN(page, 6);
    }
    note('now', await titleNow());
  };
  await until('Drill 2', ['Digit1'], 60);
  await shot(page, '6-drill2');
  await page.keyboard.down('Digit2');
  await waitFor(page, 'drill 3 with the heal key held', `(document.getElementById('tutorialTitle')?.textContent ?? '').includes('Drill 3')`, { timeout: 45_000 }).catch((e: unknown) => { note(String(e).slice(0, 200)); });
  await page.keyboard.up('Digit2');
  note('after heal', await titleNow());
  const lit = `window.__TTE__.arena.actionSlots().some((s) => s.kind === 'super' && s.highlight)`;
  const state = `JSON.stringify({ meter: window.__TTE__.arena.fx().meter, hp: window.__TTE__.arena.characters().map((c) => c.hp), title: document.getElementById('tutorialTitle')?.textContent })`;
  const started = Date.now();
  for (let i = 0; Date.now() - started < 270_000; i++) {
    if (await ev<boolean>(page, lit)) break;
    await ev(page, near);
    await page.keyboard.down('Digit1');
    await framesN(page, 12);
    await page.keyboard.up('Digit1');
    await framesN(page, 3);
    if (i % 10 === 0) note('super fill', String(Math.round((Date.now() - started) / 1000)), await ev<string>(page, state));
  }
  note('super lit', String(await ev<boolean>(page, lit)), await ev<string>(page, state));
  await shot(page, '6-super-lit');
  await ev(page, near);
  await page.keyboard.down('KeyX');
  await framesN(page, 10);
  await page.keyboard.up('KeyX');
  await framesN(page, 60);
  note('after super', await titleNow(), await ev<string>(page, `document.getElementById('tutorialCard')?.textContent ?? document.querySelector('#battle')?.textContent ?? ''`));
  await shot(page, '6-done');
  expect(errors).toEqual([]);
});
