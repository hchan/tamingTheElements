import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { portFree } from '../../tools/ci/browser-slot-port';

type Fake = EventEmitter & { listen: (p: number, h: string, cb: () => void) => void; close: (cb: () => void) => void };

/** Fake server: per host, either listens fine or emits an error code. */
function factory(codes: Record<string, string | undefined>) {
  return () => {
    const s = new EventEmitter() as Fake;
    s.listen = (_p, h, cb) => {
      const code = codes[h];
      if (code) queueMicrotask(() => s.emit('error', Object.assign(new Error(code), { code })));
      else queueMicrotask(cb);
    };
    s.close = (cb) => {
      cb();
    };
    return s;
  };
}

describe('portFree error handling', () => {
  it('a successful listen on both hosts is free', async () => {
    expect(await portFree(1, factory({}))).toBe(true);
  });
  it('EADDRINUSE is busy', async () => {
    expect(await portFree(1, factory({ '127.0.0.1': 'EADDRINUSE' }))).toBe(false);
  });
  it('an unavailable ::1 still counts as free', async () => {
    expect(await portFree(1, factory({ '::1': 'EADDRNOTAVAIL' }))).toBe(true);
    expect(await portFree(1, factory({ '::1': 'EAFNOSUPPORT' }))).toBe(true);
  });
  it('EACCES is an error, not free', async () => {
    await expect(portFree(1, factory({ '127.0.0.1': 'EACCES' }))).rejects.toThrow(/EACCES/);
  });
});
