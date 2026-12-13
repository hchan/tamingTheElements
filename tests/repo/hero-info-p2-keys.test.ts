import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { P2_BINDINGS } from '../../src/game/input/local-two';
import { codeLabel } from '../../src/game/platform/input/bindings';

// src/ui may not import src/game/input, so the hero panel repeats Player 2's keys; this pins the copy.
// The source is read as text: importing hero-info.ts would pull DOM types into tests/repo, which has no DOM lib.
const src = readFileSync('src/ui/screens/hero-info.ts', 'utf8');

describe('Hero info Player 2 keys', () => {
  it('match the fixed P2 bindings', () => {
    const slots = [...src.matchAll(/\?\? ''\),\s*'([^']*)'\]/g)].map((m) => m[1]);
    const trap = /export const TRAP_KEY_P2\s*=\s*'([^']*)'/.exec(src);
    expect(slots).toHaveLength(2);
    expect(slots[0]).toBe(codeLabel(P2_BINDINGS.slot1[0] ?? ''));
    expect(slots[1]).toBe(codeLabel(P2_BINDINGS.slot2[0] ?? ''));
    expect(trap?.[1]).toBe(codeLabel(P2_BINDINGS.trap[0] ?? ''));
  });
});
