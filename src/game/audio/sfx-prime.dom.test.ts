// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

/** `primeSfx()` builds the module-level shared sfx; a fresh module per test keeps that state isolated. */
async function freshPrime(): Promise<() => void> {
  vi.resetModules();
  vi.doMock('./element-sfx', () => ({
    createSynth: () => ({ active: () => 0, play: () => true }),
  }));
  vi.doMock('./sample-sfx', () => ({
    createSampler: () => ({ play: () => false }),
    fetchAsset: () => Promise.reject(new Error('no network')),
  }));
  return (await import('./sfx')).primeSfx;
}

const GESTURES = ['pointerdown', 'keydown', 'touchstart'];

describe('primeSfx', () => {
  let created = 0;
  let resumed = 0;
  let add: MockInstance<typeof window.addEventListener>;

  beforeEach(() => {
    add = vi.spyOn(window, 'addEventListener');
    created = 0;
    resumed = 0;
    class FakeAudioContext {
      constructor() {
        created += 1;
      }
      resume(): Promise<void> {
        resumed += 1;
        return Promise.resolve();
      }
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });

  afterEach(() => {
    // Each fresh module leaves its capture listeners on the shared window; drop them so tests do not unlock each other.
    for (const [t, l, o] of add.mock.calls)
      if (GESTURES.includes(t)) window.removeEventListener(t, l, o);
    vi.unstubAllGlobals();
    vi.doUnmock('./element-sfx');
    vi.doUnmock('./sample-sfx');
    vi.restoreAllMocks();
  });

  it('creates the shared sfx once: a second prime arms no further gesture listeners', async () => {
    const primeSfx = await freshPrime();
    primeSfx();
    const armed = (): string[] =>
      add.mock.calls.map((c) => c[0]).filter((t) => GESTURES.includes(t));
    expect(armed().sort()).toEqual([...GESTURES].sort());
    primeSfx();
    expect(armed()).toHaveLength(GESTURES.length);
  });

  it('creates no AudioContext until a gesture, then one on the first keydown (and not again on a later one)', async () => {
    const primeSfx = await freshPrime();
    primeSfx();
    expect(created).toBe(0);
    window.dispatchEvent(new Event('keydown'));
    expect(created).toBe(1);
    expect(resumed).toBe(1);
    window.dispatchEvent(new Event('pointerdown'));
    window.dispatchEvent(new Event('keydown'));
    expect(created).toBe(1);
  });

  it('primes and plays when the browser blocks storage (the localStorage getter throws)', async () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage') as PropertyDescriptor;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    try {
      const primeSfx = await freshPrime();
      const { playSfx } = await import('./sfx');
      expect(primeSfx).not.toThrow();
      window.dispatchEvent(new Event('keydown'));
      expect(() => { playSfx('cast', 'fire'); }).not.toThrow();
      expect(created).toBe(1);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', real);
    }
  });

  it('unlocks on a first pointerdown (click) as well', async () => {
    const primeSfx = await freshPrime();
    primeSfx();
    window.dispatchEvent(new Event('pointerdown'));
    expect(created).toBe(1);
  });
});
