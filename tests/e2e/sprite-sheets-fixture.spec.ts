import { expect, test } from '@playwright/test';
import { FIXTURE_MANIFEST, collect, drawnAs, face, fixtureAtlas, openDemo, probe } from './support/sprite-sheets';

// Sprite sheets in the view (FUN-DESIGN 2.16 step 3). The shipped manifest has no atlases, so a real match must load
// nothing and draw the legacy art. With a test-only manifest (window.__TTE_SHEETS__, read by dev and test builds only) and
// a fixture atlas generated here and served by page.route (never written to public/ or the build), Curomo is drawn from
// the sheet: its own row facing east, the mirrored east row facing west, and the legacy art where no row exists.
// Page-side code is passed as strings because tsconfig.node has no DOM lib.

// Split from sprite-sheets.spec.ts (the fixture-atlas test is its slowest).

test('a fixture sheet: own row, mirrored row, legacy fallback, and only the characters in the match are loaded', async ({ page }) => {
  const { errors, sheetRequests } = collect(page);
  const png = fixtureAtlas();
  await page.route('**/assets/img/sheets/curomo.png', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }));
  await page.addInitScript(`window.__TTE_SHEETS__ = ${JSON.stringify(FIXTURE_MANIFEST)};`);
  const id = await openDemo(page);

  await expect.poll(async () => (await probe(page))?.loaded, { message: 'curomo sheet is loaded' }).toEqual(['curomo']);
  // Facing east: the own idle row, upright (the sheet replaces the procedural lean and breathing).
  await face(page, id, 0);
  await expect.poll(() => drawnAs(page, id), { message: 'curomo faces east from its own idle row' }).toMatchObject({ texture: 'sheet:curomo', frame: expect.stringMatching(/^idle\/E#[0-3]$/), flipX: false });
  // only the idle body motif (at most 1.5 degrees) may tilt it
  expect(Math.abs((await drawnAs(page, id))?.rotation ?? 9)).toBeLessThanOrEqual(0.03);
  // Facing west: no idle/W row, so the east row mirrored.
  await face(page, id, 4);
  await expect.poll(() => drawnAs(page, id), { message: 'curomo faces west as the mirrored east row' }).toMatchObject({ texture: 'sheet:curomo', frame: expect.stringMatching(/^idle\/E#[0-3]$/), flipX: true });
  // A direction with no row and nothing to mirror: the legacy art, exactly as before.
  await face(page, id, 2);
  await expect.poll(async () => (await drawnAs(page, id))?.texture, { message: 'curomo keeps the legacy art where no row exists' }).toBe('map:curomo');
  // Pax has no sheet: never requested, always legacy.
  const pax = (await probe(page))?.characters.find((c) => c.id !== id);
  expect(pax?.texture).toBe('map:pax');
  expect(sheetRequests.map((u) => u.replace(/^.*\/assets\//, ''))).toEqual(['img/sheets/curomo.png']);
  expect(errors).toEqual([]);
});
