import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/ROUND-PACING.md');
const tool = read('tools/sim/round-pacing.ts');
const arcade = read('src/core/data/arcade.ts');
const pkg = read('package.json');

describe('docs/ROUND-PACING.md claims', () => {
  it('documents every flag the tool parses', () => {
    for (const flag of ['seeds', 'seed', 'a', 'b', 'ai-level']) {
      expect(doc).toContain(`--${flag}`);
      expect(tool).toMatch(new RegExp(`['"]?${flag}['"]?: \\{ type: 'string' \\}`));
    }
  });

  it('still has no package script', () => {
    expect(doc).toContain('(no package script)');
    expect(pkg).not.toContain('round-pacing');
  });

  it('documents output keys the tool emits', () => {
    for (const key of ['roundLengths', 'koGaps', 'medianRoundLength', 'medianKoToNextRound']) {
      expect(doc).toContain(key);
      expect(tool).toContain(key);
    }
  });

  it('names tick constants that exist in arcade.ts', () => {
    for (const c of ['ROUND_INTRO_TICKS', 'KO_PHASE_TICKS', 'ROUND_END_TICKS']) {
      expect(doc).toContain(`\`${c}\``);
      expect(arcade).toMatch(new RegExp(`export const ${c}\\b`));
    }
  });
});
