import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DEFAULT_PAD, PadButton } from '../../src/game/input/gamepad';
import { P2_BINDINGS } from '../../src/game/input/local-two';
import { codeLabel, DEFAULT_BINDINGS, RESERVED_CODES } from '../../src/game/platform/input/bindings';
import { repoRoot } from './helpers/repo-root';

const doc = readFileSync(resolve(repoRoot, 'docs/ACCESSIBILITY.md'), 'utf8').replace(/\s+/g, ' ');
const keyMap = readFileSync(resolve(repoRoot, 'src/game/input/key-map.ts'), 'utf8');

describe('docs/ACCESSIBILITY.md key claims match the bindings source', () => {
  it('Run: P1 default is the backtick the doc names, P2 is Slash, Tab stays reserved', () => {
    expect(DEFAULT_BINDINGS.run).toEqual(['Backquote']);
    expect(codeLabel('Backquote')).toBe('`');
    expect(P2_BINDINGS.run).toEqual(['Slash']);
    expect(codeLabel('Slash')).toBe('/');
    expect(RESERVED_CODES.has('Tab')).toBe(true);
    expect(doc).toContain("Player 1's bare Tab is Run (the Run key is also rebindable, default `` ` ``; Player 2 uses `/`)");
  });

  it('Pause: Shift+P in the key map and gamepad Start (button 9)', () => {
    expect(keyMap).toMatch(/input\.shiftKey && input\.code === 'KeyP'.*effect: 'pause'/);
    expect(DEFAULT_PAD.pauseButton).toBe(PadButton.start);
    expect(PadButton.start).toBe(9);
    expect(doc).toContain('Pause (Shift+P, gamepad Start, or the Resume button)');
    expect(doc).toContain('Start pauses');
  });

  it('named default keys: X super, Q guard, V or Minus elemental, P2 Semicolon', () => {
    expect(DEFAULT_BINDINGS.super[0]).toBe('KeyX');
    expect(DEFAULT_BINDINGS.guard[0]).toBe('KeyQ');
    expect(DEFAULT_BINDINGS.elemental).toEqual(['KeyV', 'Minus']);
    expect(P2_BINDINGS.elemental).toEqual(['Semicolon']);
    expect(DEFAULT_BINDINGS.trap).toEqual(['KeyZ', 'Digit3']);
    expect(P2_BINDINGS.trap).toEqual(['KeyM']);
    expect(doc).toContain('trap (WP 39b): Z or 3, pad Y, P2 M');
    expect(DEFAULT_BINDINGS.slot3).toEqual(['Digit9']);
    expect(doc).toContain('**Tag 1** action (key 9, rebindable)');
    expect(doc).toContain('plain X by default');
    expect(doc).toContain('plain Q');
    expect(doc).toContain('V or Minus');
    expect(doc).toContain('P2 Semicolon');
  });
});
