import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIONS, framesIn, type SheetsManifest } from '../../src/game/assets/sheet-spec';

/** Same heroes and frame-name shape as tests/e2e/hero-portrait-shot.spec.ts (PORTRAIT, FRAME_NAME): `action/dir#n`, W/SW/NW are mirrored. */
const PORTRAIT = ['pax', 'sindarosa', 'curomo', 'rokcore', 'lavax', 'ishimi', 'morblass', 'echo', 'wispera', 'cyclonius'];
const FRAME_NAME_DIRS = ['E', 'SE', 'S', 'N', 'NE'];
const FRAME_NAME_ACTIONS = ['idle', 'walk', 'cast', 'hurt', 'guard', 'dash', 'ko', 'victory', 'tagIn'] as const;

const manifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../src/game/assets/sheets.generated.json'), 'utf8')) as SheetsManifest;

/** Every `action/dir#n` frame name a portrait hero should have but the atlas lacks. */
function missingFrames(m: SheetsManifest, heroes: readonly string[]): string[] {
  const missing: string[] = [];
  for (const hero of heroes) {
    const sheet = m.sheets.find((s) => s.sprite === hero);
    for (const action of FRAME_NAME_ACTIONS)
      for (const dir of FRAME_NAME_DIRS) {
        const row = sheet?.rows.find((r) => r.key === `${action}/${dir}`);
        for (let i = 0; i < framesIn(action); i++) if (row?.frames[i] === undefined) missing.push(`${hero}:${action}/${dir}#${String(i)}`);
      }
  }
  return missing;
}

describe('portrait atlas frames', () => {
  it('uses actions the sheet spec knows', () => {
    const known: string[] = ACTIONS.map(([a]) => a);
    for (const a of FRAME_NAME_ACTIONS) expect(known).toContain(a);
  });

  it('has every FRAME_NAME frame for the 10 portrait heroes', () => {
    expect(missingFrames(manifest, PORTRAIT)).toEqual([]);
  });

  it('fails when one frame key is deleted from a copy of the atlas', () => {
    const copy = structuredClone(manifest) as unknown as { sheets: { sprite: string; rows: { key: string }[] }[] };
    const sheet = copy.sheets.find((s) => s.sprite === 'pax');
    if (!sheet) throw new Error('pax sheet missing');
    sheet.rows = sheet.rows.filter((r) => r.key !== 'cast/NE');
    const missing = missingFrames(copy as unknown as SheetsManifest, PORTRAIT);
    expect(missing).toContain('pax:cast/NE#0');
    expect(missing).toHaveLength(framesIn('cast'));
  });
});
