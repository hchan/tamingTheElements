import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Throwaway (damage-number-merge-1227): a live 3v3 at normal speed (no manual=1), shot whenever several damage numbers are up.
const shotDir = process.env['SHOT_DIR'];
test.use({ viewport: { width: 1280, height: 720 } });

interface Counts { grey: number; pops: number; gold: number }

test('live 3v3: damage numbers side by side', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption('3');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page, { timeout: 90_000 });
  const count = (): Promise<Counts> => page.evaluate<Counts>(`window.__TTE__.arena.shockFx().then((s) => ({ grey: window.__TTE__.arena.fx().numbers.length, pops: s ? s.pops : 0, gold: s ? s.superNumbers : 0 }))`);
  const seen: string[] = [];
  let shots = 0;
  let last = 0;
  const end = Date.now() + 150_000;
  const keys = ['Space', 'Space', 'Enter', 'Space', 'KeyX'] as const;
  for (let i = 0; Date.now() < end && shots < 16; i++) {
    // Close in on the nearest side and keep attacking; change side now and then so the player is not stuck at a wall.
    const dir = Math.floor(i / 60) % 2 === 0 ? 'ArrowRight' : 'ArrowLeft';
    if (i % 12 === 0) await page.keyboard.down(dir);
    if (i % 12 === 6) await page.keyboard.up(dir);
    await page.keyboard.press(keys[i % keys.length] ?? 'Space', { delay: 40 });
    const c = await count();
    const several = c.grey + c.pops + c.gold >= 2 && (c.grey > 0 || c.gold > 0);
    // The first shots are of any pair with a grey or gold number; after that only the rarer mixes, so gold pairs get a place.
    const wanted = several && (shots < 8 || c.gold >= 2 || (c.gold > 0 && c.grey > 0) || c.grey >= 2);
    if (wanted && Date.now() - last > 900) {
      shots++;
      last = Date.now();
      const name = `live-${String(shots).padStart(2, '0')}-grey${String(c.grey)}-pop${String(c.pops)}-gold${String(c.gold)}`;
      seen.push(name);
      if (shotDir) await page.screenshot({ path: `${shotDir}/${name}.png` });
    }
  }
  console.log(seen.join('\n'));
  expect(shots).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
