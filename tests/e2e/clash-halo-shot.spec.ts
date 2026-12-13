import { expect, test, type Page } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitForArena } from './support/wait';

// QA r109 #7: a real clash burst (two opposing projectiles overlapping) must leave both hero silhouettes readable.
// Page-side code is passed as strings (tsconfig.node has no DOM lib). Shots go to the test output dir.
const INTRO = 100;
const CMDS: [number, number][] = [[16, 16], [32, 32], [16, 32], [32, 16]];

interface Pair { me: string; foe: string }
const PAIRS: Pair[] = [
  { me: 'sindarosa', foe: 'rokcore' },
  { me: 'rokcore', foe: 'cyclonius' },
  { me: 'sindarosa', foe: 'cyclonius' },
];

async function open(page: Page, p: Pair): Promise<{ me: number; foe: number }> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(p.me);
  await page.getByLabel('AI race').selectOption(p.foe);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  const chars = await page.evaluate<{ id: number; team: number }[]>(`window.__TTE__.arena.characters()`);
  return { me: chars.find((c) => c.team === 0)?.id ?? -1, foe: chars.find((c) => c.team === 1)?.id ?? -1 };
}

/** Steps one tick at a time with both pressing `cmds`; true (frame held) once the projectile count drops after two were live. */
async function clashed(page: Page, ids: { me: number; foe: number }, cmds: [number, number]): Promise<boolean> {
  return page.evaluate<boolean>(`(async () => {
    const a = window.__TTE__.arena;
    a.place(${String(ids.me)}, 700, 380, 0);
    a.place(${String(ids.foe)}, 1100, 380, 4);
    let peak = 0;
    for (let i = 0; i < 90; i++) {
      a.step(1, [${String(cmds[0])}, ${String(cmds[1])}]);
      const n = (await a.defence()).projectiles;
      if (n < peak && peak >= 2) {
        for (let k = 0; k < 3; k++) { a.step(1, [0, 0]); }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return true;
      }
      peak = Math.max(peak, n);
    }
    return false;
  })()`);
}

test.describe('clash halo', () => {
  let errors: string[] = [];
  test.beforeEach(({ page }) => {
    errors = collectErrors(page);
  });
  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

for (const p of PAIRS) {
  test(`clash between ${p.me} and ${p.foe} leaves both heroes readable`, async ({ page }, info) => {
    const ids = await open(page, p);
    let hit: [number, number] | undefined;
    for (const c of CMDS) {
      await page.evaluate(`window.__TTE__.arena.step(120)`);
      if (await clashed(page, ids, c)) { hit = c; break; }
    }
    expect(hit, 'no clash burst captured').toBeDefined();
    await page.screenshot({ path: info.outputPath(`clash-${p.me}-${p.foe}.png`) });
  });
}
});
