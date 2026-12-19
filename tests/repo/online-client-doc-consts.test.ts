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

const read = (rel: string): string => readFileSync(`${ROOT}${rel}`, 'utf8');
const parts = read('src/game/net/ws/online-client-parts.ts');
const tuning = read('src/game/net/online-tuning.ts');
const linkQuality = read('src/game/net/link-quality.ts');

function numIn(source: string, name: string): number {
  const m = new RegExp(`export const ${name} = ([0-9_]+);`).exec(source);
  if (!m) throw new Error(`${name} not found`);
  return Number((m[1] ?? '').replace(/_/g, ''));
}

describe('docs/ONLINE-CLIENT.md timing constants and match caps', () => {
  it('states the client caps on the announced match timing', () => {
    const delay = numIn(tuning, 'ONLINE_MAX_START_INPUT_DELAY');
    const batch = numIn(tuning, 'ONLINE_MAX_BATCH_EVERY');
    expect(doc).toContain(`input delay at ${String(delay)} (\`ONLINE_MAX_START_INPUT_DELAY\`)`);
    expect(doc).toContain(`batch every at ${String(batch)} (\`ONLINE_MAX_BATCH_EVERY\`)`);
    expect(doc).not.toMatch(/arena starts with the announced timing\./);
  });

  it('has no broken header sentence', () => {
    expect(doc).not.toContain('keep\nthe retired WebRTC screen is gone');
  });

  it('PING_MS matches "ping timer (every N s)"', () => {
    expect(doc).toContain(`ping timer (every ${String(numIn(parts, 'PING_MS') / 1000)} s)`);
  });

  it('BACKOFF_MS and BACKOFF_MAX_MS match the reconnect sentence', () => {
    const m = /export const BACKOFF_MS = \[([0-9_, ]+)\] as const;/.exec(parts);
    const steps = (m?.[1] ?? '').split(',').map((x) => Number(x.trim()) / 1000);
    expect(steps.length).toBeGreaterThan(0);
    const last = steps[steps.length - 1];
    expect(doc).toContain(`Attempts at ${steps.join(', ')} s then ${String(last)} s again`);
    expect(doc).toContain(`capped at ${String(numIn(parts, 'BACKOFF_MAX_MS') / 1000)} s`);
  });

  it('MATCH_GRACE_MS and IDLE_GRACE_MS match the reconnect window', () => {
    expect(doc).toContain(`The window is ${String(numIn(parts, 'MATCH_GRACE_MS') / 1000)} s in a match`);
    expect(doc).toContain(`and ${String(numIn(parts, 'IDLE_GRACE_MS') / 1000)} s otherwise`);
  });

  it('RTT_WINDOW matches the median window', () => {
    expect(doc).toContain(`Median of the transport's last ${String(numIn(linkQuality, 'RTT_WINDOW'))} ping round trips`);
  });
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
