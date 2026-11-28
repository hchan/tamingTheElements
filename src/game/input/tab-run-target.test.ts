import { Cmd } from '@core/index';
import { describe, expect, it } from 'vitest';
import { isTabRunTarget, SWAP_MASK } from './keyboard-agent';

describe('isTabRunTarget', () => {
  it('treats a null target as the page', () => {
    expect(isTabRunTarget(null)).toBe(true);
  });

  it('treats a node-less target (window) as the page', () => {
    expect(isTabRunTarget({} as EventTarget)).toBe(true);
  });

  it('treats the document (nodeType 9) as the page', () => {
    expect(isTabRunTarget({ nodeType: 9 } as unknown as EventTarget)).toBe(true);
  });

  it.each(['BODY', 'CANVAS'])('accepts a %s element', (tagName) => {
    expect(isTabRunTarget({ nodeType: 1, tagName } as unknown as EventTarget)).toBe(true);
  });

  it.each(['BUTTON', 'INPUT', 'A', 'DIALOG', 'DIV'])('rejects a %s element so focus can move', (tagName) => {
    expect(isTabRunTarget({ nodeType: 1, tagName } as unknown as EventTarget)).toBe(false);
  });
});

describe('SWAP_MASK', () => {
  it('is exactly the four swap bits', () => {
    expect(SWAP_MASK).toBe(Cmd.swap1 | Cmd.swap2 | Cmd.swap3 | Cmd.swap4);
  });

  it('excludes non-swap commands', () => {
    expect(SWAP_MASK & (Cmd.super | Cmd.weather | Cmd.charge)).toBe(0);
  });
});
