import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Floor-contrast shots (ideas/brainstorm/floor-contrast-per-element-shots.md): the fixed-tick shots of headless-fixed-tick-shots.spec.ts
// go through the arcade stage pick, so each element's real tile floor is behind the hero. The hero calls its own weather to swap the
// stage (as arcade-stage-floors.spec.ts), then banner-free idle and super shots are taken at exact ticks (manual=1 holds the sim).
// Shots go to .scratch/floor-contrast/ (or $SHOT_DIR) and are attached. Long gate (visual, no @smoke).
const WEATHER = 1 << 14;
const SUPER = 1 << 13;
const CASES: ReadonlyArray<readonly [string, string, number]> = [['fire', 'sindarosa', 1], ['water', 'curomo', 2], ['air', 'echo', 4], ['earth', 'rokcore', 3]];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/floor-contrast';
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

for (const [element, hero, stage] of CASES) {
  test(`floor contrast shots on the arcade ${element} stage`, async ({ page }, info) => {
    test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
    await page.evaluate(FRAMES);
    const t = await page.evaluate<{ stage: number; backdrop: string } | undefined>('window.__TTE__.arena.terrain()');
    expect(t).toMatchObject({ stage, backdrop: element });
    mkdirSync(DIR, { recursive: true });
    const shot = async (name: string): Promise<void> => {
      await page.evaluate(FRAMES);
      const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}-${element}.png` });
      await info.attach(`${name}-${element}`, { body: png, contentType: 'image/png' });
      expect(png.length).toBeGreaterThan(2000);
    };
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 500, 360, 0); a.place(f.id, 900, 360, 4); a.step(150, [0, 0]); })()`);
    await shot('idle');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); a.step(15, [0, 0]); })()`);
    await shot('super');
    expect(errors).toEqual([]);
  });
}

// Border / veil tuning shots (ideas/brainstorm/terrain-border-and-veil-tuning-shots.md): the same idle tick per stage with the
// patch border on and off, and the air stage with the veil at 0 / 0.32 / 0.5 (dev/test-only window.__TTE_TERRAIN_TUNE__).
// The veil shots are their own test: five shots in one air test took 57 s on the PC (limit 60 s); now each test takes 2 or 3.
const TUNE_DIR = process.env['SHOT_DIR'] ?? '.scratch/terrain-tuning';
const VEILS = [0, 0.32, 0.5];
type Tune = [string, { border: boolean; veil?: number }];
async function tuningShots(page: Page, info: TestInfo, element: string, hero: string, stage: number, variants: Tune[]): Promise<void> {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(hero);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await page.evaluate(FRAMES);
  expect(await page.evaluate<{ stage: number } | undefined>('window.__TTE__.arena.terrain()')).toMatchObject({ stage });
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 500, 360, 0); a.place(f.id, 900, 360, 4); a.step(150, [0, 0]); })()`);
  mkdirSync(TUNE_DIR, { recursive: true });
  for (const [name, tune] of variants) {
    await page.evaluate(`window.__TTE_TERRAIN_TUNE__ = ${JSON.stringify(tune)}`);
    await page.evaluate(FRAMES);
    await page.evaluate(FRAMES);
    const png = await page.locator('#game canvas').screenshot({ path: `${TUNE_DIR}/${element}-${name}.png` });
    await info.attach(`${element}-${name}`, { body: png, contentType: 'image/png' });
    expect(png.length).toBeGreaterThan(2000);
  }
  expect(errors).toEqual([]);
}
for (const [element, hero, stage] of CASES) {
  test(`border tuning shots on the arcade ${element} stage`, async ({ page }, info) => {
    await tuningShots(page, info, element, hero, stage, [['border-on', { border: true }], ['border-off', { border: false }]]);
  });
}
test('veil tuning shots on the arcade air stage', async ({ page }, info) => {
  await tuningShots(page, info, 'air', 'echo', 4, VEILS.map((v): Tune => [`veil-${String(v)}`, { border: true, veil: v }]));
});
