import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const doc = readFileSync(`${ROOT}docs/ONLINE-CLIENT.md`, 'utf8');
const src = readFileSync(`${ROOT}src/game/net/ws/transport.ts`, 'utf8');

function constValue(name: string): number {
  const m = new RegExp(`export const ${name} = ([0-9_]+);`).exec(src);
  if (!m) throw new Error(`${name} not found in transport.ts`);
  return Number((m[1] ?? '').replace(/_/g, ''));
}

/** Doc format: plain digits up to 4 digits, a space as thousands separator from 5 ("30 000"). */
function docNumber(n: number): string {
  if (n < 10_000) return String(n);
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

describe('docs/ONLINE-CLIENT.md result retry constants', () => {
  const cases: Array<[string, RegExp]> = [
    ['RETRY_MS', /(\S+) ms RESULT retry \(`RETRY_MS`\)/],
    ['RESULT_REPOLL_MS', /`RESULT_REPOLL_MS` \(([^)]*?) ms\)/],
    ['RESULT_REPOLL_CAP_MS', /`RESULT_REPOLL_CAP_MS` \(([^)]*?) ms\)/],
    ['PLAY_AGAIN_ACK_WAIT_MS', /`PLAY_AGAIN_ACK_WAIT_MS` \(([^)]*?) ms\)/],
  ];
  for (const [name, re] of cases) {
    it(`${name} matches the doc`, () => {
      const m = re.exec(doc);
      expect(m, `${name} sentence not found in the doc`).not.toBeNull();
      expect(m?.[1]).toBe(docNumber(constValue(name)));
    });
  }
});

describe('docs/ONLINE-CLIENT.md spec points', () => {
  it('has no stale open points and its pointers resolve', () => {
    expect(doc).not.toContain('Open points for the spec');
    expect(doc).toContain('docs/ONLINE-PROTOCOL.md');
    expect(doc).toContain('`decodeLobby` lives in `src/game/net/ws/lobby-codec.ts`');
    const codec = readFileSync(`${ROOT}src/game/net/ws/lobby-codec.ts`, 'utf8');
    expect(codec).toContain('export function decodeLobby');
    const proto = readFileSync(`${ROOT}docs/ONLINE-PROTOCOL.md`, 'utf8');
    expect(proto).toMatch(/^## 7\. Reconnect/m);
  });
});
