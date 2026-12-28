import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { START, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY (tips-card-large-windows-1228): measures the first-fight card against the heroes, bars, HUD and key list, with the
// old stylesheet and lines ("before") and the new ones ("after"), and takes the pictures. Removed in the next commit.
const SIZES = [[1280, 720], [1366, 768], [1440, 900], [1600, 900], [1920, 1080], [2560, 1440]] as const;
const FRACTIONS = [1, 1 / 1.6] as const;
const OLD_CSS = readFileSync(new URL('./zz-tips-card-old.css', import.meta.url), 'utf8').replaceAll('firstRun', 'oldRun');
const OLD_TWO_LINES = [
  'Move with Up/W, Left/A, Down/S, Right/D; your hero faces the enemy on its own. Hold a diagonal to aim by hand.',
  'Blast with 1 or Space. Flame with 2 or Enter. Snag with C to root the foe. Dash with 7; hold 6 to Guard.',
  'Fill one bar of the Super meter, then press 5. Tag with 9 to send in a rested hero; press = to Cleanse a root or slow.',
];
const oldTwoFull = (html: string): string =>
  html.replace(/<p[^>]*>.*<\/p>/s, `${OLD_TWO_LINES.map((l) => `<p>${l}</p>`).join('')}<p class="firstRunMore">Every key is listed under Help, Controls.</p>`);

interface R { x: number; y: number; w: number; h: number }
interface Hero { x: number; y: number; w: number; h: number }
interface Slot { x: number; y: number; size: number }
interface Probe {
  card: R; btn: R; hit: boolean; focus: boolean; minFont: number; canvas: R; key: R | null; lift: string[];
  p1: Slot[]; p2: Slot[]; bars: { life: R; super: R | null }[];
  texts: { text: string; x: number; y: number; w: number; h: number; ox: number; oy: number }[];
}
const hits = (a: R, b: R): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const round = (n: number): number => Math.round(n * 10) / 10;

async function boot(page: Page, w: number, h: number, two: boolean): Promise<{ html: string; heroes: R[] }> {
  await page.goto('about:blank');
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.evaluate(`localStorage.removeItem('tte.firstRunHint'); document.documentElement.style.setProperty('--canvas-fraction', '1')`);
  if (two) await page.getByLabel('Who plays').selectOption('local');
  if (two) {
    for (const [label, hero] of [['Player 1 hero 1', 'sindarosa'], ['Player 1 hero 2', 'pax'], ['Player 1 hero 3', 'curomo'], ['Player 2 hero 1', 'fiara'], ['Player 2 hero 2', 'echo'], ['Player 2 hero 3', 'lavax']] as const) {
      await page.getByLabel(label).selectOption(hero);
    }
  }
  await page.getByRole('button', { name: /^Fight/ }).click();
  await page.waitForSelector('#firstRunHint', { state: 'attached' });
  const html = await page.evaluate<string>(`(() => { const c = document.getElementById('firstRunHint'); window.__host = c.parentElement; const h = c.outerHTML; c.remove(); return h; })()`);
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const cam = await page.evaluate<{ camZoom: number; scrollX: number; centerY: number; viewHeight: number }>(`window.__TTE__.arena.camera()`);
  const characters = await page.evaluate<Hero[]>(`window.__TTE__.arena.characters()`);
  // Logical (1280x720) boxes: a hero is drawn about twice the sim box, feet on its foot (arcade-local.spec.ts).
  const heroes = characters.map((c) => {
    const feet = (c.y + c.h - (cam.centerY - cam.viewHeight / 2)) * cam.camZoom;
    const mid = (c.x + c.w / 2 - cam.scrollX) * cam.camZoom;
    return { x: mid - c.w, y: feet - c.h * 2, w: c.w * 2, h: c.h * 2 };
  });
  await page.evaluate(`window.__TTE__.arena.step(200)`);
  console.log(`BOOT ${two ? '2P' : '1P'} ${String(w)}x${String(h)} heroes ${JSON.stringify(heroes.map((r) => [round(r.x), round(r.y), round(r.w), round(r.h)]))} camZoom ${String(cam.camZoom)}`);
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
    card.classList.remove('firstRunWait', 'firstRunFade', 'oldRunWait', 'oldRunFade'); card.style.transition = 'none'; host.append(card);
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const btn = card.querySelector('button'); const b = btn.getBoundingClientRect();
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === btn;
    btn.focus(); const focus = document.activeElement === btn; btn.blur();
    const fonts = [...card.querySelectorAll('h2,p,button')].filter((n) => getComputedStyle(n).display !== 'none').map((n) => parseFloat(getComputedStyle(n).fontSize));
    const hint = document.getElementById('arcadeKeysHint');
    const game = document.getElementById('game'); const a = window.__TTE__.arena;
    return { card: R(card), btn: R(btn), hit, focus, minFont: Math.min(...fonts), canvas: R(document.querySelector('#game canvas')),
      key: hint && getComputedStyle(hint).display !== 'none' ? R(hint) : null,
      lift: [game.style.getPropertyValue('--bar-lift'), game.style.getPropertyValue('--mirror-lift')],
      p1: a.actionBarScreen(), p2: a.actionBar2Screen ? a.actionBar2Screen() : [], bars: window.__TTE__.hudBars(), texts: a.hudTextSizes() };
  })()`);

function judge(p: Probe, heroes: R[], two: boolean): Record<string, unknown> {
  const k = p.canvas.h / 720;
  const ox = p.canvas.x + (p.canvas.w - 1280 * k) / 2;
  const at = (r: R): R => ({ x: ox + r.x * k, y: p.canvas.y + r.y * k, w: r.w * k, h: r.h * k });
  const hero = heroes.map(at);
  const covered = hero.map((r) => {
    const x = Math.max(0, Math.min(p.card.x + p.card.w, r.x + r.w) - Math.max(p.card.x, r.x));
    const y = Math.max(0, Math.min(p.card.y + p.card.h, r.y + r.h) - Math.max(p.card.y, r.y));
    return x > 0 ? round(y) : 0;
  });
  const slots = [...p.p1, ...p.p2].map((s) => at({ x: s.x, y: s.y, w: s.size, h: s.size }));
  const lifts = p.lift.slice(0, two ? 2 : 1).map((v) => parseFloat(v)).filter((v) => Number.isFinite(v));
  const barTop = p.canvas.y + p.canvas.h - Math.max(0, ...lifts);
  const huds = p.bars.flatMap((s) => [s.life, s.super]).filter((r): r is R => r !== null).map(at);
  const day = p.texts.find((t) => t.text.endsWith(' favoured'));
  const line = day ? { x: p.canvas.x + day.x - day.ox * day.w, y: p.canvas.y + day.y - day.oy * day.h, w: day.w, h: day.h } : null;
  return {
    heroes: hero.length,
    cardH: round(p.card.h),
    cardW: round(p.card.w),
    /** Card top minus the lowest hero's feet: negative is how far the card reaches above them. */
    gap: round(p.card.y - Math.max(...hero.map((r) => r.y + r.h))),
    coveredPx: covered,
    slot: slots.some((r) => hits(p.card, r)),
    intoBar: round(Math.max(0, p.card.y + p.card.h - barTop)),
    hud: huds.some((r) => hits(p.card, r)),
    day: line === null ? 'none' : hits(p.card, line),
    key: p.key === null ? 'none' : hits(p.card, p.key),
    font: p.minFont,
    button: p.hit && p.focus,
    onScreen: p.card.x >= 0 && p.card.y >= 0,
  };
}

const dir = process.env['SHOT_DIR'];
async function picture(page: Page, name: string): Promise<void> {
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.evaluate(`(() => { const h = document.getElementById('arcadeKeysHint'); if (h) { h.style.opacity = '1'; h.style.visibility = 'visible'; } })()`);
  writeFileSync(`${dir}/tips-card-large-windows-1228-${name}.png`, await page.screenshot({ timeout: 60_000 }));
}

async function sweep(page: Page, two: boolean, shortHtml: string, fullHtml: string, oldFull: string, heroes: R[]): Promise<void> {
  const mode = two ? '2P' : '1P';
  const rows: string[] = [];
  for (const [w, h] of SIZES) {
    for (const fraction of FRACTIONS) {
      const name = `${mode} ${String(w)}x${String(h)} ${fraction === 1 ? 'Largest' : 'Smallest'}`;
      await resize(page, w, h, fraction);
      const html = h <= 800 ? shortHtml : fullHtml;
      const old = (h <= 800 ? shortHtml : oldFull).replaceAll('firstRun', 'oldRun');
      const before = judge(await show(page, old), heroes, two);
      if (two && w === 1600 && fraction === 1) await picture(page, 'before-1600x900');
      const after = judge(await show(page, html), heroes, two);
      if (two && w === 1600 && fraction === 1) await picture(page, 'after-1600x900');
      if (two && w === 1280 && fraction !== 1) await picture(page, 'after-1280x720-smallest');
      if (!two && w === 1440 && fraction !== 1) await picture(page, 'after-one-player-1440x900-smallest');
      if (!two && w === 1600 && fraction === 1) await picture(page, 'after-one-player-1600x900');
      const longest = !two && h > 800 ? judge(await show(page, html.replace(/<p[^>]*>.*<\/p>/s, `${OLD_TWO_LINES.map((l) => `<p>${l}</p>`).join('')}<p class="firstRunMore">Every key is listed under Help, Controls.</p>`)), heroes, two) : after;
      rows.push(`ROW ${name} longest ${JSON.stringify(longest)}`);
      console.log(rows.at(-1));
      expect.soft(longest['coveredPx'], `${name} heroes, longest lines`).toEqual((longest['coveredPx'] as number[]).map(() => 0));
      for (const [v, m] of [['before', before], ['after', after]] as const) rows.push(`ROW ${name} ${v} ${JSON.stringify(m)}`);
      console.log(rows.slice(-2).join('\n'));
      expect.soft(after['coveredPx'], `${name} heroes`).toEqual((after['coveredPx'] as number[]).map(() => 0));
      expect.soft([after['slot'], after['intoBar'], after['hud'], after['day'] === true, after['key'] === true], `${name} bars, HUD, day line, key list`).toEqual([false, 0, false, false, false]);
      expect.soft(after['font'] as number, `${name} font`).toBeGreaterThanOrEqual(14);
      expect.soft([after['button'], after['onScreen']], `${name} Got it`).toEqual([true, true]);
    }
  }
  if (dir) writeFileSync(`${dir}/measure-${mode}.txt`, rows.join('\n'));
}

test('one player: the card against the heroes and bars at each size', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  const short = await boot(page, 1280, 720, false);
  const full = await boot(page, 1600, 900, false);
  await page.addStyleTag({ content: OLD_CSS });
  await sweep(page, false, short.html, full.html, full.html, full.heroes);
  expect(errors).toEqual([]);
});

test('two players: the card against the heroes and bars at each size', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  const two = await boot(page, 1600, 900, true);
  await page.addStyleTag({ content: OLD_CSS });
  await sweep(page, true, two.html, two.html, oldTwoFull(two.html), two.heroes);
  expect(errors).toEqual([]);
});
