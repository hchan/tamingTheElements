import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors, tapTourSplash } from './parity/helpers';
import { waitForArena } from './support/wait';

// The portrait rigs (tools/assets/portrait-rig, ADR-0020: Pax, Sindarosa, Curomo and the owner's originals Rokcore, Lavax, Ishimi, Morblass, Echo, Wispera, Cyclonius) in real fights. Each is drawn from its own
// 240 px sheet, ungraded, with frame names the manifest knows, and the body (the frame's visual box) keeps one display height
// through every action the fight shows, so the hero never jumps in size between rows. SHOT_DIR=<dir> saves headless screenshots
// at 1280x720 and 1920x1080 (dpr 2) for eyeballing against the portraits (tools/assets/portrait-rig/compare-shots.py).
// Page-side code is passed as strings because tsconfig.node has no DOM lib.

const SHOT_DIR = process.env['SHOT_DIR'];
const PORTRAIT = new Set(['pax', 'sindarosa', 'curomo', 'rokcore', 'lavax', 'ishimi', 'morblass', 'echo', 'wispera', 'cyclonius']);
const FRAME_NAME = /^(idle|walk|cast|hurt|guard|dash|ko|victory|tagIn)\/(E|SE|S|N|NE)#\d$/;

interface Drawn { id: number; texture: string; frame: string; flipX: boolean; graded: boolean; bodyHeight: number }
interface Sample { tick: number; drawn: Drawn[] }

/** Runs `ticks` sim ticks, `every` per rendered frame, sampling the sheet probe every `every` ticks. */
async function fight(page: Page, ticks: number, every: number): Promise<Sample[]> {
  return page.evaluate<Sample[]>(`(async () => {
    const a = window.__TTE__.arena;
    const out = [];
    // one rendered frame per sampling group (not per tick): the sheet probe is read once per group either way, so the samples are the same ticks
    for (let k = 0; k < ${String(ticks)}; k += ${String(every)}) {
      a.step(${String(every)});
      await new Promise((r) => requestAnimationFrame(r));
      const p = await a.sheets();
      out.push({ tick: k, drawn: (p ? p.characters : []).map((c) => ({ id: c.id, texture: c.texture, frame: c.frame, flipX: c.flipX, graded: c.graded, bodyHeight: c.bodyHeight })) });
    }
    return out;
  })()`);
}

/** Every sampled portrait-rig character: its own sheet, ungraded, a known frame name, one body height (within 1 px). */
function checkSamples(samples: Sample[]): Set<string> {
  const actions = new Set<string>();
  const heights = new Map<string, number[]>();
  for (const s of samples) {
    for (const c of s.drawn) {
      const hero = c.texture.replace(/^(sheet|map):/, '');
      if (!PORTRAIT.has(hero)) continue;
      expect(c.texture, `tick ${String(s.tick)}`).toBe(`sheet:${hero}`);
      expect(c.graded).toBe(false);
      expect(c.frame).toMatch(FRAME_NAME);
      actions.add(`${hero}:${c.frame.split('/')[0] ?? ''}`);
      const key = `${hero}#${String(c.id)}`;
      heights.set(key, [...(heights.get(key) ?? []), c.bodyHeight]);
    }
  }
  for (const [key, hs] of heights) {
    expect(Math.max(...hs) - Math.min(...hs), `${key} body height ${JSON.stringify([...new Set(hs)])}`).toBeLessThanOrEqual(1);
  }
  return actions;
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
}

async function arcade(page: Page, race: string, foe: string): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(race);
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(91)`);
}

// Cost (hero-portrait-shot-cost): every test boots the game and lazily loads 4096 px atlases, ~15 s idle and several times that under
// nightly load (about 20 % of the full run). By default only ONE of SLOTS runs per night, rotating by UTC day, so every hero is drawn
// at least once every SLOTS (6) nights. TTE_E2E_PORTRAIT_FULL=1 (weekly lane, or any SHOT_DIR screenshot run) runs all of them.
const PAIRS = [
  { race: 'pax', foe: 'sindarosa' },
  { race: 'curomo', foe: 'cyclonius' },
  { race: 'rokcore', foe: 'lavax' },
  { race: 'ishimi', foe: 'morblass' },
  { race: 'echo', foe: 'wispera' },
] as const;
const SLOTS = PAIRS.length + 1; // the pairs (10 heroes, each exactly once) plus the World Tour test
const FULL = process.env['TTE_E2E_PORTRAIT_FULL'] === '1' || SHOT_DIR !== undefined;
const SLOT = Number(process.env['TTE_E2E_PORTRAIT_SLOT'] ?? Math.floor(Date.now() / 86_400_000) % SLOTS);
const runSlot = (i: number): boolean => FULL || i === SLOT;

// The 1920x1080@2 copy exists for screenshots (SHOT_DIR); the assertions are viewport independent, so it only runs then.
const SIZES = [{ w: 1280, h: 720, dpr: 1 }, ...(SHOT_DIR ? [{ w: 1920, h: 1080, dpr: 2 }] : [])];
for (const size of SIZES) {
  test.describe(`${String(size.w)}x${String(size.h)}@${String(size.dpr)}`, () => {
    test.use({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr });
    const tag = String(size.w);

    PAIRS.forEach((p, i) => {
      if (!runSlot(i)) return;
      test(`${p.race} vs ${p.foe}: portrait sheets, steady body height, no missing frames`, async ({ page }) => {
        test.slow();
        const errors = collectErrors(page);
        await arcade(page, p.race, p.foe);
        // each 4096 px atlas loads lazily the first time its hero is drawn (the legacy `map:` strip shows until then): sample only once both are in
        await expect.poll(async () => page.evaluate<string[]>(`window.__TTE__.arena.sheets().then((p) => p ? p.loaded : [])`), { timeout: 90_000, intervals: [100], message: 'portrait race and foe sheets load' }).toEqual(expect.arrayContaining([p.race, p.foe]));
        await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 560, 380, 0); a.place(f.id, 760, 380, 4); })()`);
        const samples = await fight(page, 40, 20);
        await shot(page, `${tag}-${p.race}-vs-${p.foe}-idle`);
        // the AI closes in, casts and hits: walk, cast, hurt and guard rows as the fight shows them
        samples.push(...(await fight(page, 260, 10)));
        await shot(page, `${tag}-${p.race}-vs-${p.foe}-fight`);
        const actions = checkSamples(samples);
        expect([...actions].some((a) => a.startsWith(`${p.race}:`)), JSON.stringify([...actions])).toBe(true);
        expect([...actions].some((a) => a.startsWith(`${p.foe}:`)), JSON.stringify([...actions])).toBe(true);
        expect(errors).toEqual([]);
      });
    });

    if (runSlot(PAIRS.length)) test('World Tour: a portrait-rig team on the stage 1 fight', async ({ page }) => {
      test.slow();
      const errors = collectErrors(page);
      await page.goto(`${START}&ff=arcade#tour`);
      await page.getByLabel('Hero 1 (lead)').selectOption('sindarosa');
      await page.getByLabel('Hero 2').selectOption('pax');
      await page.getByLabel('Hero 3').selectOption('curomo');
      await page.getByRole('button', { name: 'Start tour' }).click();
      await page.getByRole('button', { name: 'Fight' }).click();
      await tapTourSplash(page);
      await waitForArena(page);
      await page.evaluate(`window.__TTE__.arena.step(91)`);
      // each atlas (the lead's and the stage 1 foe's) loads lazily the first time its hero is drawn (the legacy strip shows until then);
      // the foe depends on the seed and the roster (24 heroes now), so assert both drawn heroes use an atlas, whoever the foe is
      await expect.poll(async () => page.evaluate<string[]>(`window.__TTE__.arena.sheets().then((p) => p ? p.characters.map((c) => c.texture) : [])`), { timeout: 90_000, intervals: [100], message: 'sindarosa sheet is drawn' }).toEqual(expect.arrayContaining(['sheet:sindarosa']));
      const drawn = await page.evaluate<string[]>(`window.__TTE__.arena.sheets().then((p) => p ? p.characters.map((c) => c.texture) : [])`);
      expect(drawn.length === 2 && drawn.every((t) => t.startsWith('sheet:')), JSON.stringify(drawn)).toBe(true);
      const samples = await fight(page, 200, 10);
      await shot(page, `${tag}-tour-stage1`);
      const actions = checkSamples(samples);
      expect([...actions].some((a) => a.startsWith('sindarosa:')), JSON.stringify([...actions])).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
