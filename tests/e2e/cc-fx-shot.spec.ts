import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Hard-CC body overlays (iced 11, downed 12, silenced 13, dazed 10): the drawn overlay kind per CC and a no-CC baseline. Trimmed 2026-12-20
// (e2e-trim-big-loops-1220): the per-CC screenshot loop (6 arena boots, shots nobody gated on) is one boot that grants each CC in turn and
// asserts the kind. Long gate: visual, about 10 s.

const INTRO = 91;
const HOLD_TICKS = 40;
const RISE_HOLD = 30;
const KINDS: readonly { status: number; kind: string }[] = [
  { status: 0, kind: 'none' },
  { status: 11, kind: 'iced' },
  { status: 12, kind: 'downed' },
  { status: 13, kind: 'silenced' },
  { status: 10, kind: 'dazed' },
];

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('hard-CC look: each CC draws its own overlay kind, baseline draws none', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade,cc#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const foe = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); return f.id; })()`);
  for (const c of KINDS) {
    if (c.status !== 0) await page.evaluate(`window.__TTE__.arena.grantStatus(${String(foe)}, ${String(c.status)}, ${String(HOLD_TICKS)})`);
    // The downed hold eases in over 4 view frames, so the last ticks go one frame each.
    await page.evaluate(`window.__TTE__.arena.step(7)`);
    for (let i = 0; i < 5; i++) {
      await page.evaluate(`window.__TTE__.arena.step(1)`);
      await frames(page);
    }
    await frames(page);
    const p = await page.evaluate<{ heroes: { id: number; kind: string }[] }>(`window.__TTE__.arena.ccFx()`);
    expect(p.heroes.find((k) => k.id === foe)?.kind ?? 'none', c.status === 0 ? 'baseline' : `status ${String(c.status)}`).toBe(c.kind);
    // Let the CC (and the downed rise beat) run out before the next one.
    await page.evaluate(`window.__TTE__.arena.step(${String(HOLD_TICKS + 20)})`);
    await frames(page);
  }
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

// Mid-rise tilt (long gate: visual, about 10 s): the drawn rotation, one view frame per tick, against the smoothstep ease from the downed tip.
// The CC view reads the tick once per frame, so a burst `step(n)` would collapse the whole rise into its first frame; step one tick at a time.
const RISE_TICKS = 10;
const DOWNED_DEG = 75;
const TILT_TOL_DEG = 1;
test('downed rise tilt follows the smoothstep at 25/50/75 %', async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
  await page.goto(`${START}&ff=arcade,cc#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const id = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.grantStatus(f.id, 12, ${String(RISE_HOLD)}); return f.id; })()`);
  const degs: number[] = [];
  for (let i = 0; i < RISE_HOLD + RISE_TICKS + 4; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1)`);
    await frames(page);
    const rot = await page.evaluate<number | undefined>(`window.__TTE__.arena.sheets().then((s) => s && s.characters.find((c) => c.id === ${String(id)})?.rotation)`);
    degs.push(Math.round((Math.abs(rot ?? NaN) * 180) / Math.PI * 10) / 10);
  }
  // The last frame at the held tip is rise tick 0; ticks 2, 5 and 7 (20, 50, 70 %) are the whole-tick samples nearest 25/50/75 %.
  const r0 = degs.lastIndexOf(DOWNED_DEG);
  expect(r0).toBeGreaterThan(0);
  for (const k of [2, 5, 7]) {
    const fade = 1 - k / RISE_TICKS;
    const want = DOWNED_DEG * fade * fade * (3 - 2 * fade);
    expect(Math.abs((degs[r0 + k] ?? NaN) - want), `rise tick ${String(k)}: ${String(degs[r0 + k])} vs ${String(want)} deg`).toBeLessThanOrEqual(TILT_TOL_DEG);
  }
  expect(degs[r0 + RISE_TICKS]).toBe(0);
  await page.evaluate(`window.__TTE__.settled()`);
});
