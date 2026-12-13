import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// hero-badges-overlap-shot: the hero tile "Locked" pill (CSS-only, `.heroTile[aria-disabled='true']::after`) and the "Done" chip (`.heroTileDone`,
// added when the hero's "Learn this hero" block is opened) both sit at the 14 px floor, centred over the lower face. They must not cover the name, the weapon icon or the pick flags.
// No production code sets aria-disabled on a hero tile today, so the Locked state is forced in the DOM here (a rendering check, no app backdoor).
test.use({ viewport: { width: 1280, height: 720 } });

interface Box { x: number; y: number; width: number; height: number }
const hit = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('Versus picker: Locked and Done tile badges do not cover the tile name (1280x720 screenshot)', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  const tiles = page.locator('#arcadePick .heroGrid .heroTile');
  await expect(tiles.first()).toBeVisible();
  // Done: the real path (click the hero, open "Learn this hero").
  const done = tiles.filter({ hasText: 'Fiara' });
  await done.click();
  // Opening the block fires the real `toggle` handler that marks the lesson done (set `open` directly: the summary sits below the fold).
  await page.evaluate(`document.querySelector('details.heroLesson').open = true`);
  await expect(done.locator('.heroTileDone')).toBeVisible();
  // Locked: force the state on another tile in the same row so both badges are in one frame.
  const locked = tiles.filter({ hasText: 'Treenoc' });
  await page.evaluate(`[...document.querySelectorAll('#arcadePick .heroTile')].find((t) => t.textContent.includes('Treenoc')).setAttribute('aria-disabled', 'true')`);
  await locked.scrollIntoViewIfNeeded();
  const shots = process.env['VS_SHOTS'];
  await page.screenshot({ path: shots ? `${shots}/hero-badges-1280x720.png` : info.outputPath('hero-badges-1280x720.png') });
  await info.attach('hero-badges', { body: await page.screenshot(), contentType: 'image/png' });

  // The Locked pill is a pseudo-element: measure it from the tile's computed style (absolute, left/top offsets centred by translateX(-50%), font, text width).
  const pill = await page.evaluate<Box>(`(() => {
    const t = [...document.querySelectorAll('#arcadePick .heroTile')].find((x) => x.textContent.includes('Treenoc'));
    const cs = getComputedStyle(t, '::after');
    const r = t.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.textContent = 'Locked';
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + cs.font + ';padding:' + cs.padding;
    t.append(probe);
    const pr = probe.getBoundingClientRect();
    probe.remove();
    return { x: r.left + parseFloat(cs.left) - pr.width / 2, y: r.top + parseFloat(cs.top), width: pr.width, height: pr.height };
  })()`);
  const lockedName = await locked.locator('.heroTileName').boundingBox();
  const chip = await done.locator('.heroTileDone').boundingBox();
  const doneName = await done.locator('.heroTileName').boundingBox();
  expect(lockedName && chip && doneName).toBeTruthy();
  if (!lockedName || !chip || !doneName) return;
  expect(hit(pill, lockedName), `Locked pill ${JSON.stringify(pill)} vs name ${JSON.stringify(lockedName)}`).toBe(false);
  expect(hit(chip, doneName), `Done chip ${JSON.stringify(chip)} vs name ${JSON.stringify(doneName)}`).toBe(false);
  // The weapon icon (both tiles) and the pick flags (Fiara is picked) sit in the top corners.
  for (const [badge, tile] of [[pill, locked], [chip, done]] as const) {
    const icon = await tile.locator('.heroStyle').boundingBox();
    expect(icon).toBeTruthy();
    if (icon) expect(hit(badge, icon), `badge ${JSON.stringify(badge)} vs weapon icon ${JSON.stringify(icon)}`).toBe(false);
  }
  const flags = await done.locator('.vsFlags').boundingBox();
  expect(flags).toBeTruthy();
  if (flags) expect(hit(chip, flags), `Done chip ${JSON.stringify(chip)} vs pick flags ${JSON.stringify(flags)}`).toBe(false);
  expect(errors).toEqual([]);
});
