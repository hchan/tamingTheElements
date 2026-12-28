import { expect, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { test } from './support/test';
import { frames, framesN, waitFor, waitForArena } from './support/wait';

// TEMPORARY (morning-fixes-in-a-browser-1228): look at this morning's fixes in the real game. Removed in a later commit.
const dir = process.env['SHOT_DIR'];
const note = (...a: unknown[]): void => { console.log('NOTE', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))); };
const shot = async (page: Page, name: string): Promise<void> => {
  await frames(page);
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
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
const dialogText = (page: Page): Promise<string> =>
  ev(page, `(() => { const d = document.querySelector('.pauseDialog'); return d && !d.parentElement.hidden ? [...d.querySelectorAll('button,a')].map((b) => b.textContent).join(', ') + ' | focus=' + document.activeElement.textContent.slice(0, 40) : 'no dialog'; })()`);

test('1 pause menu, two players', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, REAL, '1', ['sindarosa'], ['fiara']);
  await page.keyboard.press('Escape');
  await paused(page, true);
  note('dialog', await dialogText(page));
  await shot(page, '1-pause-two');
  const tick = await ev<number>(page, `window.__TTE__.state().tick`);
  await framesN(page, 30);
  expect.soft(await ev<number>(page, `window.__TTE__.state().tick`)).toBe(tick);
  await page.keyboard.press('Escape');
  await paused(page, false);
  note('escape resumed');
  await ev(page, `window.dispatchEvent(new Event('blur'))`);
  await paused(page, true);
  await ev(page, `window.dispatchEvent(new Event('focus'))`);
  await framesN(page, 20);
  note('after refocus', await dialogText(page));
  await page.mouse.click(20, 20);
  note('after backdrop click', await dialogText(page));
  await page.locator('#pauseGiveUp').click();
  note('armed', await dialogText(page));
  await page.keyboard.press('Escape');
  await paused(page, false);
  await page.keyboard.press('Escape');
  await paused(page, true);
  note('reopened', await dialogText(page));
  // Player 1 gives up: arm with one click, answer with a double-click.
  await page.locator('#pauseGiveUp').click();
  await framesN(page, 40);
  await clicks(page);
  await page.locator('#pauseGiveUp').dblclick();
  await framesN(page, 30);
  note('P1 gave up via dblclick: clicks', await clicks(page), await where(page));
  await shot(page, '1-p1-gave-up');
  expect.soft(await page.locator('#arcadeResults h1').textContent()).toBe('Player 2 wins!');

  await page.locator('#arcadeRematch').click();
  await waitForArena(page);
  await page.keyboard.press('Escape');
  await paused(page, true);
  await page.locator('#pauseGiveUpTwo').focus();
  await page.keyboard.down('Enter');
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await framesN(page, 10);
  note('held Enter on P2 give up', await dialogText(page), await where(page));
  await page.keyboard.press('Enter');
  await framesN(page, 30);
  note('P2 gave up', await where(page));
  expect.soft(await page.locator('#arcadeResults h1').textContent()).toBe('Player 1 wins!');

  // Double-click on Change fighters, then on the pause menu's Restart and Quit to menu.
  await clicks(page);
  await page.locator('#arcadeChange').dblclick();
  await framesN(page, 30);
  note('dblclick Change fighters: clicks', await clicks(page), await where(page));
  await shot(page, '1-after-change-dblclick');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.keyboard.press('Escape');
  await paused(page, true);
  await clicks(page);
  await page.locator('#pauseExit').dblclick();
  await framesN(page, 30);
  note('dblclick Quit to menu: clicks', await clicks(page), await route(page));
  expect(errors).toEqual([]);
});

async function knockOut(page: Page, team: number): Promise<void> {
  const [who] = await characters(page, team);
  await ev(page, `(() => { const a = window.__TTE__.arena; a.setHp(${String(who?.id)}, 0); a.step(1); })()`);
  await ev(page, `window.__TTE__.arena.step(210)`);
}

test('3 held keys into the result screen', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, `${START}&ff=arcade#arcade`, '1', ['sindarosa'], ['sindarosa']);
  for (const key of ['Enter', 'Space']) {
    await ev(page, `window.__TTE__.arena.step(91)`);
    await page.keyboard.down(key);
    await knockOut(page, 1);
    await ev(page, `window.__TTE__.arena.step(91)`);
    await knockOut(page, 1);
    await page.locator('#arcadeResults').waitFor();
    for (let i = 0; i < 5; i++) await page.keyboard.down(key);
    await page.keyboard.up(key);
    await framesN(page, 20);
    note(`held ${key} from the fight`, await where(page), await ev<string>(page, `document.activeElement.id`));
    expect.soft(await page.locator('#arcadeResults').count()).toBe(1);
    if (key === 'Enter') {
      await clicks(page);
      await page.locator('#arcadeRematch').dblclick();
      await waitForArena(page);
      note('dblclick Rematch: clicks', await clicks(page), await where(page));
    }
  }
  await page.locator('#arcadeChange').focus();
  await page.keyboard.down('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await framesN(page, 20);
  note('held Enter on Change fighters', await where(page), await ev<string>(page, `document.activeElement.textContent.slice(0, 40)`));
  expect(errors).toEqual([]);
});

test('3 held keys and double-clicks on the menus', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#main');
  await waitFor(page, 'main', `window.__TTE__.state().mountedRoute === '#main'`);
  const hrefs = await ev<string[]>(page, `[...document.querySelectorAll('#app a[href^="#"], main a[href^="#"], .menuPage a[href^="#"]')].map((a) => a.getAttribute('href')).filter((v, i, all) => all.indexOf(v) === i)`);
  note('main menu links', hrefs);
  for (const href of hrefs) {
    await page.goto(`/?seed=7&ff=arcade#main`);
    const link = page.locator(`a[href="${href}"]`).first();
    await link.waitFor();
    await clicks(page);
    await link.dblclick();
    await framesN(page, 40);
    note('dblclick', href, await clicks(page), await route(page));
    const back = page.getByRole('link', { name: /Back|Main Menu/ }).first();
    if (await back.isVisible()) {
      await back.dblclick();
      await framesN(page, 40);
      note('dblclick back from', href, await clicks(page), await route(page));
    }
    await page.goto(`/?seed=7&ff=arcade#main`);
    await link.waitFor();
    await link.focus();
    await page.keyboard.down('Enter');
    for (let i = 0; i < 6; i++) { await framesN(page, 4); await page.keyboard.down('Enter'); }
    await page.keyboard.up('Enter');
    await framesN(page, 20);
    note('held Enter', href, await route(page));
  }
  expect(errors).toEqual([]);
});

const RUN = '{"v":1,"seed":7,"hero":["fiara","rokcore","curomo"],"stage":3,"continues":3,"status":"playing","bonusOwed":true}';
const bonus = (page: Page): Promise<string> =>
  ev(page, `(() => { const s = document.querySelector('#bonusStage .bonusStatus'); return (s ? s.textContent : 'no stage') + ' | smashed=' + document.querySelectorAll('.bonusTarget:disabled').length + ' | dialog=' + !!document.querySelector('#pauseOverlay') + ' | focus=' + document.activeElement.textContent.slice(0, 30); })()`);

test('2 World Tour Bonus Stage pause', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#main');
  await ev(page, `localStorage.setItem('tte.tour.v1', ${JSON.stringify(RUN)})`);
  const enter = async (): Promise<void> => {
    await page.goto('/?seed=7&ff=arcade#tour');
    await page.getByRole('button', { name: 'Resume' }).click();
    await page.locator('#bonusStage').waitFor();
  };
  await enter();
  await framesN(page, 90);
  note('running', await bonus(page));
  await page.keyboard.press('Escape');
  note('escaped', await bonus(page));
  await shot(page, '2-bonus-paused');
  await framesN(page, 180);
  note('180 frames later', await bonus(page));
  const box = await page.locator('.bonusTarget').first().boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  note('mouse click on a target while paused', await bonus(page));
  await page.locator('#pauseResume').click();
  await framesN(page, 90);
  note('resumed by click', await bonus(page));
  await page.keyboard.press('Shift+P');
  note('Shift P', await bonus(page));
  await page.keyboard.press('Enter');
  note('Enter on Resume', await bonus(page));
  await ev(page, `window.dispatchEvent(new Event('blur'))`);
  await ev(page, `window.dispatchEvent(new Event('focus'))`);
  note('blur then focus', await bonus(page));
  await page.keyboard.press('Escape');
  note('Escape resumes', await bonus(page));
  await page.locator('.bonusTarget:not([disabled])').first().focus();
  await page.keyboard.down('Enter');
  for (let i = 0; i < 6; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  note('held Enter on a target', await bonus(page));
  await page.keyboard.press('Escape');
  await clicks(page);
  await page.locator('#pauseExit').dblclick();
  await framesN(page, 40);
  note('dblclick Quit to menu: clicks', await clicks(page), await route(page));
  await enter();
  await framesN(page, 60);
  note('came back', await bonus(page));
  // Smash all but the last with the keyboard, then answer the last with a double-click.
  while ((await page.locator('.bonusTarget:not([disabled])').count()) > 1) await page.locator('.bonusTarget:not([disabled])').first().click();
  await clicks(page);
  await page.locator('.bonusTarget:not([disabled])').first().dblclick();
  await framesN(page, 30);
  note('dblclick last target: clicks', await clicks(page), await where(page), String(await page.locator('#bonusResult').count()));
  await shot(page, '2-bonus-result');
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

test('4 result card damage, knockout and time over', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, `${START}&ff=arcade#arcade`, '1', ['sindarosa'], ['fiara']);
  await ev(page, `window.__TTE__.arena.step(91)`);
  // Round 1: both attack, then Player 2 is left at 7 HP and finished with a real hit.
  await page.keyboard.down('Space');
  await page.keyboard.down('KeyU');
  const a = await fight(page, 150);
  await page.keyboard.up('KeyU');
  const [p2] = await characters(page, 1);
  await ev(page, `(() => { const a = window.__TTE__.arena; a.setHp(${String(p2?.id)}, 7); a.step(1); })()`);
  const b = await fight(page, 600);
  await page.keyboard.up('Space');
  note('r1 lost by [P1,P2]', [a.lost[0] + b.lost[0], a.lost[1] + b.lost[1]], 'hp', b.hp);
  note('r1 card', await card(page));
  await shot(page, '4-round1-ko');
  // Round 2: a few real hits, then time over.
  await ev(page, `window.__TTE__.arena.step(260)`);
  note('before r2', await card(page));
  await page.keyboard.down('KeyU');
  const c = await fight(page, 120);
  await page.keyboard.up('KeyU');
  await page.keyboard.down('Space');
  const d = await fight(page, 30);
  await page.keyboard.up('Space');
  const e = await fight(page, 4600, false);
  const r2 = [c.lost[0] + d.lost[0] + e.lost[0], c.lost[1] + d.lost[1] + e.lost[1]];
  note('r2 lost by [P1,P2]', r2, 'hp', e.hp);
  note('r2 card', await card(page));
  await shot(page, '4-round2-time');
  // Round 3 to the match card.
  await ev(page, `window.__TTE__.arena.step(260)`);
  note('before r3', await card(page));
  expect(errors).toEqual([]);
});

test('5 round 2 starts clean', async ({ page }) => {
  const errors = collectErrors(page);
  await versusLocal(page, `${START}&ff=arcade#arcade`, '2', ['curomo', 'fiara'], ['sindarosa', 'rokcore']);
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
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.locator('.heroTile', { hasText: 'Lavax' }).first().click();
  await page.locator('summary', { hasText: 'Learn this hero' }).first().click();
  await page.getByRole('button', { name: 'Practise Lavax' }).first().click();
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
  for (let i = 0; i < 90; i++) {
    const lit = await ev<boolean>(page, `window.__TTE__.arena.actionSlots().some((s) => s.kind === 'super' && s.highlight)`);
    if (lit) break;
    await ev(page, near);
    await page.keyboard.down('Digit1');
    await framesN(page, 30);
    await page.keyboard.up('Digit1');
    await framesN(page, 4);
  }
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
