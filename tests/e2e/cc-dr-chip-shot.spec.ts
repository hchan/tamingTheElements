import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Real-match shots of the crowd-control diminishing-returns chips (cc-dr-chip-shot); same helpers as headless-fixed-tick-shots.spec.ts.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
// Saved to DIR and also attached: a run routed to the PC only ships report attachments back, not files written there.
async function shot(page: Page, info: TestInfo, name: string): Promise<Buffer> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  return png;
}

// Crowd-control diminishing-returns chips (cc-dr-chip-shot): Cyclonius's Tornado dazes the foe twice; the first daze leaves the DAZE HALF chip, the
// second DAZE IMMUNE, both under the victim's bar and inside the team's chip row; a new round clears them. Tornado is on a 350-tick cooldown, longer
// than the 250 ticks a ward lasts, so the tester "No cooldowns" cheat (?cheats=1, a state edit outside the sim) makes the second cast possible.
// Long gate: visual, about 40 s, no @smoke.
test('fixed-tick shots of the daze HALF then IMMUNE chips and the new-round clear', async ({ page }, info) => {
  test.setTimeout(240_000);
  const PRIMARY = 1 << 4;
  const errors = collectErrors(page);
  await page.goto('/?manual=1&seed=7&ff=arcade,cc&cheats=1#arcade');
  await page.getByLabel('Your race').selectOption('cyclonius');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.locator('#testerBadge').click();
  await page.locator('#tester-opt-arcadeNoCooldowns').check();
  await page.locator('#testerClose').click();
  await page.evaluate('window.__TTE__.arena.step(91)');
  const foeId = await page.evaluate<number>('(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 300, 360, 0); a.place(f.id, 520, 360, 4); return f.id; })()');
  type Rect = { x: number; y: number; w: number; h: number };
  // The DR chips of the foe (team 1) as drawn: the text, its box in HUD px, and the chip rect that holds it.
  const chips = async (): Promise<{ text: string; box: Rect; rect: Rect | undefined }[]> => {
    await frames(page);
    const canvas = await page.locator('#game canvas').boundingBox();
    const k = (canvas?.width ?? 1280) / 1280;
    const texts = await page.evaluate<{ text: string; x: number; y: number; w: number; h: number }[]>('window.__TTE__.arena.hudTextSizes()');
    const rects = (await page.evaluate<{ chips: Rect[][] }>('window.__TTE__.arena.overlays()')).chips[1] ?? [];
    return texts.filter((t) => /DAZE (HALF|IMMUNE)/.test(t.text)).map((t) => {
      const box = { x: t.x / k, y: t.y / k, w: t.w / k, h: t.h / k };
      return { text: t.text, box, rect: rects.find((r) => box.x >= r.x - 1 && box.x <= r.x + r.w && box.y >= r.y - 1 && box.y <= r.y + r.h) };
    });
  };
  const foeDazed = (): Promise<boolean> => page.evaluate<boolean>(`window.__TTE__.arena.ccFx().then((p) => p.heroes.some((h) => h.id === ${String(foeId)} && h.kind === 'dazed'))`);
  const cast = async (): Promise<void> => {
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
    for (let i = 0; i < 90; i++) {
      await page.evaluate('window.__TTE__.arena.step(1)');
      // ccFx reads the view, which only updates on a rendered frame; the second (halved) daze lasts 25 ticks, so without a frame per tick it can start and end between two renders and never read dazed (cc-dr-second-cast-round-variance).
      await frames(page);
      if ((await page.evaluate<boolean>(`window.__TTE__.arena.ccFx().then((p) => p.heroes.some((h) => h.id === ${String(foeId)} && h.kind === 'dazed'))`))) return;
    }
    throw new Error(`the Tornado never dazed the foe: ${JSON.stringify(await page.evaluate('window.__TTE__.arena.characters()'))}`);
  };
  const inRow = (c: { box: Rect; rect: Rect | undefined }): void => {
    expect(c.rect, 'the chip text sits in a published chip rect').toBeDefined();
    const r = c.rect as Rect;
    // The measured Phaser text box includes its 2 px stroke padding on each side and the chip is a fixed width, so the box may pass the rect by up to 8 px while the glyphs sit inside.
    expect(c.box.x + c.box.w).toBeLessThanOrEqual(r.x + r.w + 8);
    expect(c.box.y + c.box.h).toBeLessThanOrEqual(r.y + r.h + 1);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1280);
  };
  await cast();
  await page.evaluate('window.__TTE__.arena.step(2)');
  const half = await chips();
  await shot(page, info, 'cc-dr-half');
  await info.attach('cc-dr-half.json', { body: JSON.stringify(half), contentType: 'application/json' });
  expect(half.map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE HALF']);
  half.forEach(inRow);
  // The daze (about 50 ticks, halved nothing yet) wears off, then the second Tornado lands at DR level 1: a 25-tick daze and the IMMUNE chip.
  // Step until the foe no longer reads dazed (bounded), so the second cast starts a new daze rather than returning on the first.
  for (let i = 0; i < 200 && (await foeDazed()); i++) await page.evaluate('window.__TTE__.arena.step(1)');
  expect(await foeDazed(), 'the first daze wore off').toBe(false);
  // The first Tornado and the foe's own moves may have shifted both fighters: put them back in range, facing each other, before the second cast.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 300, 360, 0); a.place(f.id, 520, 360, 4); })()`);
  await cast();
  await page.evaluate('window.__TTE__.arena.step(2)');
  const immune = await chips();
  await shot(page, info, 'cc-dr-immune');
  await info.attach('cc-dr-immune.json', { body: JSON.stringify(immune), contentType: 'application/json' });
  expect(immune.map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE IMMUNE']);
  immune.forEach(inRow);
  // A new round forgets every ward: KO the foe and step to the next ROUND banner.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foeId)}, 0); a.step(1); })()`);
  for (let i = 0; i < 40 && (await page.evaluate<string | undefined>('window.__TTE__.arena.rounds().then((r) => r?.main)')) !== 'ROUND 2'; i++) await page.evaluate('window.__TTE__.arena.step(10)');
  expect(await page.evaluate<string | undefined>('window.__TTE__.arena.rounds().then((r) => r?.main)')).toBe('ROUND 2');
  expect(await chips()).toEqual([]);
  await shot(page, info, 'cc-dr-new-round');
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
