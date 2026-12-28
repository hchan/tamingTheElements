import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { START, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY (tips-card-tall-windows-small-size-1228): measures the first-fight card against the heroes, bars, HUD, day-phase
// line and key list in 4:3 windows, with keyboard and gamepad wording, and takes the pictures. Removed in a later commit.
type Size = readonly [number, number, number];
const SMALL = 1 / 1.6;
const TALL: readonly Size[] = [[1280, 1024, SMALL], [1200, 1000, SMALL]];
const PAD_SIZES: readonly Size[] = [...TALL, [1600, 900, 1]];

interface R { x: number; y: number; w: number; h: number }
interface Slot { x: number; y: number; size: number }
interface Probe {
  card: R; btn: R; hit: boolean; focus: boolean; minFont: number; canvas: R; gameBox: R; key: R | null; lift: string[];
  p1: Slot[]; p2: Slot[]; bars: { life: R; super: R | null }[];
  texts: { text: string; x: number; y: number; w: number; h: number; ox: number; oy: number }[];
}
const round = (n: number): number => Math.round(n * 10) / 10;
/** 4:3, not one of the named windows: logged, not asserted (its band is too low for the card). */
const EXTRA: Size = [1280, 960, SMALL];

/** Vertical px shared by two rects, 0 when they do not overlap. */
const over = (a: R, b: R): number => {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return x > 0 && y > 0 ? round(y) : 0;
};

async function boot(page: Page, two: boolean, pad: boolean, long = false): Promise<{ html: string; heroes: R[] }> {
  if (pad) {
    await page.addInitScript(`
      window.__padDown = false;
      navigator.getGamepads = () => [{ index: 0, id: 'mock pad', mapping: 'standard', connected: true, axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 16 && window.__padDown, value: 0 })) }];
    `);
  }
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.evaluate(`localStorage.removeItem('tte.firstRunHint'); document.documentElement.style.setProperty('--canvas-fraction', '1')`);
  if (two) {
    await page.getByLabel('Who plays').selectOption('local');
    for (const [label, hero] of [['Player 1 hero 1', 'sindarosa'], ['Player 1 hero 2', 'pax'], ['Player 1 hero 3', 'curomo'], ['Player 2 hero 1', 'fiara'], ['Player 2 hero 2', 'echo'], ['Player 2 hero 3', 'lavax']] as const) {
      await page.getByLabel(label).selectOption(hero);
    }
  }
  if (long) {
    // The longest one-player wording: a Snag lead with two partners (the Tag line is in).
    await page.locator('select[name="size"]').selectOption('3', { force: true });
    for (const [name, hero] of [['player', 'curomo'], ['partner', 'pax'], ['partner2', 'sindarosa'], ['enemy', 'fiara'], ['enemyPartner', 'echo'], ['enemyPartner2', 'lavax']] as const) {
      await page.locator(`select[name="${name}"]`).selectOption(hero, { force: true });
    }
  }
  if (pad) {
    // One press of an unused button, as a pad player's menu press: from then on the card names pad buttons.
    await framesN(page, 4);
    await page.evaluate(`window.__padDown = true`);
    await framesN(page, 6);
    await page.evaluate(`window.__padDown = false`);
    await framesN(page, 4);
  }
  await page.getByRole('button', { name: /^Fight/ }).click();
  await page.waitForSelector('#firstRunHint', { state: 'attached' });
  const html = await page.evaluate<string>(`(() => { const c = document.getElementById('firstRunHint'); window.__host = c.parentElement; const h = c.outerHTML; c.remove(); return h; })()`);
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const cam = await page.evaluate<{ camZoom: number; scrollX: number; centerY: number; viewHeight: number }>(`window.__TTE__.arena.camera()`);
  const characters = await page.evaluate<R[]>(`window.__TTE__.arena.characters()`);
  // Logical (1280x720) boxes: a hero is drawn about twice the sim box, feet on its foot (arcade-local.spec.ts).
  const heroes = characters.map((c) => {
    const feet = (c.y + c.h - (cam.centerY - cam.viewHeight / 2)) * cam.camZoom;
    const mid = (c.x + c.w / 2 - cam.scrollX) * cam.camZoom;
    return { x: mid - c.w, y: feet - c.h * 2, w: c.w * 2, h: c.h * 2 };
  });
  await page.evaluate(`window.__TTE__.arena.step(200)`);
  console.log(`BOOT ${two ? '2P' : '1P'} ${pad ? 'pad' : 'keys'} heroes ${JSON.stringify(heroes.map((r) => [round(r.x), round(r.y), round(r.w), round(r.h)]))} card ${html}`);
  return { html, heroes };
}

async function resize(page: Page, w: number, h: number, fraction: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(`document.documentElement.style.setProperty('--canvas-fraction', '${String(fraction)}'); window.dispatchEvent(new Event('resize'))`);
  await page.evaluate(`window.__TTE__.arena.step(2)`);
  await framesN(page, 14);
}

const show = (page: Page, html: string): Promise<Probe> =>
  page.evaluate<Probe>(`(() => {
    const host = window.__host; host.querySelectorAll('[data-probe]').forEach((n) => n.remove());
    const t = document.createElement('div'); t.innerHTML = ${JSON.stringify(html)};
    const card = t.firstElementChild; card.dataset.probe = '1';
    card.classList.remove('firstRunWait', 'firstRunFade'); card.style.transition = 'none'; host.append(card);
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const btn = card.querySelector('button'); const b = btn.getBoundingClientRect();
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === btn;
    btn.focus(); const focus = document.activeElement === btn; btn.blur();
    const fonts = [...card.querySelectorAll('h2,p,button')].filter((n) => getComputedStyle(n).display !== 'none').map((n) => parseFloat(getComputedStyle(n).fontSize));
    const hint = document.getElementById('arcadeKeysHint');
    const game = document.getElementById('game'); const a = window.__TTE__.arena;
    return { card: R(card), btn: R(btn), hit, focus, minFont: Math.min(...fonts), canvas: R(document.querySelector('#game canvas')), gameBox: R(game),
      key: hint && getComputedStyle(hint).display !== 'none' ? R(hint) : null,
      lift: [game.style.getPropertyValue('--bar-lift'), game.style.getPropertyValue('--mirror-lift')],
      p1: a.actionBarScreen(), p2: a.actionBar2Screen ? a.actionBar2Screen() : [], bars: window.__TTE__.hudBars(), texts: a.hudTextSizes() };
  })()`);

function judge(p: Probe, heroes: R[], two: boolean): Record<string, unknown> {
  const k = p.canvas.h / 720;
  const ox = p.canvas.x + (p.canvas.w - 1280 * k) / 2;
  const at = (r: R): R => ({ x: ox + r.x * k, y: p.canvas.y + r.y * k, w: r.w * k, h: r.h * k });
  const hero = heroes.map(at);
  const slots = [...p.p1, ...p.p2].map((s) => at({ x: s.x, y: s.y, w: s.size, h: s.size }));
  const lifts = p.lift.slice(0, two ? 2 : 1).map((v) => parseFloat(v)).filter((v) => Number.isFinite(v));
  // The bar with its group titles: 13.2% of the picture (21.5% with Player 2's on top), or what the grown bar reports.
  const barTop = p.canvas.y + p.canvas.h - Math.max(p.canvas.h * (two ? 0.215 : 0.132), ...lifts);
  const huds = p.bars.flatMap((s) => [s.life, s.super]).filter((r): r is R => r !== null).map(at);
  const texts = p.texts.map((t) => ({ text: t.text, x: p.canvas.x + t.x - t.ox * t.w, y: p.canvas.y + t.y - t.oy * t.h, w: t.w, h: t.h }));
  const day = texts.find((t) => t.text.endsWith(' favoured'));
  return {
    box: [round(p.card.x), round(p.card.y), round(p.card.w), round(p.card.h)],
    heroes: hero.length,
    /** Card top minus the lowest hero's feet: negative is how far the card reaches above them. */
    gapFeet: round(p.card.y - Math.max(...hero.map((r) => r.y + r.h))),
    heroPx: hero.map((r) => over(p.card, r)),
    slotPx: Math.max(0, ...slots.map((r) => over(p.card, r))),
    intoBarPx: round(Math.max(0, p.card.y + p.card.h - barTop)),
    barGap: round(barTop - p.card.y - p.card.h),
    hudBars: huds.length,
    hudPx: Math.max(0, ...huds.map((r) => over(p.card, r))),
    day: day === undefined ? 'missing' : over(p.card, day),
    textsHit: texts.filter((t) => over(p.card, t) > 0).map((t) => t.text),
    key: p.key === null ? 'none' : over(p.card, p.key),
    font: p.minFont,
    button: p.hit && p.focus,
    /** Px of the card cut off by #game (it clips). */
    clippedPx: round(Math.max(0, p.card.y + p.card.h - (p.gameBox.y + p.gameBox.h))),
    onScreen: p.card.x >= 0 && p.card.y >= 0 && p.card.y + p.card.h <= p.canvas.y * 2 + p.canvas.h + 1,
  };
}

const dir = process.env['SHOT_DIR'];
async function picture(page: Page, name: string): Promise<void> {
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.evaluate(`(() => { const h = document.getElementById('arcadeKeysHint'); if (h) { h.style.opacity = '1'; h.style.visibility = 'visible'; } })()`);
  writeFileSync(`${dir}/tips-card-tall-windows-1228-${name}.png`, await page.screenshot({ timeout: 60_000 }));
}

async function sweep(page: Page, two: boolean, pad: boolean, sizes: readonly Size[], long = false): Promise<void> {
  const errors = collectErrors(page);
  const { html, heroes } = await boot(page, two, pad, long);
  expect(html.includes('left stick'), 'the wording of the card').toBe(pad);
  for (const [w, h, fraction] of sizes) {
    const name = `${two ? '2P' : long ? '1Plong' : '1P'}-${pad ? 'pad' : 'keys'}-${String(w)}x${String(h)}-${fraction === 1 ? 'largest' : 'smallest'}`;
    await resize(page, w, h, fraction);
    const m = judge(await show(page, html), heroes, two);
    console.log(`ROW ${name} ${JSON.stringify(m)}`);
    await picture(page, name);
    expect.soft(m['heroPx'], `${name} heroes`).toEqual((m['heroPx'] as number[]).map(() => 0));
    expect.soft([m['slotPx'], m['intoBarPx'], m['hudPx'], m['day']], `${name} bar, HUD, day line`).toEqual([0, 0, 0, 0]);
    expect.soft(m['textsHit'], `${name} HUD texts`).toEqual([]);
    if (two) expect.soft(m['key'], `${name} key list`).toBe(0);
    expect.soft(m['font'] as number, `${name} font`).toBeGreaterThanOrEqual(14);
    expect.soft([m['button'], m['onScreen']], `${name} Got it`).toEqual([true, true]);
    expect.soft(m['clippedPx'], `${name} clipped`).toBe(0);
  }
  if (!two) {
    await resize(page, EXTRA[0], EXTRA[1], EXTRA[2]);
    console.log(`EXTRA ${long ? '1Plong' : '1P'}-${pad ? 'pad' : 'keys'}-1280x960-smallest ${JSON.stringify(judge(await show(page, html), heroes, two))}`);
  }
  expect(errors).toEqual([]);
}

for (const [two, pad] of [[false, false], [true, false], [false, true], [true, true]] as const) {
  test(`${two ? 'two players' : 'one player'}, ${pad ? 'gamepad' : 'keyboard'} wording: the card against the heroes and HUD`, async ({ page }) => {
    test.setTimeout(360_000);
    await sweep(page, two, pad, pad ? PAD_SIZES : TALL);
  });
}

for (const pad of [false, true]) {
  test(`one player, longest ${pad ? 'gamepad' : 'keyboard'} wording: the card against the heroes and HUD`, async ({ page }) => {
    test.setTimeout(360_000);
    await sweep(page, false, pad, TALL, true);
  });
}
