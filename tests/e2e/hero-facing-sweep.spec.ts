import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { looksWest } from '../../src/game/assets/native-facing';
import { collectErrors } from './parity/helpers';
import { foeOf, open1v1, place, raf } from './support/facing-shots';

// Hero facing sweep (idea qa-hero-facing-sweep): for every hero, on the left of the arena and on the right, the REAL drawn sprite (sheets probe:
// texture and the draw flip) must look at its foe. `looksWest(hero, flipX)` folds in the native-facing table (native-facing.ts), the same rule
// facing-resolver-all.test.ts pins for the resolver, so this catches a table entry, a bake or a draw path that disagrees with the screen.
// Writes, per hero and side, a canvas shot plus a result row; the last test builds one contact sheet and a pass/fail table and fails with the
// hero names. Output goes to SHOT_DIR (the router copies it back; use SHOT_DIR=.scratch/shots/facing-sweep), else a test-results dir.
// Long gate only (no @smoke). Heroes whose frame has no baked sheet row (legacy art) are reported as `legacy` and not judged here.
const OUT = process.env['SHOT_DIR'] ?? 'test-results/facing-sweep';
type Side = 'left' | 'right';
interface Row { hero: string; side: Side; foe: string; texture: string; flipX: boolean; looksWest: boolean | null; want: 'east' | 'west'; verdict: 'pass' | 'FAIL' | 'legacy' | 'missing' }
const rowFile = (hero: string, side: Side): string => `${OUT}/row-${hero}-${side}.json`;
interface Drawn { id: number; texture: string; flipX: boolean }
// Trimmed 2026-12-20 (e2e-trim-big-loops-1220): one hero per element plus the front-facing one (the 24-hero loop took about 300 s). The native-facing
// table for every hero is pinned by the native-facing repo test; this spec only proves the real draw path honours it.
const HEROES = ['fiara', 'abyssor', 'zephra', 'quarrak', 'echo'] as const;
const SIDES: readonly Side[] = ['left', 'right'];
// Rotation (e2e-hero-facing-sweep-rotate-1223): every hero boots the game and loads big atlases (about 40 s each), so by default only the heroes
// whose index is congruent to the UTC day mod SLOTS run; every hero is covered within SLOTS days. TTE_E2E_FACING_FULL=1 (weekly rest run, or a
// SHOT_DIR screenshot run) runs all of them. TTE_E2E_FACING_SLOT overrides the day slot.
const SLOTS = 4;
const FULL = process.env['TTE_E2E_FACING_FULL'] === '1' || process.env['SHOT_DIR'] !== undefined;
const SLOT = Number(process.env['TTE_E2E_FACING_SLOT'] ?? Math.floor(Date.now() / 86_400_000) % SLOTS);
const RUN_HEROES = HEROES.filter((_, i) => FULL || i % SLOTS === SLOT);

for (const hero of RUN_HEROES) {
  test(`facing sweep ${hero}`, async ({ page }) => {
    test.setTimeout(240_000);
    mkdirSync(OUT, { recursive: true });
    const errors = collectErrors(page);
    const foe = foeOf(hero);
    await open1v1(page, hero, foe);
    const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
    const me = chars.find((c) => c.team === 0)?.id;
    const them = chars.find((c) => c.team === 1)?.id;
    expect(me !== undefined && them !== undefined).toBe(true);
    for (const side of SIDES) {
      // left: hero west of its foe (should face east); right: hero east of its foe (should face west).
      const [mx, fx, myDir, foeDir] = side === 'left' ? [500, 700, 0, 4] : [700, 500, 4, 0];
      await place(page, String(me), mx, 300, myDir);
      await place(page, String(them), fx, 300, foeDir);
      for (let i = 0; i < 12; i++) { await page.evaluate('window.__TTE__.arena.stepLive(1)'); await raf(page); }
      const s = await page.evaluate<{ characters: Drawn[] } | undefined>('window.__TTE__.arena.sheets()');
      const d = s?.characters.find((c) => c.id === me);
      const want = side === 'left' ? 'east' : 'west';
      let verdict: Row['verdict'];
      let west: boolean | null = null;
      if (d === undefined) verdict = 'missing';
      else if (!d.texture.endsWith(`:${hero}`)) verdict = 'legacy';
      else { west = looksWest(hero, d.flipX); verdict = west === (want === 'west') ? 'pass' : 'FAIL'; }
      const row: Row = { hero, side, foe, texture: d?.texture ?? '', flipX: d?.flipX ?? false, looksWest: west, want, verdict };
      writeFileSync(rowFile(hero, side), JSON.stringify(row));
      await page.locator('#game canvas').screenshot({ path: `${OUT}/${hero}-${side}.png` });
    }
    expect(errors).toEqual([]);
    const rows = SIDES.map((sd) => JSON.parse(readFileSync(rowFile(hero, sd), 'utf8')) as Row);
    expect(rows.filter((r) => r.verdict === 'FAIL' || r.verdict === 'missing').map((r) => `${r.hero} ${r.side}: ${r.verdict}`)).toEqual([]);
  });
}

test('facing sweep contact sheet and table', async ({ page }) => {
  expect(RUN_HEROES.length, 'the rotation picked no hero').toBeGreaterThan(0);
  const rows: Row[] = [];
  for (const hero of RUN_HEROES) for (const side of SIDES) rows.push(JSON.parse(readFileSync(rowFile(hero, side), 'utf8')) as Row);
  const table = ['| hero | side | foe | want | looks west | verdict |', '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.hero} | ${r.side} | ${r.foe} | ${r.want} | ${String(r.looksWest)} | ${r.verdict} |`)].join('\n');
  writeFileSync(`${OUT}/facing-sweep-table.md`, `${table}\n`);
  const cell = (r: Row): string => {
    const img = readFileSync(`${OUT}/${r.hero}-${r.side}.png`).toString('base64');
    const col = r.verdict === 'pass' ? '#2a7' : r.verdict === 'legacy' ? '#aa3' : '#d33';
    return `<div style="border:3px solid ${col};width:300px"><img style="width:300px;display:block" src="data:image/png;base64,${img}"><div style="font:12px monospace;color:#fff;background:${col};padding:2px">${r.hero} ${r.side} (foe ${r.side === 'left' ? 'east' : 'west'}): ${r.verdict}</div></div>`;
  };
  await page.setContent(`<body style="margin:0;background:#111"><div style="display:grid;grid-template-columns:repeat(4,306px);gap:4px;padding:4px">${rows.map(cell).join('')}</div></body>`);
  await page.screenshot({ path: `${OUT}/facing-sweep-contact-sheet.png`, fullPage: true });
  const bad = [...new Set(rows.filter((r) => r.verdict === 'FAIL' || r.verdict === 'missing').map((r) => r.hero))];
  expect(bad, `heroes facing the wrong way: ${bad.join(', ')}`).toEqual([]);
});
