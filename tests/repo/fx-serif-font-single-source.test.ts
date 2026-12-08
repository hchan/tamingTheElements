import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

const FX_DIR = join(repoRoot, 'src/game/fx');
const LITERAL = 'Georgia, "Times New Roman", serif';

describe('fx serif font stack', () => {
  it('is spelled out only in fx-font.ts', () => {
    const files = readdirSync(FX_DIR).filter((f) => f.endsWith('.ts') && f !== 'fx-font.ts');
    const offenders = files.filter((f) => readFileSync(join(FX_DIR, f), 'utf8').includes(LITERAL));
    expect(offenders).toEqual([]);
  });

  it('defines the stack in the fx-font.ts leaf', () => {
    expect(readFileSync(join(FX_DIR, 'fx-font.ts'), 'utf8')).toContain(LITERAL);
  });
});
