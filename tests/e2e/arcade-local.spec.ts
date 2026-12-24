import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Local two-player Arcade Versus: the picker's "Two players, same screen" option, Player 1 on the usual keys and Player 2 on
// I J K L / U / O / Y / N / B (src/game/input/local-two.ts). Both fighters are driven by real key presses (the arena reads the
// keyboard on each live tick); `manual=1` starts the arena paused, so every tick is stepped. Page-side code is passed as strings.
const INTRO = 91;
/** Ticks past the intro that carry the FIGHT! banner to its end, when the key hint appears (it stays hidden under the banner). */
const AFTER_BANNER = 200;
const stepLive = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.stepLive(${String(n)})`);

async function start(page: Page): Promise<{ p1: number; p2: number }> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Who plays').selectOption('local');
  await expect(page.getByLabel('Player 1 hero 1')).toBeVisible();
  await expect(page.getByLabel('Player 2 hero 1')).toBeVisible();
  await expect(page.getByLabel('AI level')).toBeDisabled();
  // The key sheet is a collapsed <details> under the picker (MENU-B): the summary shows, the keys open on click.
  await expect(page.locator('#arcadeLocalHelp > summary')).toBeVisible();
  await expect(page.locator('#arcadeOnlineLink')).toHaveCount(0);
  // The first two tests duel one hero each: the Team select keeps the 1v1 option.
  await page.getByLabel('Team').selectOption('1');
  await expect(page.getByLabel('Player 1 hero 2')).toBeDisabled();
  await page.getByLabel('Player 1 hero 1').selectOption('sindarosa');
  await page.getByLabel('Player 2 hero 1').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const [a] = await characters(page, 0);
  const [b] = await characters(page, 1);
  if (!a || !b) throw new Error('both fighters must be in the arena');
  return { p1: a.id, p2: b.id };
}

const at = async (page: Page, id: number): Promise<{ x: number; y: number; hp: number; maxHp: number }> => {
  const c = (await page.evaluate<{ id: number; x: number; y: number; hp: number; maxHp: number }[]>(`window.__TTE__.arena.characters()`)).find((k) => k.id === id);
  if (!c) throw new Error('missing fighter');
  return c;
};

test('both players move with their own keys, the keys are listed on the battle screen, and each hero hurts the other', async ({ page }) => {
  const errors = collectErrors(page);
  const { p1, p2 } = await start(page);
  await expect(page.locator('#arcadeKeysHint')).toContainText('Player 2: I J K L move');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(p1)}, 400, 360, 0); a.place(${String(p2)}, 800, 360, 4); })()`);
  const before = { a: await at(page, p1), b: await at(page, p2) };
  await page.keyboard.down('KeyD');
  await page.keyboard.down('KeyI');
  await stepLive(page, 25);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('KeyI');
  const after = { a: await at(page, p1), b: await at(page, p2) };
  expect(after.a.x).toBeGreaterThan(before.a.x);
  expect(after.a.y).toBe(before.a.y);
  expect(after.b.y).toBeLessThan(before.b.y);
  expect(after.b.x).toBe(before.b.x);
  // Same page and arena: the attack half of the case (one boot saved).
  const line = (): Promise<unknown> =>
    page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(p1)}, 500, 360, 0); a.place(${String(p2)}, 700, 360, 4); })()`);
  // Player 1 alone: Space fires; only Player 2's hero is hurt.
  await line();
  await page.keyboard.down('Space');
  await stepLive(page, 60);
  await page.keyboard.up('Space');
  await stepLive(page, 60);
  expect((await at(page, p2)).hp).toBeLessThan((await at(page, p2)).maxHp);
  expect((await at(page, p1)).hp).toBe((await at(page, p1)).maxHp);
  // Then Player 2 alone: U fires; Player 1's hero is hurt.
  await line();
  await page.keyboard.down('KeyU');
  await stepLive(page, 60);
  await page.keyboard.up('KeyU');
  await stepLive(page, 60);
  expect((await at(page, p1)).hp).toBeLessThan((await at(page, p1)).maxHp);
  expect(errors).toEqual([]);
});

const tagLines = async (page: Page): Promise<string[][]> => {
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  return (await page.evaluate<{ lines: string[][] } | undefined>(`window.__TTE__.arena.tag()`))?.lines ?? [];
};

test('Two players is a 3v3 duel: three hero selects each, both players tag with their own keys', async ({ page }) => {
  test.slow(); // 25-35 s on SwiftShader alone, over the 60 s default on a loaded PC (raw-20261219-201643-short-ac4fd2)
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await expect(page.getByLabel('Player 2 hero 2')).toBeHidden();
  await page.getByLabel('Who plays').selectOption('local');
  await expect(page.getByLabel('Team')).toHaveValue('3');
  for (const l of ['Player 1 hero 1', 'Player 1 hero 2', 'Player 1 hero 3', 'Player 2 hero 1', 'Player 2 hero 2', 'Player 2 hero 3']) {
    await expect(page.getByLabel(l)).toBeEnabled();
  }
  await page.getByLabel('Team').selectOption('2');
  await expect(page.getByLabel('Player 1 hero 3')).toBeDisabled();
  await expect(page.getByLabel('Player 2 hero 3')).toBeDisabled();
  await page.getByLabel('Team').selectOption('3');
  await page.getByLabel('Player 1 hero 1').selectOption('sindarosa');
  await page.getByLabel('Player 1 hero 2').selectOption('pax');
  await page.getByLabel('Player 1 hero 3').selectOption('curomo');
  await page.getByLabel('Player 2 hero 1').selectOption('fiara');
  await page.getByLabel('Player 2 hero 2').selectOption('echo');
  await page.getByLabel('Player 2 hero 3').selectOption('lavax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await expect(page.locator('#arcadeKeysHint')).toContainText('. tag, , tag 2');
  const start = await tagLines(page);
  expect(start[0]?.slice(0, 3)).toEqual(['IN Sindarosa', expect.stringMatching(/^BENCH Pax [▲≈■●◆] 100%$/), expect.stringMatching(/^BENCH Curomo [▲≈■●◆] 100%$/)]);
  expect(start[1]?.slice(0, 3)).toEqual(['IN Fiara', expect.stringMatching(/^BENCH Echo [▲≈■●◆] 100%$/), expect.stringMatching(/^BENCH Lavax [▲≈■●◆] 100%$/)]);
  // Player 1 tags with 4 (Tag 2): Curomo in. Player 2 tags with Period (Tag): Echo in.
  await page.keyboard.down('Digit0');
  await stepLive(page, 1);
  await page.keyboard.up('Digit0');
  await page.keyboard.down('Period');
  await stepLive(page, 1);
  await page.keyboard.up('Period');
  const tagged = await tagLines(page);
  expect(tagged[0]?.[0]).toBe('IN Curomo');
  expect(tagged[1]?.[0]).toBe('IN Echo');
  // Player 2's Tag 2 (Comma) reaches their other bench hero once the tag cooldown is over.
  await stepLive(page, 155); // TAG_COOLDOWN_TICKS is 150
  await page.keyboard.down('Comma');
  await stepLive(page, 1);
  await page.keyboard.up('Comma');
  expect((await tagLines(page))[1]?.[0]).not.toBe('IN Echo');
  expect(errors).toEqual([]);
});

/** What the last redraw filled in each bar's Super box, 0..1; null where no hold is drawn. */
const holdsDrawn = (page: Page): Promise<(number | null)[]> =>
  page.evaluate<(number | null)[]>('[window.__TTE__.arena.actionBarScreen(), window.__TTE__.arena.actionBar2Screen()].map((b) => b.find((s) => s.hold !== undefined)?.hold ?? null)');

interface Text { text: string; x: number; y: number; w: number; h: number }
const HEADERS = ['HERO', 'COMMON', 'TEAM'];

/** A refusal line (it names its player) or Player 1's "why can't I act" line. */
const NOTICE_LINE = /^(Player [12]: |Stunned|SILENCED)/;

/** The bar headers, refusal lines and stun line among `texts` cover none of Player 2's boxes, and no such line covers another or a main bar box. */
async function expectClearOfPlayer2(page: Page, texts: readonly Text[], when: string): Promise<void> {
  interface Slot { x: number; y: number; size: number }
  const boxes = async (probe: string): Promise<Rect[]> => (await page.evaluate<Slot[]>(`window.__TTE__.arena.${probe}()`)).map((s) => ({ x: s.x, y: s.y, w: s.size, h: s.size }));
  const p1 = await boxes('actionBarScreen');
  const p2 = await boxes('actionBar2Screen');
  const lines = texts.filter((t) => NOTICE_LINE.test(t.text));
  for (const t of [...texts.filter((t) => HEADERS.includes(t.text)), ...lines]) {
    for (const r of p2) expect.soft(rectsIntersect(t, r), `${when}: ${JSON.stringify(t)} vs Player 2 box ${JSON.stringify(r)}`).toBe(false);
  }
  for (const t of lines) {
    for (const r of [...p1, ...lines.filter((o) => o !== t)]) expect.soft(rectsIntersect(t, r), `${when}: ${JSON.stringify(t)} vs ${JSON.stringify(r)}`).toBe(false);
  }
}

/**
 * Runs `first` in the page and returns the notice line and Arena texts of the next drawn frame; under SHOT_DIR that frame's canvas is saved too.
 * Read inside the frame because a page screenshot takes over 8 s in this scene, longer than the notice stays.
 */
async function frameAfter(page: Page, name: string, first = 'undefined'): Promise<{ line: string; texts: Text[] }> {
  const dir = process.env['SHOT_DIR'];
  const image = dir ? "document.querySelector('canvas').toDataURL('image/png')" : "''";
  const [line, texts, url] = await page.evaluate<[string, Text[], string]>(`(${first}, new Promise((r) => requestAnimationFrame(() => r([window.__TTE__.arena.swapNotice(), window.__TTE__.arena.arenaTexts(), ${image}]))))`);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/late-super-hold-${name}.png`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  return { line, texts };
}

/** Player 2 shoots Player 1 until the stun line shows (the loop runs in the page, one drawn frame a tick), then Player 1 presses a Tag key: stun and refusal line are up together. */
async function stunnedPlayer1(page: Page, p1: number, p2: number): Promise<void> {
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(p1)}, 500, 360, 0); a.place(${String(p2)}, 700, 360, 4); })()`);
  await page.keyboard.down('KeyU');
  await page.evaluate(`new Promise((done) => { const a = window.__TTE__.arena; let n = 0;
    const next = () => { a.stepLive(1); requestAnimationFrame(() => (++n >= 120 || a.arenaTexts().some((t) => t.text.startsWith('Stunned')) ? done() : next())); };
    next(); })`);
  await page.keyboard.up('KeyU');
  await page.keyboard.down('Digit0');
  // 14 ticks: past the hit-stop and the sim's grace before it names a refused press, and still inside the stun. The line is raised by a
  // drawn frame, so two go by before the capture.
  await page.evaluate(`new Promise((r) => { window.__TTE__.arena.stepLive(14); requestAnimationFrame(() => requestAnimationFrame(r)); })`);
  const stunned = await frameAfter(page, '0b-stunned');
  await page.keyboard.up('Digit0');
  expect(stunned.texts.filter((t) => NOTICE_LINE.test(t.text)).map((t) => t.text).sort(), 'both lines are up').toEqual([expect.stringMatching(/^Player 1: Can't /), expect.stringMatching(/^Stunned/)]);
  await expectClearOfPlayer2(page, stunned.texts, 'Player 1 stunned');
}

const TO_LATE_WINDOW = 3950; // from the end of AFTER_BANNER: about 7 s of the round left

/** Late in a round with full meters, Super must be held 30 ticks: drives that from the keys and checks what each bar draws. */
async function lateSuperHold(page: Page, p1: number, p2: number): Promise<void> {
  const meter = (): Promise<number> => page.evaluate<number>('window.__TTE__.arena.fx().meter[0]');
  const at = (id: number): Promise<{ hp: number; maxHp: number }> => page.evaluate<{ hp: number; maxHp: number }>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(id)})`);
  const stepLive = (n: number): Promise<void> => page.evaluate(`window.__TTE__.arena.stepLive(${String(n)})`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(${String(TO_LATE_WINDOW)});
    a.place(${String(p1)}, 400, 360, 0); a.place(${String(p2)}, 800, 360, 4); a.setMeter(0, 3000); a.setMeter(1, 3000); })()`);
  const captions = (): Promise<number> => page.evaluate<number>("window.__TTE__.arena.hudTextSizes().filter((t) => t.text === 'HOLD SUPER').length");
  await expect.poll(captions, { message: 'both players are told to hold' }).toBe(2);
  await frameAfter(page, '1-window-open');
  const foe = await at(p2);

  await page.keyboard.down('KeyX');
  await stepLive(15);
  await expect.poll(() => holdsDrawn(page), { message: 'half a hold fills half the Player 1 box' }).toEqual([0.5, null]);
  await frameAfter(page, '2-mid-hold');
  await page.keyboard.up('KeyX');
  const early = await frameAfter(page, '3-early-release', 'window.__TTE__.arena.stepLive(2)');
  expect.soft(early.line, 'the release says why, and whose it was').toBe('Player 1: Hold Super');
  await expectClearOfPlayer2(page, early.texts, 'Player 1 early release');
  await expect.poll(() => holdsDrawn(page), { message: 'the fill goes with the release' }).toEqual([null, null]);
  expect(await meter(), 'the early release keeps the meter').toBe(3000);
  expect((await at(p2)).hp, 'and casts nothing').toBe(foe.hp);

  await page.keyboard.down('KeyB');
  await stepLive(15);
  await expect.poll(() => holdsDrawn(page), { message: "Player 2's small box fills too" }).toEqual([null, 0.5]);
  await frameAfter(page, '4-player-2-mid-hold');
  await page.keyboard.up('KeyB');
  const early2 = await frameAfter(page, '4b-player-2-early-release', 'window.__TTE__.arena.stepLive(2)');
  expect.soft(early2.line, 'Player 2 is told too').toContain('Player 2: Hold Super');
  await expectClearOfPlayer2(page, early2.texts, 'Player 2 early release');

  await page.keyboard.down('KeyX');
  await stepLive(30);
  await expect.poll(() => holdsDrawn(page), { message: 'a full box, not yet cast' }).toEqual([1, null]);
  expect(await meter()).toBe(3000);
  await frameAfter(page, '5-full-hold');
  await stepLive(1);
  await page.keyboard.up('KeyX');
  // The probe's meter is the HUD's, redrawn once a frame: read straight after a step it can still be the old one.
  await expect.poll(meter, { message: 'the 31st held tick casts and spends the meter' }).toBe(0);
  expect((await at(p2)).hp, 'Apocalypse takes its share from the foe').toBe(foe.hp - Math.floor((foe.maxHp * 350) / 1000));
  await page.evaluate(`window.__TTE__.arena.shockSeek(150)`);
  expect(await page.evaluate<number>('window.__TTE__.arena.shockFx().then((f) => f?.wash ?? 0)'), 'the KO wash plays').toBeGreaterThan(0);
  await frameAfter(page, '6-cast');
  await expect.poll(() => holdsDrawn(page), { message: 'no fill after the cast' }).toEqual([null, null]);
}

test('local Versus HUD: the key hint clears both action bars, Player 2 has a readout, and the late Super hold fills each box', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  const ids = await start(page);
  const hint = page.locator('#arcadeKeysHint');
  await page.evaluate(`window.__TTE__.arena.step(${String(AFTER_BANNER)})`);
  await expect(hint).toBeVisible();
  const box = await hint.boundingBox();
  const canvas = await page.locator('#game canvas').boundingBox();
  if (!box || !canvas) throw new Error('hint and canvas must be laid out');
  const k = canvas.width / 1280; // logical px -> CSS px
  interface Rect { x: number; y: number; size: number }
  const p1 = await page.evaluate<Rect[]>(`window.__TTE__.arena.actionBarScreen()`);
  const p2 = await page.evaluate<Rect[]>(`window.__TTE__.arena.actionBar2Screen()`);
  expect(p1.length).toBeGreaterThan(0);
  expect(p2.length).toBeGreaterThan(0); // Player 2 sees their own cooldowns
  const idle = await frameAfter(page, '0-idle');
  expect(idle.texts.filter((t) => HEADERS.includes(t.text)).map((t) => t.text)).toEqual(HEADERS);
  await expectClearOfPlayer2(page, idle.texts, 'idle bar');
  for (const r of [...p1, ...p2]) {
    const left = canvas.x + r.x * k;
    const top = canvas.y + r.y * k;
    const overlaps = box.x < left + r.size * k && box.x + box.width > left && box.y < top + r.size * k && box.y + box.height > top;
    expect(overlaps, `hint ${JSON.stringify(box)} vs slot ${JSON.stringify(r)}`).toBe(false);
  }
  // The hint keeps the desktop 14 px text floor and sits on a dark plate (versus-keys-hint-min-text).
  const look = await page.evaluate<{ size: number; bg: string }>(`(() => { const s = getComputedStyle(document.getElementById('arcadeKeysHint')); return { size: parseFloat(s.fontSize), bg: s.backgroundColor }; })()`);
  expect(look.size, 'hint font-size px').toBeGreaterThanOrEqual(14);
  expect(look.bg, 'hint backing plate').not.toBe('rgba(0, 0, 0, 0)');
  // The 8 s wall-clock fade is not waited for here: arcade-keys-hint.dom.test.ts (fade after fadeMs) and arcade-versus-hint-mount.dom.test.ts (mounted hint hides under the banner and fades) cover it.
  await stunnedPlayer1(page, ids.p1, ids.p2);
  await lateSuperHold(page, ids.p1, ids.p2);
  expect(errors).toEqual([]);
});

// The touch buttons are transparent overlays laid exactly over the P1 action-bar boxes (bottom-left); they never sit over the P2 readout
// (also on the left, smaller, above the bar) and every button stays a >= 48 px target.
const SIZES = [
  { w: 1024, h: 768 },
  { w: 1280, h: 720 },
];
// One boot per size: the touch layout is built at boot and does not follow a mid-test resize (tried and red 2026-12-23).
for (const { w, h } of SIZES) {
  test(`local Versus HUD at ${String(w)}x${String(h)}: touch buttons sit over the P1 boxes only`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await start(page);
    const canvas = await page.locator('#game canvas').boundingBox();
    if (!canvas) throw new Error('canvas must be laid out');
    // A wide view widens the canvas past 16:9; the 1280x720 HUD box stays centred and scales with the height.
    const k = canvas.height / 720;
    const ox = canvas.x + (canvas.width - 1280 * k) / 2;
    interface Box { x: number; y: number; w: number; h: number }
    interface Slot { x: number; y: number; size: number }
    const p1 = (await page.evaluate<Slot[]>(`window.__TTE__.arena.actionBarScreen()`)).map((r) => ({ x: ox + r.x * k, y: canvas.y + r.y * k, w: r.size * k, h: r.size * k }));
    const p2 = (await page.evaluate<Slot[]>(`window.__TTE__.arena.actionBar2Screen()`)).map((r) => ({ x: ox + r.x * k, y: canvas.y + r.y * k, w: r.size * k, h: r.size * k }));
    const btns = await page.evaluate<Box[]>(
      `[...document.querySelectorAll('button.touchBtn')].filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })`,
    );
    expect(btns.length).toBeGreaterThan(0);
    const same = (b: Box, r: Box) => Math.abs(b.x - r.x) < 2 && Math.abs(b.y - r.y) < 2;
    for (const b of btns) {
      expect(Math.min(b.w, b.h), 'touch target >= 48 px').toBeGreaterThanOrEqual(47.5);
      expect(p1.some((r) => same(b, r)), `touch button ${JSON.stringify(b)} sits over a P1 box`).toBe(true);
      for (const r of p2) {
        const hit = b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
        expect(hit, `touch button ${JSON.stringify(b)} covers P2 slot ${JSON.stringify(r)}`).toBe(false);
      }
    }
  });
}

// The 14 px key hint (with its backing panel) must not wrap onto a control on a small window: 960x540 with the Smallest display size
// (the canvas container shrinks to --canvas-fraction) and 1280x720. It is checked against both action bars and the top HUD bars
// (the real life and SUPER bar rects from __TTE__.hudBars(), scaled like the action slots). The screenshots are attached to the test result.
interface Rect { x: number; y: number; w: number; h: number }
type HudBars = { life: Rect; super: Rect | null }[];
/** True when the two rects share area (touching edges do not count). */
const rectsIntersect = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const HINT_SIZES = [
  { w: 960, h: 540, fraction: 1 / 1.6, name: 'smallest-960x540' },
  { w: 1280, h: 720, fraction: 1, name: 'full-1280x720' },
];
test('local Versus HUD at 960x540 (smallest) and 1280x720 (full): the key hint covers no action bar and no HUD bar', async ({ page }) => {
  // One boot, small size first (the hint stays hidden there), then the full size on the same arena (a boot per size cost ~7 s each).
  await page.setViewportSize({ width: HINT_SIZES[0]?.w ?? 960, height: HINT_SIZES[0]?.h ?? 540 });
  await start(page);
  for (const { w, h, fraction } of HINT_SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(`document.documentElement.style.setProperty('--canvas-fraction', '${String(fraction)}')`);
    await page.evaluate(`window.dispatchEvent(new Event('resize'))`);
    await page.evaluate(`window.__TTE__.arena.step(2)`);
    const hint = page.locator('#arcadeKeysHint');
    if (w > 1100) {
      // The banner is up (or has just ended): the hint is hidden until it is over, so it never covers "FIGHT!" at the Smallest size.
      const state = await page.evaluate<string>(
        `(() => { const n = document.getElementById('arcadeKeysHint'); return n ? JSON.stringify({ visibility: n.style.visibility, opacity: n.style.opacity, display: window.getComputedStyle(n).display }) : 'missing'; })()`,
      );
      await expect(hint, `key hint state before the banner is over: ${state}`).toBeHidden();
      await page.evaluate(`window.__TTE__.arena.step(${String(AFTER_BANNER)})`);
    }
    if (w <= 1100) {
      // 05-action-bar.css hides the hint under 1100 px wide, so on a 960 px window it covers nothing (the keys stay on pause and Help).
      await expect(hint).toBeHidden();
      continue;
    }
    await expect(hint).toBeVisible();
    const box = await hint.boundingBox();
    const canvas = await page.locator('#game canvas').boundingBox();
    if (!box || !canvas) throw new Error('hint and canvas must be laid out');
    const k = canvas.height / 720;
    const ox = canvas.x + (canvas.width - 1280 * k) / 2;
    interface Slot { x: number; y: number; size: number }
    const slots = [...(await page.evaluate<Slot[]>(`window.__TTE__.arena.actionBarScreen()`)), ...(await page.evaluate<Slot[]>(`window.__TTE__.arena.actionBar2Screen()`))];
    expect(slots.length).toBeGreaterThan(0);
    const hit = (r: Rect): boolean => rectsIntersect({ x: box.x, y: box.y, w: box.width, h: box.height }, r);
    for (const s of slots) {
      const r = { x: ox + s.x * k, y: canvas.y + s.y * k, w: s.size * k, h: s.size * k };
      expect(hit(r), `hint ${JSON.stringify(box)} vs action slot ${JSON.stringify(r)}`).toBe(false);
    }
    const bars = await page.evaluate<HudBars>(`window.__TTE__.hudBars()`);
    let barCount = 0;
    bars.forEach((side, i) => {
      for (const [kind, lr] of [['life', side.life], ['super', side.super]] as const) {
        if (!lr) continue;
        barCount++;
        const r = { x: ox + lr.x * k, y: canvas.y + lr.y * k, w: lr.w * k, h: lr.h * k };
        expect(hit(r), `hint ${JSON.stringify(box)} vs P${String(i + 1)} ${kind} bar ${JSON.stringify(r)}`).toBe(false);
      }
    });
    expect(barCount, 'the arcade HUD reports a life and a super rect per side').toBe(4);
  }
});
