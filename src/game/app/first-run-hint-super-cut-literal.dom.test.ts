import { describe, expect, it, vi } from 'vitest';

vi.mock('../fx/super-view', () => ({ superCut: vi.fn() }));
vi.mock('../fx/cutin-view', () => ({ showCutin: vi.fn() }));
vi.mock('../fx/cutin-gate', () => ({ shouldCutin: () => false }));

import type Phaser from 'phaser';
import { superCutFx } from '../fx/super-cut';
import { SUPER_CUT_EVENT } from './first-run-hint';

// The game dispatches a literal (fx/super-cut.ts keeps it out of the app chunk); the card listens on the constant. Pin both ends.
describe('super-cut event literal', () => {
  it('the constant is the literal tte:super-cut', () => {
    expect(SUPER_CUT_EVENT).toBe('tte:super-cut');
  });

  it('superCutFx dispatches an event named by SUPER_CUT_EVENT', () => {
    const seen: string[] = [];
    const on = (e: Event): void => { seen.push(e.type); };
    window.addEventListener(SUPER_CUT_EVENT, on);
    superCutFx({} as Phaser.Scene, undefined, 'zephra', 100, 10, 60, false, () => 10, () => false, 3);
    window.removeEventListener(SUPER_CUT_EVENT, on);
    expect(seen).toEqual(['tte:super-cut']);
  });
});
