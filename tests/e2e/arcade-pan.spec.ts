import { expect, test, type Page } from '@playwright/test';
import { waitForArena } from './support/wait';
import { START, collectErrors } from './parity/helpers';

// The panning Arcade camera in the browser (WP 38f; camera rules in FUN-DESIGN 2.1). The sim is paused (`manual=1`), so
// the fighters stay where `place` puts them and the view eases on real frames; waits are on the camera hook, never a timer.
// Page-side code is passed as strings (no DOM lib in tsconfig.node).

const WORLD = 1920;
const VIEW = 1280;
const ZOOM_MIN = 1280 / 1920;
const MARGIN = 160;

// Under SwiftShader load a settle (30 s poll) plus the two KO polls (30 s each) outrun the 60 s default test timeout.
test.describe.configure({ timeout: 180_000 });
const HERO_W = 80;
const EPS = 0.5;

interface Cam {
  centerX: number;
  zoom: number;
  camZoom: number;
  scrollX: number;
}

const camera = (page: Page): Promise<Cam> => page.evaluate<Cam>(`window.__TTE__.arena.camera()`);

/** Places the first two fighters (left edge x each) and waits until the camera has eased onto the ideal framing for them. */
async function placeAndSettle(page: Page, x1: number, x2: number): Promise<Cam> {
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(x1)}, 380, 0); a.place(foe.id, ${String(x2)}, 380, 4); })()`);
  // Fighters can differ in width (giants), so frame on their real centres and widest half-width, as the camera does.
  const [wMe = HERO_W, wFoe = HERO_W] = await page.evaluate<number[]>(`window.__TTE__.arena.characters().map((c) => c.w)`);
  const [hMe = HERO_W, hFoe = HERO_W] = await page.evaluate<number[]>(`window.__TTE__.arena.characters().map((c) => c.h)`);
  const mid = (x1 + wMe / 2 + x2 + wFoe / 2) / 2;
  // The framing reach is the DRAWN half-width (arcadeHeroScale: 2x the sim box, down to 1.25x for a tall body, WP-HC1 E).
  const drawn = (w: number, h: number): number => (Math.max(1.25, Math.min(2, 200 / h)) * w) / 2;
  const margin = MARGIN + Math.max(0, Math.max(drawn(wMe, hMe), drawn(wFoe, hFoe)) - 40);
  const zoom = Math.min(1, Math.max(ZOOM_MIN, VIEW / (Math.abs(x1 + wMe / 2 - x2 - wFoe / 2) + 2 * margin)));
  // The camera clamps its centre with its CURRENT zoom, so while the zoom is still within tolerance of the target the clamped centre
  // sits up to ~1440 x dz px off the target-zoom clamp (1.8 px at dz 0.0012, reds 2026-12-20 at 4 workers): clamp with the seen zoom.
  const centerFor = (z: number): number => {
    const half = VIEW / z / 2;
    return Math.min(WORLD - half, Math.max(half, mid));
  };
  const centerX = centerFor(zoom);
  // The camera eases on real frames; poll the hook (waitForFunction would treat its promise as truthy at once).
  // 30 s: on a busy PC (load 12-19) the SwiftShader frame rate drops and the zoom ease overran 10 s (reds 2026-12-14; green in 12 s on an idle PC).
  let seen = '';
  await expect
    .poll(async () => {
      const c = await camera(page);
      seen = `camera ${JSON.stringify(c)} target centerX ${String(centerX)} zoom ${String(zoom)} (x1 ${String(x1)}, x2 ${String(x2)}, w ${String(wMe)}/${String(wFoe)}, h ${String(hMe)}/${String(hFoe)})`;
      return Math.abs(c.centerX - centerFor(c.camZoom)) < 1 && Math.abs(c.zoom - zoom) < 0.004 && Math.abs(c.camZoom - zoom) < 0.004; // tighter than the callers' toBeCloseTo(.., 2) (0.005); 0.01 flaked 1 in 5
    }, { message: 'camera settles on the framing target', timeout: 30_000 })
    .toBe(true)
    .catch((e: unknown) => {
      throw new Error(`${seen}\n${String(e)}`);
    });
  return camera(page);
}

/** The visible world span at this framing. */
const span = (c: Cam): [number, number] => [c.centerX - VIEW / c.zoom / 2, c.centerX + VIEW / c.zoom / 2];

/** Arcade Versus from the menu route (the pan camera mounts with the Arcade launch, not with the `arenaDemo` hook), past round 1's intro. */
async function openArcade(page: Page): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
}

test('Arcade: far-apart fighters zoom out to the floor and the view stays inside the 1920 world', async ({ page }) => {
  const errors = collectErrors(page);
  await openArcade(page);
  const c = await placeAndSettle(page, 100, 1800);
  expect(c.zoom).toBeCloseTo(ZOOM_MIN, 2);
  expect(c.camZoom).toBeCloseTo(ZOOM_MIN, 2);
  const [l, r] = span(c);
  expect(l).toBeGreaterThanOrEqual(-EPS);
  expect(r).toBeLessThanOrEqual(WORLD + EPS);
  // Both fighters are inside the visible window (the clamp may shave the margin, never the fighter).
  expect(l).toBeLessThanOrEqual(200);
  expect(r).toBeGreaterThanOrEqual(1700 + HERO_W);
  expect(errors).toEqual([]);
});

test('Arcade: close fighters at each wall pin the view to that wall at zoom 1; mid-field follows the midpoint', async ({ page }) => {
  const errors = collectErrors(page);
  await openArcade(page);
  const left = await placeAndSettle(page, 100, 300);
  expect(left.zoom).toBeCloseTo(1, 2);
  expect(span(left)[0]).toBeCloseTo(0, 0);
  const mid = await placeAndSettle(page, 760, 960);
  const [wMe = HERO_W, wFoe = HERO_W] = await page.evaluate<number[]>(`window.__TTE__.arena.characters().map((c) => c.w)`);
  expect(mid.centerX).toBeCloseTo((760 + wMe / 2 + 960 + wFoe / 2) / 2, 0); // midpoint of the two box centres (900 when both are 80 wide)
  expect(mid.zoom).toBeCloseTo(1, 2);
  const right = await placeAndSettle(page, 1600, 1800);
  expect(right.zoom).toBeCloseTo(1, 2);
  expect(span(right)[1]).toBeCloseTo(WORLD, 0);
  expect(right.scrollX).toBeGreaterThan(mid.scrollX);
  expect(mid.scrollX).toBeGreaterThan(left.scrollX);
  expect(left.scrollX).toBeGreaterThanOrEqual(-EPS);
  expect(right.scrollX).toBeLessThanOrEqual(WORLD - VIEW + EPS);
  expect(errors).toEqual([]);
});

test('Arcade: one fighter at an edge and one far away keeps both in view without leaving the world', async ({ page }) => {
  const errors = collectErrors(page);
  await openArcade(page);
  const c = await placeAndSettle(page, 40, 1200);
  const [l, r] = span(c);
  expect(l).toBeGreaterThanOrEqual(-EPS);
  expect(r).toBeLessThanOrEqual(WORLD + EPS);
  expect(l).toBeLessThanOrEqual(40);
  expect(r).toBeGreaterThanOrEqual(1200 + HERO_W);
  expect(errors).toEqual([]);
});

test('Classic: the camera never pans or zooms, wherever the fighters stand', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arenaDemo`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 100, 380, 0); a.place(foe.id, 1100, 380, 4); a.step(30); })()`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  const c = await camera(page);
  expect(c).toMatchObject({ centerX: 640, zoom: 1, camZoom: 1 });
  expect(c.scrollX).toBeCloseTo(0, 1);
  expect(errors).toEqual([]);
});

interface Rect {
  x: number;
  y: number;
  size: number;
}
const barRects = (page: Page): Promise<Rect[]> => page.evaluate<Rect[]>(`window.__TTE__.arena.actionBarScreen()`);

test('Arcade: the action bar stays fixed on screen and clickable while the camera pans and zooms', async ({ page }) => {
  const errors = collectErrors(page);
  await openArcade(page);
  const home = await placeAndSettle(page, 100, 300);
  expect(home.scrollX).toBeCloseTo(0, 1);
  const base = await barRects(page);
  expect(base).toHaveLength(11); // the one bar: two attacks, then Charge/Cleanse/Weather/Dash/Guard/Super, Trap, Element and Run boxes as they apply
  const far = await placeAndSettle(page, 100, 1800);
  expect(far.zoom).toBeCloseTo(ZOOM_MIN, 2);
  const zoomed = await barRects(page);
  const right = await placeAndSettle(page, 1600, 1800);
  expect(right.scrollX).toBeGreaterThan(400);
  const edge = await barRects(page);
  await placeAndSettle(page, 100, 1800);
  for (const rects of [zoomed, edge]) {
    expect(rects).toHaveLength(base.length);
    rects.forEach((r, i) => {
      expect(r.x).toBeCloseTo(base[i]?.x ?? NaN, 1);
      expect(r.y).toBeCloseTo(base[i]?.y ?? NaN, 1);
      expect(r.size).toBeCloseTo(base[i]?.size ?? NaN, 1);
    });
  }
  // A real pointer click on slot 2 (secondary) lands while zoomed out.
  const slots = await page.evaluate<{ cmd: number }[]>(`window.__TTE__.arena.actionSlots()`);
  const box = await page.locator('#game canvas').boundingBox();
  const slot = zoomed[1];
  if (!box || !slot) throw new Error('no canvas or slot');
  const k = box.width / VIEW;
  await page.mouse.click(box.x + (slot.x + slot.size / 2) * k, box.y + (slot.y + slot.size / 2) * k);
  expect(await page.evaluate<number[]>(`window.__TTE__.arena.clicks()`)).toEqual([slots[1]?.cmd]);
  expect(errors).toEqual([]);
});

test('the ?ff=arenaDemo,arcade hook mounts the pan camera too', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arenaDemo,arcade`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const c = await placeAndSettle(page, 100, 1800);
  expect(c.zoom).toBeCloseTo(ZOOM_MIN, 2);
  expect(c.camZoom).toBeCloseTo(ZOOM_MIN, 2);
  expect(errors).toEqual([]);
});

test('Arcade: the KO punches the camera in past the pan framing, then eases back to it', async ({ page }) => {
  const errors = collectErrors(page);
  await openArcade(page);
  const before = await placeAndSettle(page, 760, 960);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [, foe] = a.characters(); a.setHp(foe.id, 0); a.step(1); })()`);
  // The punch-in is a ~700 ms bell on real frames (slow under SwiftShader), so poll until it clears the pan zoom by a visible margin.
  await expect.poll(async () => (await camera(page)).camZoom, { message: 'camera zooms in past 1.08x', timeout: 30_000 }).toBeGreaterThan(before.camZoom * 1.08);
  await expect.poll(async () => (await camera(page)).camZoom, { message: 'camera zoom returns to the start value', timeout: 30_000 }).toBeCloseTo(before.camZoom, 2);
  expect(errors).toEqual([]);
});
