import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SERIF_FONT } from '../../src/game/fx/fx-font';
import { HUD_FONT } from '../../src/game/hud/hud-ctx';
import { repoRoot } from './helpers/repo-root';

const FX_DIR = join(repoRoot, 'src/game/fx');
const HUD_DIR = join(repoRoot, 'src/game/hud');
const LITERAL = 'Georgia, "Times New Roman", serif';

const offendersIn = (dir: string, skip: string): string[] =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && f !== skip)
    .filter((f) => readFileSync(join(dir, f), 'utf8').includes(LITERAL));

describe('fx serif font stack', () => {
  it('is spelled out only in fx-font.ts', () => {
    expect(offendersIn(FX_DIR, 'fx-font.ts')).toEqual([]);
    expect(offendersIn(HUD_DIR, '')).toEqual([]);
  });

  it('defines the stack in the fx-font.ts leaf', () => {
    expect(readFileSync(join(FX_DIR, 'fx-font.ts'), 'utf8')).toContain(LITERAL);
  });

  it('HUD_FONT is the same stack as SERIF_FONT', () => {
    expect(HUD_FONT).toBe(SERIF_FONT);
  });
});
