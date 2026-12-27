// THROWAWAY screenshot spec (arena-hazards-leftovers-1227); removed before the final commit.
import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

const DIR = '.scratch/shots';
const PREFIX = 'after';

interface Box { kind: number; phase: string; x: number; y: number; w: number; h: number }
interface Ch { id: number; team: number; x: number; y: number; w: number; h: number; hp: number }

const hazard = async (page: Page): Promise<Box | undefined> => {
  await frames(page);
  return (await page.evaluate<readonly Box[] | undefined>('window.__TTE__.arena.hazard()'))?.[0];
};
const chars = (page: Page): Promise<Ch[]> => page.evaluate<Ch[]>('window.__TTE__.arena.characters()');
const step = (page: Page, n: number, cmd = 0): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(cmd)}, 0])`);
const snap = async (page: Page, name: string): Promise<void> => {
  await frames(page);
  await page.screenshot({ path: `${DIR}/${PREFIX}-${name}.png` });
};

async function toWarning(page: Page, hero: string, stage: number): Promise<Box> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(hero);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, 91);
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await step(page, 1, 1 << 14);
  await step(page, 60);
  await step(page, 240);
  for (let i = 0; i < 40; i++) {
    const m = await hazard(page);
    if (m?.kind === stage && m.phase === 'warn') return m;
    await step(page, stage === 3 ? 50 : 25);
  }
  throw new Error('no warning');
}

test('rockfall warning with a fighter at the edge', async ({ page }) => {
  test.setTimeout(300_000);
  const box = await toWarning(page, 'rokcore', 3);
  await step(page, 40);
  const me = (await chars(page)).find((c) => c.team === 0)!;
  const foe = (await chars(page)).find((c) => c.team === 1)!;
  // The feet region: the fighter overlaps the hit box by 6 px only, below it (above when the arena floor is in the way).
  await page.evaluate(`window.__TTE__.arena.place(${String(me.id)}, ${String(box.x + box.w - 6)}, ${String(box.y + box.h - 6)}, 4)`);
  await page.evaluate(`window.__TTE__.arena.place(${String(foe.id)}, ${String(box.x > 960 ? box.x - 500 : box.x + 500)}, ${String(box.y)}, 4)`);
  await step(page, 1);
  await snap(page, 'rock-warn-edge');
  const before = (await chars(page)).find((c) => c.team === 0)!;
  console.log('rock box', JSON.stringify(box), 'fighter', JSON.stringify(before));
  for (let i = 0; i < 100 && (await hazard(page))?.phase !== 'active'; i++) await step(page, 2);
  // The view says 'active' one tick before the damage pass.
  await step(page, 2);
  await snap(page, 'rock-strike-edge');
  const after = (await chars(page)).find((c) => c.team === 0)!;
  console.log('rock hp', before.hp, '->', after.hp);
  expect(after.hp).toBeLessThan(before.hp);
  for (const age of [6, 14]) {
    await step(page, age === 6 ? 6 : 8);
    await snap(page, `rock-strike-plus${String(age)}`);
  }
});

test('lava column after the strike', async ({ page }) => {
  test.setTimeout(300_000);
  const box = await toWarning(page, 'fiara', 1);
  // Both fighters outside the lane, one each side, so the lane is mid-screen.
  const all = await chars(page);
  const me = all.find((c) => c.team === 0)!;
  const foe = all.find((c) => c.team === 1)!;
  await page.evaluate(`window.__TTE__.arena.place(${String(me.id)}, ${String(box.x - me.w - 120)}, ${String(me.y)}, 4)`);
  await page.evaluate(`window.__TTE__.arena.place(${String(foe.id)}, ${String(box.x + box.w + 120)}, ${String(foe.y)}, 4)`);
  await step(page, 25);
  await snap(page, 'lava-warn');
  for (let i = 0; i < 80 && (await hazard(page))?.phase !== 'active'; i++) await step(page, 1);
  await snap(page, 'lava-strike-plus0');
  for (const [n, age] of [[4, 4], [8, 12], [4, 16]] as const) {
    await step(page, n);
    await snap(page, `lava-strike-plus${String(age)}`);
  }
});

test('riptide chip, lesson cards and guide line', async ({ page }) => {
  test.setTimeout(300_000);
  await toWarning(page, 'curomo', 2);
  await snap(page, 'riptide-warn');

  await page.goto(`${START}#tutorial`);
  await waitForArena(page);
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await step(page, 160);
  await snap(page, 'lesson1');
  for (let i = 0; i < 30; i++) {
    const m = await hazard(page);
    if (m?.phase === 'warn') break;
    await step(page, 25);
  }
  await snap(page, 'lesson1-lava-warning');
  const title = page.locator('#tutorialTitle');
  const events: readonly object[] = [
    { kind: 'hit', ability: 3 }, { kind: 'hit', ability: 0x102 }, { kind: 'super', caster: 0 }, { kind: 'hit', ability: 3 }, { kind: 'hit', ability: 3 },
    { kind: 'weather', stage: 0 }, { kind: 'cleanse', stage: 0 },
  ];
  const send = (detail: object): Promise<unknown> => page.evaluate(`window.dispatchEvent(new CustomEvent('tte:sim-event', { detail: ${JSON.stringify(detail)} }))`);
  for (const detail of events) await send(detail);
  // Guard lesson: hold the key in the live sim (tutorial.spec.ts).
  await expect(title).toContainText('Lesson 7');
  await page.keyboard.down('KeyQ');
  await page.evaluate('window.__TTE__.arena.stepLive(30)');
  await expect.poll(async () => (await title.innerText()).includes('Lesson 8'), { timeout: 20_000 }).toBe(true);
  await page.keyboard.up('KeyQ');
  await send({ kind: 'patch' });
  await send({ kind: 'hit', ability: 3 });
  await expect(title).toContainText('Lesson 9');
  await waitForArena(page);
  await snap(page, 'lesson9');

  await page.goto('/?seed=7#guide');
  await page.locator('#guideWeatherHeading').scrollIntoViewIfNeeded();
  await page.locator('#guideWeatherHeading').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await snap(page, 'guide-weather');
});
