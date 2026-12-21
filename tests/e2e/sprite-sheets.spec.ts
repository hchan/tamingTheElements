import { expect, test } from '@playwright/test';
import { waitForArena } from './support/wait';
import { collect, drawnAs, face, openDemo, probe, type Drawn } from './support/sprite-sheets';

// Sprite sheets in the view (FUN-DESIGN 2.16 step 3). The shipped manifest has no atlases, so a real match must load
// nothing and draw the legacy art. With a test-only manifest (window.__TTE_SHEETS__, read by dev and test builds only) and
// a fixture atlas generated here and served by page.route (never written to public/ or the build), Curomo is drawn from
// the sheet: its own row facing east, the mirrored east row facing west, and the legacy art where no row exists.
// Page-side code is passed as strings because tsconfig.node has no DOM lib.

// The fixture-atlas test lives in sprite-sheets-fixture.spec.ts (same tier; split for the 4-worker tail).

test('the shipped manifest only loads atlases of characters in the match (the demo has Fiara, Pax, Curomo and Cyclonius: all rigged, none drawn from legacy)', async ({ page }) => {
  const { errors, sheetRequests } = collect(page);
  await openDemo(page);
  for (let i = 0; i < 3; i++) await page.evaluate('window.__TTE__.arena.step(10)');
  const p = await probe(page);
  expect(p?.loaded.filter((s) => s !== 'fiara' && s !== 'pax' && s !== 'curomo' && s !== 'cyclonius')).toEqual([]);
  expect(p?.characters.map((c) => c.texture).filter((t) => !t.endsWith(':fiara') && !t.endsWith(':pax') && !t.endsWith(':curomo') && !t.endsWith(':cyclonius')).sort()).toEqual([]);
  expect(sheetRequests.every((u) => u.endsWith('img/sheets/fiara.png') || u.endsWith('img/sheets/pax.png') || u.endsWith('img/sheets/curomo.png') || u.endsWith('img/sheets/cyclonius.png'))).toBe(true);
  // the load-time grim grade (hero-grade.ts) is what is drawn for the procedural rigs; the portrait rigs (Pax, Curomo) are the
  // painted portraits and are drawn as baked (tools/assets/portrait-rig)
  const portrait = (c: Drawn): boolean => c.texture.endsWith(':pax') || c.texture.endsWith(':curomo');
  expect(p?.characters.map((c) => [c.texture, c.graded])).toEqual(p?.characters.map((c) => [c.texture, !portrait(c)]));
  expect(errors).toEqual([]);
});

test('Morblass (?p1=morblass) is drawn from its rigged atlas in the real game', async ({ page }) => {
  const { errors } = collect(page);
  await page.goto('/?ff=arenaDemo&manual=1&seed=7&p1=morblass');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(1)');
  await expect.poll(async () => (await probe(page))?.characters.length ?? 0, { message: 'demo draws both characters' }).toBe(2);
  const morb = (await probe(page))?.characters.find((c) => c.texture.endsWith(':morblass'));
  expect(morb, JSON.stringify((await probe(page))?.characters)).toBeDefined();
  const id = morb?.id ?? -1;
  await face(page, id, 0);
  await expect.poll(async () => (await drawnAs(page, id))?.texture, { message: 'morblass is drawn from its sheet' }).toBe('sheet:morblass');
  await face(page, id, 7);
  await expect.poll(async () => (await drawnAs(page, id))?.frame, { message: 'morblass idle SE frame' }).toMatch(/^idle\/SE#[0-3]$/);
  expect(errors).toEqual([]);
});
