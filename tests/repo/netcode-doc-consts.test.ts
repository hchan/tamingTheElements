import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string): string => readFileSync(`${ROOT}${p}`, 'utf8');
const limits = read('src/core/net/limits.ts');
const m = /export const ROLLBACK_WINDOW = (\d+);/.exec(limits);
if (!m) throw new Error('ROLLBACK_WINDOW not found in limits.ts');
const W = m[1];

describe('rollback window in the netcode docs matches ROLLBACK_WINDOW', () => {
  const cases: Array<[string, string, RegExp]> = [
    ['docs/NETCODE.md', 'production default', /production defaults to window (\d+)/],
    ['docs/NETCODE.md', 'checklist', /the Arena default, window (\d+);/],
    ['docs/ONLINE-PROTOCOL.md', 'head-of-line', /default window (\d+) \[fact\]/],
    ['docs/ONLINE-PROTOCOL.md', 'delay table', /rollback window (\d+) covers it/],
    ['docs/ONLINE-PROTOCOL.md', 'latency budget', /under rollback window (\d+)/],
  ];
  for (const [file, what, re] of cases) {
    it(`${file} ${what}`, () => {
      const hit = re.exec(read(file));
      expect(hit, 'sentence not found').not.toBeNull();
      expect(hit?.[1]).toBe(W);
    });
  }

  it('MULTIPLAYER-DESIGN.md names no stale rollback window outside measurement rows', () => {
    const stale = read('docs/MULTIPLAYER-DESIGN.md')
      .split('\n')
      .filter((l) => /window (\d+)/.test(l) && !/\| measurement \(/.test(l))
      .filter((l) => [...l.matchAll(/window (\d+)/g)].some((x) => x[1] !== W));
    expect(stale).toEqual([]);
  });

  it('NETCODE.md ticks the shipped lobby, quality and reconnect items', () => {
    const doc = read('docs/NETCODE.md');
    expect(doc).not.toMatch(/- \[ \] Lobby\b/);
    expect(doc).not.toMatch(/- \[ \] Lobby \/ rematch UI/);
  });
});
