import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Earth stage cover (area-blast-view-cue): a Fire Bomb whose blast a rock covers sparks and says "Rock blocks the shot."
// The earth foe calls the weather (the earth stage; the bomber is not an earth hero), then the bomb goes off with a rock
// between it and the foe. The bomber is Lavax, a fire hero whose trap is still the plain Fire Bomb (Sindarosa plants the Ashen Maw
// since the go-live, Fiara the Ember Flutter, so neither throws a Fire Bomb any more). Shot to the test output dir (SHOT_DIR keeps it elsewhere).
const WEATHER = 1 << 14;
const TRAP = 1 << 6;
const INTRO = 91;
const frames = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

test('Arcade earth stage: a rock covering a Fire Bomb blast shows the block spark and line', async ({ page }, info) => {
  test.slow();
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('lavax');
  await page.getByLabel('AI race').selectOption('rokcore');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
  await page.evaluate(`window.__TTE__.arena.setWeatherCharge(1, 1000)`);
  await page.evaluate(`window.__TTE__.arena.step(1, [0, ${String(WEATHER)}])`);
  await page.evaluate(`window.__TTE__.arena.step(60, [0, 0])`);
  await page.evaluate(frames);
  const t = await page.evaluate<{ stage: number; rects: readonly number[] } | undefined>('window.__TTE__.arena.terrain()');
  expect(t?.stage).toBe(3);
  // The thinnest rock keeps the foe inside the bomb's trigger range on the far side.
  const rects = t?.rects ?? [];
  let best = 0;
  for (let i = 1; i * 4 < rects.length; i++) if ((rects[i * 4 + 2] ?? 0) < (rects[best * 4 + 2] ?? 0)) best = i;
  const [rx = 0, ry = 0, , rh = 0] = rects.slice(best * 4, best * 4 + 4);
  const midY = ry + rh / 2;
  // The bomb lands 72 px ahead of the bomber (56 px box, 112 px blast). The bomber stands so it lands just left of the rock and
  // the blast square reaches the foe, who stands with its centre inside the rock: the line between them crosses the rock.
  const meX = rx - 150;
  const foeX = rx + 8;
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(meX)}, ${String(midY - 40)}, 0); a.place(foe.id, ${String(foeX)}, ${String(midY - 80)}, 4); })()`);
  await page.evaluate('window.__TTE__.arena.step(150, [0, 0])');
  const line = (): Promise<string> =>
    page.evaluate<string>(`[document.getElementById('liveRegion'), document.getElementById('liveRegionAssertive')].map((n) => n ? n.textContent : '').join(' | ')`);
  const traps = async (): Promise<number> => {
    await page.evaluate(frames);
    return (await page.evaluate<readonly unknown[] | undefined>('window.__TTE__.arena.traps()'))?.length ?? 0;
  };
  // Plant the bomb, let it arm (30 ticks), then step a tick at a time until it goes off, so the spark is still up for the shot.
  await page.evaluate(`window.__TTE__.arena.step(2, [${String(TRAP)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(24, [0, 0])');
  expect(await traps(), 'the bomb is planted').toBe(1);
  for (let i = 0; i < 40 && (await traps()) > 0; i++) await page.evaluate('window.__TTE__.arena.step(1, [0, 0])');
  const diag = await page.evaluate<string>(`JSON.stringify({ c: window.__TTE__.arena.characters(), rects: ${JSON.stringify(rects)} })`);
  await expect.poll(line, { message: `the bomb never reported a rock block: ${diag}` }).toContain('Rock blocks the shot.');
  const out = process.env.SHOT_DIR;
  const shot = await page.locator('#game canvas').screenshot({ path: out ? `${out}/arcade-blast-blocked.png` : info.outputPath('arcade-blast-blocked.png') });
  expect(shot.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
