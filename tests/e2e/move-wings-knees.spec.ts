import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Wing flap and knee bend while walking (idea move-animation-wings-knees): a winged (Sindarosa) and a legged (Treenoc) hero
// walk in real time against a still dummy; a short run of frames shows the body moving, and $SHOT_DIR keeps the real
// screenshot sequence. Reduced motion keeps the walk row but no extra bob.
async function frames(page: Page, hero: string, tag: string): Promise<string[]> {
  await page.goto(`/?ff=arenaDemo,arcade&seed=7&hero=${hero}&foe=dummy`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await expect.poll(async () => page.evaluate<number>(`window.__TTE__.state().tick`), { timeout: 20_000, message: 'round intro finishes' }).toBeGreaterThan(95); // round intro (91 ticks) is over
  await page.keyboard.down('KeyD');
  const t0 = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await expect.poll(async () => page.evaluate<number>(`window.__TTE__.state().tick`), { timeout: 10_000, message: 'about 250 ms of walking elapses' }).toBeGreaterThan(t0 + 12); // about 250 ms of walking
  // A page.screenshot costs about 11 s on the PC, so sample the drawn pose in the page (sheets probe: frame, rotation, motif) and shoot once after.
  const poses: string[] = [];
  for (let i = 0; i < 6; i++) {
    poses.push(
      await page.evaluate<string>(`(async () => { const t = window.__TTE__.arena; const me = t.characters().find((c) => c.team === 0); const c = (await t.sheets())?.characters.find((x) => x.id === (me && me.id)); return c ? [c.frame, c.rotation, c.motifRot, c.boxL, c.boxR].join('|') : 'none'; })()`),
    );
    await page.evaluate('new Promise((r) => { let k = 0; const f = () => (++k >= 6 ? r(0) : requestAnimationFrame(f)); requestAnimationFrame(f); })');
  }
  const box = await page.locator('#game canvas').boundingBox();
  const clip = box && { x: box.x + box.width * 0.25, y: box.y + box.height * 0.25, width: box.width * 0.5, height: box.height * 0.5 };
  if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/${tag}.png`, ...(clip && { clip }) });
  await page.keyboard.up('KeyD');
  return poses;
}

for (const [hero, kind] of [['sindarosa', 'wings'], ['treenoc', 'knees']] as const) {
  test(`${kind}: ${hero} walking animates frame to frame without errors`, async ({ page }) => {
    const errors = collectErrors(page);
    const poses = await frames(page, hero, `${kind}-${hero}`);
    expect(new Set(poses).size, poses.join(' ; ')).toBeGreaterThan(2);
    expect(errors).toEqual([]);
  });
}

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a walking winged hero still renders without errors', async ({ page }) => {
    const errors = collectErrors(page);
    await frames(page, 'sindarosa', 'wings-reduced');
    expect(errors).toEqual([]);
  });
});
