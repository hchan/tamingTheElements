import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { CMD, INTRO, SHOT_DIR, place, settleCamera, step } from './support/facing-shots';
import { frames, waitForArena } from './support/wait';

// Temporary picture spec (knockback-marks-direction-1229), removed after the shots. Long gate: visual, about 1-2 min.
// A knocked-back hero with no stun: a hit, then the victim's Run press breaks the stun and leaves the push.

test.use({ viewport: { width: 1280, height: 720 } });
test.describe.configure({ retries: 0 });

interface Hero { id: number; kind: string; segs: number }
interface Char { id: number; team: number; x: number }

const chars = (page: Page): Promise<Char[]> => page.evaluate<Char[]>('window.__TTE__.arena.characters()');
const fx = async (page: Page, id: number): Promise<Hero | undefined> =>
  (await page.evaluate<{ heroes: Hero[] }>('window.__TTE__.arena.ccFx()')).heroes.find((h) => h.id === id);

async function shoot(page: Page, name: string, attackerX: number, victimX: number, dir: string): Promise<void> {
  await page.goto(`${START}&ff=arcade,cc#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await step(page, INTRO);
  const all = await chars(page);
  const me = all.find((c) => c.team === 0)?.id ?? 0;
  const foe = all.find((c) => c.team === 1)?.id ?? 1;
  await place(page, String(me), attackerX, 360);
  await place(page, String(foe), victimX, 360);
  await settleCamera(page);
  await place(page, String(me), attackerX, 360);
  await place(page, String(foe), victimX, 360);
  await step(page, 1, [CMD.primary, 0]);
  const log: string[] = [];
  let hit = false;
  let got: Hero | undefined;
  for (let i = 0; i < 60 && !got; i++) {
    await step(page, 1, [0, hit && i % 2 === 0 ? CMD.run : 0]);
    await frames(page);
    const h = await fx(page, foe);
    const x = (await chars(page)).find((c) => c.id === foe)?.x ?? NaN;
    log.push(`${String(i)}:${h?.kind ?? '-'}@${x.toFixed(0)}`);
    if (h?.kind === 'reel') hit = true;
    if (h?.kind === 'flung') got = h;
  }
  console.log(`${name}: ${log.join(' ')}`);
  expect(got?.kind, log.join(' ')).toBe('flung');
  expect(got?.segs ?? 0).toBeGreaterThan(0);
  const x0 = (await chars(page)).find((c) => c.id === foe)?.x ?? NaN;
  await page.screenshot({ path: `${dir}/knockback-${name}.png` });
  // The hit burst covers the lines at first; shoot again as it fades, one view frame per tick.
  for (let n = 1; n <= 7; n++) {
    await step(page, 1);
    await frames(page);
    if (n === 4 || n === 7) await page.screenshot({ path: `${dir}/knockback-${name}-plus${String(n)}.png` });
  }
  expect((await fx(page, foe))?.kind).toBe('flung');
  const x1 = (await chars(page)).find((c) => c.id === foe)?.x ?? NaN;
  console.log(`${name}: victim x ${x0.toFixed(1)} then ${x1.toFixed(1)}`);
  expect(name === 'thrown-right' ? x1 - x0 : x0 - x1).toBeGreaterThan(0);
}

test('knocked-back marks trail behind a throw to the right and to the left', async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const dir = SHOT_DIR ?? info.outputDir;
  await shoot(page, 'thrown-right', 300, 600, dir);
  await shoot(page, 'thrown-left', 900, 600, dir);
  expect(errors).toEqual([]);
  await page.evaluate('window.__TTE__.settled()');
});
