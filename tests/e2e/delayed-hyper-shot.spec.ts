import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// Real-match proof of the delayed hyper chain (docs/design/delayed-hyper.md S10): a 3v3 Arcade team with a full bar presses Super, then
// presses it again after the freeze, twice. Each fresh press cuts the running super, tags the next teammate in at the caster's spot and
// starts that hero's own super (A to B to C), each with its own cut-in. Page-side code is passed as strings (no DOM lib in tsconfig.node).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const SUPER = 1 << 13;
const INTRO = 91;
/** Past the 16-tick super freeze, so the next press is a fresh rising edge in the chain window (50 ticks). */
const AFTER_FREEZE = 30;

const step = (page: Page, n: number, cmds = [0, 0]): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(cmds[0])}, ${String(cmds[1])}])`);
/** One Super press, then idle ticks: a hit-stop may hold the press in the buffer before the chain fires. */
const press = async (page: Page): Promise<void> => { await step(page, 1, [SUPER, 0]); await step(page, 4); };
const cutName = async (page: Page): Promise<string | undefined> => (await page.evaluate<{ name: string } | undefined>('window.__TTE__.arena.superFx()'))?.name;
const banner = async (page: Page): Promise<string> => (await page.evaluate<{ banner: string }>('window.__TTE__.arena.fx()')).banner;
const heroOf = async (page: Page): Promise<number> => (await characters(page, 0))[0]?.id ?? -1;

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
}

// Long gate: visual, takes a shot, no @smoke.
test('3v3: two fresh Super presses chain A to B to C, each with its own cut-in and the partner at the caster spot', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('3');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('Your third hero (3v3)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  const first = await heroOf(page);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(first)}, 300, 360, 0); a.setMeter(0, 3000); })()`);

  // Link 1: the plain super.
  await press(page);
  await expect.poll(() => cutName(page), { message: 'link 1 cut-in shows' }).toBeTruthy();
  const cut1 = await cutName(page);
  await step(page, AFTER_FREEZE);

  // Link 2: a fresh press chains the next teammate in at the caster's spot with their own cut-in.
  await press(page);
  const second = await heroOf(page);
  expect(second, 'the partner swapped in').not.toBe(first);
  const at = await page.evaluate<number>('window.__TTE__.arena.characters().find((c) => c.team === 0).x');
  expect(Math.abs(at - 300), 'at the caster spot').toBeLessThan(80);
  await expect.poll(async () => { const n = await cutName(page); return n !== undefined && n !== cut1; }, { message: 'link 2 shows its own cut-in' }).toBe(true);
  await expect.poll(() => banner(page), { message: 'link 2 shows the HYPER x2 counter' }).toBe('HYPER x2');
  const cut2 = await cutName(page);
  await step(page, AFTER_FREEZE);

  // Link 3: the third hero completes the team chain; the shot is taken in its cut-in.
  await press(page);
  const third = await heroOf(page);
  expect(new Set([first, second, third]).size, 'three distinct heroes in the chain').toBe(3);
  await expect.poll(async () => { const n = await cutName(page); return n !== undefined && n !== cut2; }, { message: 'link 3 shows its own cut-in' }).toBe(true);
  await expect.poll(() => banner(page), { message: 'link 3 shows the TEAM HYPER counter' }).toBe('TEAM HYPER');
  await shot(page, info, 'delayed-hyper-team-chain');
  // Three bars spent from a full 3000 (hits may have refilled a little): under one bar is left.
  expect((await page.evaluate<[number, number]>('window.__TTE__.arena.fx().meter'))[0]).toBeLessThan(1000);
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
