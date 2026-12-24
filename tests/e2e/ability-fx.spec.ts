import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { runsToday, utcDay } from './support/day-subset';
import { frames, waitForArena } from './support/wait';

// Presentation of the weak ability visuals the audit found (ideas/done/ability-graphics-audit-defects.md): Rock Armour,
// Adrenaline and Fire Dance get an aura, Fire Heal a pop even at full HP; Rock Pellet, Strangling Branches and Crimson Fire a
// contrast halo. SHOT_DIR=<dir> also saves screenshots 1, 5 and 10 ticks after each cast (headless; never needed to pass).

interface AuraProbe {
  readonly auras: readonly { id: number; kind: string; shape: string }[];
  readonly pops: readonly { id: number; word: string; hudTop: number; hudX0: number; hudX1: number; ceil: number }[];
  readonly lashes: readonly { team: number; age: number }[];
}
const INTRO = 91;
const PRIMARY = 16;
const SECONDARY = 32;
const SHOT_DIR = process.env['SHOT_DIR'];

// Cost (e2e-ability-fx-rotate-1223): each cast and super test boots the game. By default a UTC-day quarter of the cast and super loops
// runs (every one within 4 days); the snag tests and the lavax super (the ability-graphics-audit burst fix) run every day.
// TTE_E2E_ABILITY_FX_FULL=1 (or any SHOT_DIR screenshot run) runs them all.
const FULL = process.env['TTE_E2E_ABILITY_FX_FULL'] === '1' || SHOT_DIR !== undefined;
const SLOTS = 4;
const day = process.env['TTE_E2E_ABILITY_FX_DAY'] === undefined ? utcDay(Date.now()) : Number(process.env['TTE_E2E_ABILITY_FX_DAY']);
const runRotating = (i: number, pinned: readonly number[] = []): boolean => runsToday(i, { day, slots: SLOTS, full: FULL, pinned });

const probe = (page: Page): Promise<AuraProbe | undefined> => page.evaluate<AuraProbe | undefined>(`window.__TTE__.arena.abilityFx()`);

async function start(page: Page, me: string, foe: string, gap: number): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(me);
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  // One evaluate: the intro ticks (blind, nothing is read until the next render) and the placement.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(${String(INTRO)}); const [m, f] = a.characters(); a.place(m.id, 700, 360, 0); a.place(f.id, ${String(700 + gap)}, 360, 4); })()`);
  // The aura view detects a cast by comparing the cooldown it saw on the previous render with this one. Make sure a render has
  // sampled the pre-cast state; on a loaded machine the first render could otherwise come after the cast and see no change.
  await frames(page);
}

async function shots(page: Page, name: string, command: number): Promise<void> {
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(command)}, 0])`);
  let done = 1;
  for (const at of [1, 5, 10]) {
    await page.evaluate(`window.__TTE__.arena.step(${String(at - done)})`);
    done = at;
    await frames(page);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/${name}-${String(at)}.png` });
    }
  }
}

// Trimmed 2026-12-20 (e2e-trim-big-loops-1220): one cast per element or distinct code path (16 casts took about 120 s); the buff, snag, heal and
// super tests below keep their own assertions. Trimmed again 2026-12-21 (e2e-30min-trim-ability-fx-1221): Crimson Fire (its screenshot-only spec was deleted, e2e-trophy-c1-delete-shots-1223)
// and Curomo's Ice Shock (ice-shock-fx.spec.ts, cast-tint.spec.ts) are cast and checked for page errors in their own specs.
const CASES = [
  { name: 'rock-pellet', me: 'rokcore', gap: 600, cmd: SECONDARY },
  { name: 'strangling-branches', me: 'treenoc', gap: 150, cmd: SECONDARY },
  { name: 'ishimi-blast', me: 'ishimi', gap: 500, cmd: SECONDARY },
] as const;

CASES.forEach((c, i) => {
  if (!runRotating(i)) return;
  test(`${c.name}: cast shots, no page errors`, async ({ page }) => {
    const errors = collectErrors(page);
    await start(page, c.me, 'sindarosa', c.gap);
    await shots(page, c.name, c.cmd);
    expect(errors).toEqual([]);
  });
});

// Buff auras (Rock Armour, Adrenaline, Fire Dance), the Fire Heal HEAL pop and the reduced-motion aura moved to unit tests
// (ideas/done/e2e-ability-fx-unit-pinned-1222.md): ability-aura-view.test.ts, ability-aura-view.cast.test.ts, sim abilities.test.ts.

test('snag: a rope lash and a SNAG word show on the cast, before any hit', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page, 'treenoc', 'sindarosa', 900);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
  await frames(page);
  const p = await probe(page);
  expect(p?.lashes.length).toBe(1);
  expect(p?.pops.map((x) => x.word)).toContain('SNAG');
  await page.evaluate(`window.__TTE__.arena.step(40)`);
  await frames(page);
  expect((await probe(page))?.lashes).toEqual([]);
  expect(errors).toEqual([]);
});

// SNAG-CEIL-1: the floating SNAG / HEAL word stops under the dark scrim and the status chips (the Hud scene draws over the Arena).
interface Box { text: string; x: number; y: number; w: number; h: number }
const SNAG_VIEWS = [
  { name: '1280x720', size: { width: 1280, height: 720 } },
] as const;

for (const v of SNAG_VIEWS) {
  test.describe(`snag pop under the chips, ${v.name}`, () => {
    test.use({ viewport: v.size, deviceScaleFactor: 1 });
    test('the word stays below the scrim and clear of every status chip it overlaps', async ({ page }) => {
      const errors = collectErrors(page);
      await start(page, 'treenoc', 'sindarosa', 900);
      // The caster stands near the top of the arena, so the rising word reaches the chip rows; both teams show chips.
      await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 700, 60, 0); a.place(f.id, 1500, 360, 4); a.grantStatus(m.id, 1, 900); a.grantStatus(m.id, 3, 900); a.grantStatus(f.id, 10, 900); a.grantStatus(f.id, 11, 900); a.step(2); })()`);
      await frames(page);
      const canvas = await page.locator('#game canvas').boundingBox(); // fixed viewport: measured once, not per sample
      const k = (canvas?.height ?? 720) / 720; // CSS px per HUD px (hudTextSizes is in CSS px from the 1280 box origin)
      let seen = 0;
      for (let i = 0; i < 6; i++) {
        // The cast tick and the first sample tick are one blind step; each sample then reads the probe and the HUD texts in one evaluate.
        await page.evaluate(i === 0 ? `(() => { const a = window.__TTE__.arena; a.step(1, [${String(PRIMARY)}, 0]); a.step(1); })()` : `window.__TTE__.arena.step(8)`);
        await frames(page);
        const read = await page.evaluate<{ fx: AuraProbe | undefined; texts: Box[] }>(`(async () => ({ fx: await window.__TTE__.arena.abilityFx(), texts: await window.__TTE__.arena.hudTextSizes() }))()`);
        const pops = read.fx?.pops.filter((p) => p.word === 'SNAG' && p.ceil > 0) ?? []; // ceil 0: still held under a banner, not drawn yet
        const texts = read.texts;
        const chips = texts.filter((t) => /SNAG|STUN|ROOT|DAZE|ICED|ARMOUR|ADREN|SPEED|\bTHAW/i.test(t.text) && t.y / k > 70);
        for (const p of pops) {
          seen++;
          expect(p.hudTop, `pop top ${String(p.hudTop)} below its ceiling ${String(p.ceil)}`).toBeGreaterThanOrEqual(p.ceil - 1);
          expect(p.ceil).toBeGreaterThanOrEqual(102);
          for (const c of chips) {
            if (c.x / k >= p.hudX1 || (c.x + c.w) / k <= p.hudX0) continue;
            expect(p.hudTop, `SNAG top ${String(p.hudTop)} under chip "${c.text}" bottom ${String((c.y + c.h) / k)}`).toBeGreaterThanOrEqual((c.y + c.h) / k - 1);
          }
        }
      }
      expect(seen).toBeGreaterThan(0);
      if (SHOT_DIR) {
        mkdirSync(SHOT_DIR, { recursive: true });
        await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/snag-ceil-${v.name.replace(/\W+/g, '-')}.png` });
      }
      expect(errors).toEqual([]);
    });
  });
}

const SUPER = 1 << 13;
const ELEMENT_SHAPES = [
  { race: 'lavax', element: 'fire', shape: 'star' },
  { race: 'curomo', element: 'water', shape: 'rings' },
  { race: 'cyclonius', element: 'air', shape: 'swirl' },
  { race: 'rokcore', element: 'earth', shape: 'squares' },
] as const;

// Rotation index continues after CASES; lavax (index 0 of the shapes) is the pinned one.
ELEMENT_SHAPES.forEach((e, j) => {
  if (!runRotating(CASES.length + j, [CASES.length])) return;
  test(`super (${e.race}): a ${e.shape} burst of its own shape shows and clears`, async ({ page }) => {
    const errors = collectErrors(page);
    await start(page, e.race, 'sindarosa', 500);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); a.step(10); })()`);
    const read = (): Promise<{ element: string; shape: string; age: number; paths: number } | undefined> =>
      page.evaluate(`window.__TTE__.arena.superBurst()`);
    await frames(page); // the burst is drawn by a render; poll fast after it instead of on the default 100-1000 ms back-off
    let burst: Awaited<ReturnType<typeof read>>;
    await expect.poll(async () => (burst = await read())?.shape, { message: 'ability fx shape', intervals: [50] }).toBe(e.shape);
    expect(burst?.element).toBe(e.element); // the same read that matched the shape: no second round trip
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await frames(page);
      await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/super-${e.race}-10.png` });
    }
    await page.evaluate(`window.__TTE__.arena.step(90)`);
    await frames(page);
    expect(await read()).toBeUndefined();
    expect(errors).toEqual([]);
  });
});
