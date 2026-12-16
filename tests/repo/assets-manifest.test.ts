import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/data/characters';
import { ELEMENTS } from '../../src/core/data/elements';
import { oracleAvailable } from '@testing/legacy/oracle';
import { MANIFEST_PATH, type LegacyManifest } from '../../tools/assets/extract-legacy-manifest';

const committed = readFileSync(MANIFEST_PATH, 'utf8');

describe('legacy asset manifest', () => {
  // Oracle-only: regenerates the manifest from the restored legacy tree; runs in the normal suite whenever .oracle/
  // exists (pnpm oracle:restore), skipped otherwise.
  it.skipIf(!oracleAvailable())('generator is idempotent against the committed JSON', async () => {
    const { buildManifest } = await import('../../tools/assets/extract-legacy-manifest');
    expect(`${JSON.stringify(buildManifest(), null, 2)}\n`).toBe(committed);
  });

  it('has the legacy entry counts and consistent sound ids', () => {
    const m = JSON.parse(committed) as LegacyManifest;
    expect(Object.keys(m.sprites)).toHaveLength(105); // 8 Roster 24 placeholder loop strips + 54 legacy + 2 repo-only Snag rope variants + 12 loop strips + 6 impact strips + 7 Roster 24 batch 1 sprites + 8 batch 2 sprites + 8 batch 3 sprites (EXTRA_SPRITES)
    expect(Object.keys(m.mapSprites).length).toBeGreaterThan(0);
    expect(Object.keys(m.backgrounds).length).toBeGreaterThan(0);
    expect(new Set(m.sounds.map((s) => s.id)).size).toBe(m.sounds.length);
    expect(m.sounds.length).toBeGreaterThan(0);
    expect(m.sounds.every((s) => s.url === `snd/${s.id}.ogg`)).toBe(true);
  });

  it('points the redrawn map strips at the generated img/fx files (320x80, four 80x80 frames)', () => {
    const m = JSON.parse(committed) as LegacyManifest;
    for (const key of ['tornado', 'fireCone', 'translucentFlame', 'echoFade', 'circusOfSlime', 'dummyTarget', 'eternalVoid', 'paxAdrenaline', 'rokcoreRockArmour']) {
      expect(m.mapSprites[key]?.url).toBe(`img/fx/${key}.png`);
      const png = readFileSync(resolve(import.meta.dirname, '../../public/assets', `img/fx/${key}.png`));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([320, 80]);
    }
    expect(existsSync(resolve(import.meta.dirname, '../../tools/assets/fx-gen/batch-e-map.py'))).toBe(true);
    expect(existsSync(resolve(import.meta.dirname, '../../tools/assets/fx-gen/batch-f-map.py'))).toBe(true);
  });

  it('every character has a map sprite sheet and every element a background, all files on disk (parity U12)', () => {
    const m = JSON.parse(committed) as LegacyManifest;
    const assets = resolve(import.meta.dirname, '../../public/assets');
    for (const ch of CHARACTERS) {
      const entry = m.mapSprites[ch.sprite];
      expect(entry?.url, `map sprite for ${ch.id}`).toMatch(/^img\/.+\.png$/);
      expect(existsSync(resolve(assets, entry?.url ?? 'missing')), `file for ${ch.id}`).toBe(true);
    }
    for (const el of ELEMENTS) {
      const bg = m.backgrounds[el];
      expect(bg?.url, `background for ${el}`).toMatch(/^img\/.+\.(png|jpg|webp)$/);
      expect(existsSync(resolve(assets, bg?.url ?? 'missing')), `file for ${el}`).toBe(true);
    }
  });

  it('points the four element floors at the generated img/floor files (1280x720)', () => {
    const m = JSON.parse(committed) as LegacyManifest;
    for (const key of ['fire', 'water', 'earth', 'air']) {
      expect(m.backgrounds[key]?.url).toBe(`img/floor/${key}.png`);
      expect(m.backgrounds[key]?.coords).toEqual([0, 0, 1280, 720]);
      const png = readFileSync(resolve(import.meta.dirname, '../../public/assets', `img/floor/${key}.png`));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1280, 720]);
    }
    expect(existsSync(resolve(import.meta.dirname, '../../tools/assets/stage-gen/batch-h-floors.py'))).toBe(true);
  });
});
