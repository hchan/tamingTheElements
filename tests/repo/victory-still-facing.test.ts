import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VICTORY_LOOKS_LEFT } from '../../src/game/fx/victory-facing';

describe('victory still facing', () => {
  it('mirrors exactly the stills the art-director recorded as looking left', () => {
    const all = JSON.parse(readFileSync('tools/assets/victory-gen/provenance/approval.json', 'utf8')) as Record<string, { facing: string }>;
    const left = Object.keys(all).filter((k) => all[k]?.facing === 'left').map((k) => k.replace(/_victory$/, '')).sort();
    expect([...VICTORY_LOOKS_LEFT].sort()).toEqual(left);
    expect(left).toEqual(['brazgor', 'nykra', 'umbrel', 'zephra']);
  });
});
