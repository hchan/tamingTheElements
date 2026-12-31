import { expect, test, type Page } from '@playwright/test';
import { waitForArena } from './support/wait';
import { isIgnoredConsoleError } from './parity/console-filter';

// Vortigal Talon Rake colour (procedural-fx-rake-colour-cyan, view only, long gate: visual, ~60 s). The rake is drawn bone
// (RAKE_CORE_COLOR 0xe6d9b8); nothing may paint it cyan. Shots are attached to the report (test-results).
const SECONDARY = 32;
const frame = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

/** Mean R and B of the bright (luma > 215) pixels in the box around the rake centre (the foe's chest, centre of the 1280x720 frame). */
async function brightMean(page: Page, b64: string): Promise<{ n: number; r: number; b: number }> {
  return page.evaluate(`(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const X0 = 580, Y0 = 360, W = 140, H = 110;
    const d = x.getImageData(X0, Y0, W, H).data;
    let n = 0, r = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { if (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] > 215) { n++; r += d[i]; b += d[i + 2]; } }
    return { n, r: n ? r / n : 0, b: n ? b / n : 0 };
  })()`);
}

test('vortigal talon rake reads bone, not cyan', async ({ page }, info) => {
  test.setTimeout(300_000); // about 100 s alone; hit the limit in the long rest run (2026-12-31)
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?ff=arenaDemo,arcade,roster24&manual=1&seed=7&p1=vortigal&foe=pax');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 500, 380, 0); a.place(foe.id, 600, 380, 4); })()');
  await page.evaluate(frame);
  const shoot = async (name: string): Promise<Buffer> => {
    const b = await page.locator('#game canvas').screenshot();
    await info.attach(name, { body: b, contentType: 'image/png' });
    return b;
  };
  await shoot('rake-before');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(SECONDARY)}, 0])`);
  await page.evaluate(frame);
  const bright: Array<{ n: number; r: number; b: number }> = [];
  for (let t = 1; t <= 6; t++) {
    await page.evaluate('window.__TTE__.arena.step(1, [0, 0])');
    await page.evaluate(frame);
    const b64 = (await shoot(`rake-${String(t).padStart(2, '0')}`)).toString('base64');
    bright.push(await brightMean(page, b64));
  }
  await page.evaluate('window.__TTE__.arena.step(40, [0, 0])');
  await page.evaluate(frame);
  await shoot('rake-after');
  // The rake centre is the foe's contact point; its brightest pixels are the rake core and must be warm bone (R >= B), not cyan.
  const rake = bright.filter((x) => x.n >= 20);
  expect(rake.length, 'rake pixels found').toBeGreaterThan(0);
  for (const x of rake) expect(x.r, `bright mean R ${String(x.r)} vs B ${String(x.b)}`).toBeGreaterThanOrEqual(x.b);
  expect(errors).toEqual([]);
});
