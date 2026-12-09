import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PadButton } from '../../src/game/input/gamepad';
import { P2_BINDINGS } from '../../src/game/input/local-two';
import { repoRoot } from './helpers/repo-root';

// ui-layering forbids src/ui importing src/game/input, so pick-input keeps copies of the pad buttons and the Player 2
// keys; this pins them to the originals. The test reads the source text because pick-input uses DOM globals and the
// node tsconfig has no DOM lib (importing it would fail typecheck).
const SRC = readFileSync(join(repoRoot, 'src/ui/screens/pick-input.ts'), 'utf8');

function padConst(name: string): number {
  const m = new RegExp(`^const ${name} = (\\d+);$`, 'm').exec(SRC);
  if (!m) throw new Error(`pick-input.ts has no const ${name}`);
  return Number(m[1]);
}

function p2KeysFor(act: string): string[] {
  const line = SRC.split('\n').find((l) => l.includes("KeyI: 'up'"));
  if (!line) throw new Error('pick-input.ts has no Player 2 KEYS row');
  return [...line.matchAll(/(\w+): '(\w+)'/g)].filter((m) => m[2] === act).map((m) => m[1] ?? '');
}

describe('pick-input copies match the game input originals', () => {
  it.each([
    ['BTN_A', PadButton.a],
    ['BTN_B', PadButton.b],
    ['BTN_Y', PadButton.y],
    ['BTN_START', PadButton.start],
    ['DPAD_UP', PadButton.dpadUp],
    ['DPAD_DOWN', PadButton.dpadDown],
    ['DPAD_LEFT', PadButton.dpadLeft],
    ['DPAD_RIGHT', PadButton.dpadRight],
  ])('%s', (name, original) => {
    expect(padConst(name)).toBe(original);
  });

  it.each([
    ['up', P2_BINDINGS.up[0]],
    ['down', P2_BINDINGS.down[0]],
    ['left', P2_BINDINGS.left[0]],
    ['right', P2_BINDINGS.right[0]],
    ['pick', P2_BINDINGS.slot1[0]],
    ['cancel', P2_BINDINGS.slot2[0]],
  ])('Player 2 %s key', (act, code) => {
    expect(p2KeysFor(act)).toEqual([code]);
  });
});
