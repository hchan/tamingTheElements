import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { waitForArena } from './support/wait';

// Echo's idle afterimage (IA10): a standing Echo now and then leaves a fading copy of itself. Shot to $SHOT_DIR when set.
const shotDir = process.env['SHOT_DIR'];
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const ghosts = (page: Page): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.defence()?.ghosts ?? 0`);

test('a standing Echo leaves an afterimage while idle', async ({ page }, info) => {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('echo');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91)');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 400, 360, 0); a.place(foe.id, 1100, 360, 4); })()`);
  let seen = 0;
  for (let i = 0; i < 400 && seen === 0; i++) {
    await page.evaluate('window.__TTE__.arena.stepLive(1)');
    await frames(page);
    seen = await ghosts(page);
  }
  expect(seen).toBeGreaterThan(0);
  const name = 'echo-afterimage.png';
  const png = await page.screenshot({ path: shotDir ? `${shotDir}/${name}` : info.outputPath(name) });
  expect(png.length).toBeGreaterThan(2000);
});
