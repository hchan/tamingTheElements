import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

vi.mock('./super-view', () => { throw new Error('chunk failed'); });
vi.mock('./cutin-view', () => { throw new Error('chunk failed'); });
vi.mock('./cutin-gate', () => ({ shouldCutin: () => true }));

import { superCutFx } from './super-cut';

const proc = (globalThis as unknown as { process: { on: (e: string, f: (x: unknown) => void) => void; off: (e: string, f: (x: unknown) => void) => void } }).process;

describe('superCutFx lazy chunk failure', () => {
  const unhandled: unknown[] = [];
  const onUnhandled = (e: unknown): void => { unhandled.push(e); };
  let events = 0;
  const onCut = (): void => { events += 1; };
  beforeEach(() => {
    events = 0; unhandled.length = 0;
    proc.on('unhandledRejection', onUnhandled);
    window.addEventListener('tte:super-cut', onCut);
  });
  afterEach(() => { proc.off('unhandledRejection', onUnhandled); window.removeEventListener('tte:super-cut', onCut); });

  it('swallows rejected super-view and cutin-view imports and still sends the event', async () => {
    expect(() => { superCutFx({} as Phaser.Scene, {}, 'zephra', 100, 10, 60, false, () => 10, () => false, 3); }).not.toThrow();
    await new Promise((r) => setTimeout(r, 20));
    expect(events).toBe(1);
    expect(unhandled).toEqual([]);
  });
});
