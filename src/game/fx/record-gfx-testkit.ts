import type Phaser from 'phaser';

export type GfxCall<A = unknown> = { fn: string; args: A[] };

/** A chainable stand-in for Phaser Graphics: every method call is recorded as `{ fn, args }` and returns the same object. */
export function recordGfx<A = unknown>(): { gfx: Phaser.GameObjects.Graphics; calls: GfxCall<A>[] } {
  const calls: GfxCall<A>[] = [];
  const proxy: unknown = new Proxy({}, {
    get: (_t, fn: string) => (...args: A[]) => {
      calls.push({ fn, args });
      return proxy;
    },
  });
  return { gfx: proxy as Phaser.GameObjects.Graphics, calls };
}
