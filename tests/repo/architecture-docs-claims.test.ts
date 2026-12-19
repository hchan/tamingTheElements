import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TICK_MS } from '../../src/core/data/types';
import { ROLLBACK_WINDOW } from '../../src/core/net/limits';
import { MAX_HASHES_PER_PACKET, MAX_INPUTS_PER_PACKET } from '../../src/core/net/packet';
import { DEFAULT_TIMEOUT_TICKS } from '../../src/core/net/session-types';
import { AGENT_STREAM_NAMES, ARCADE_AI_STREAM_NAMES, STREAM_NAMES } from '../../src/core/rng/streams';

// Claims in docs/ARCHITECTURE.md, docs/DETERMINISM.md and docs/NETCODE.md checked against the code: cited repo paths,
// the tick rate, the ESLint ban lists, RNG stream names and the lockstep constants.
const read = (p: string): string => readFileSync(p, 'utf8');
const docs = { ARCHITECTURE: read('docs/ARCHITECTURE.md'), DETERMINISM: read('docs/DETERMINISM.md'), NETCODE: read('docs/NETCODE.md') };
const eslint = read('eslint.config.js');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

/** Members of the string array assigned to `const <name> = [ ... ]` in eslint.config.js. */
function eslintList(name: string): string[] {
  const m = new RegExp(`const ${name} = \\[([\\s\\S]*?)\\]`).exec(eslint);
  if (!m?.[1]) throw new Error(`no ${name} in eslint.config.js`);
  return [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1] as string);
}

describe('ARCHITECTURE / DETERMINISM / NETCODE claims', () => {
  for (const [name, text] of Object.entries(docs)) {
    it(`${name}.md: every cited repo path and linked doc exists`, () => {
      const paths = [...text.matchAll(/`((?:src|tools|tests|docs|public|\.claude)\/[A-Za-z0-9_./-]+)`/g)].map((m) => m[1] as string);
      expect(paths.length).toBeGreaterThan(0);
      for (const p of new Set(paths)) expect(existsSync(p), `${name}.md cites missing ${p}`).toBe(true);
      for (const m of text.matchAll(/\]\(([A-Za-z0-9_./-]+\.md)/g)) {
        expect(existsSync(`docs/${String(m[1])}`), `${name}.md links missing ${String(m[1])}`).toBe(true);
      }
    });
  }

  it('50 Hz tick is 20 ms (TICK_MS)', () => {
    expect(TICK_MS).toBe(20);
    expect(docs.DETERMINISM).toContain('at 50 Hz, so one tick is 20 ms (`TICK_MS` in `src/core/data/types.ts`)');
    expect(docs.ARCHITECTURE).toContain('deterministic 50 Hz simulation');
  });

  it('DETERMINISM allowed Math list matches eslint allowedMath', () => {
    const allowed = eslintList('allowedMath');
    expect(allowed.sort()).toEqual(['abs', 'ceil', 'clz32', 'floor', 'fround', 'imul', 'max', 'min', 'round', 'sign', 'sqrt', 'trunc']);
    const para = /Allowed in `src\/core`:[\s\S]*?engine returns the same bits\./.exec(docs.DETERMINISM)?.[0] ?? '';
    for (const f of allowed) expect(para, `Math.${f} missing from allowed paragraph`).toContain(f);
  });

  it('DETERMINISM banned table names every eslint-banned global, Math member and formatter', () => {
    const table = docs.DETERMINISM;
    for (const g of eslintList('bannedGlobals')) expect(table, `global ${g}`).toContain(g);
    for (const f of eslintList('bannedMembers')) expect(table, `member ${f}`).toContain(f);
    const mathBans = eslintList('bannedMath');
    expect(mathBans).toContain('random');
    for (const f of mathBans) expect(table, `Math.${f}`).toMatch(new RegExp(`\\b${f}\\b`));
  });

  it('DETERMINISM RNG stream names match streams.ts', () => {
    expect(STREAM_NAMES.join(', ')).toBe('combat, capture, spawn, meta, cosmetic');
    expect(AGENT_STREAM_NAMES.join(', ')).toBe('ai.p1, ai.p2');
    expect(ARCADE_AI_STREAM_NAMES.join(', ')).toBe('ai.arcade.p1, ai.arcade.p2');
    expect(docs.DETERMINISM).toContain('is `combat, capture, spawn, meta, cosmetic`');
    expect(docs.DETERMINISM).toContain('`ai.p1, ai.p2`');
    expect(docs.DETERMINISM).toContain('`ai.arcade.p1, ai.arcade.p2`');
  });

  it('NETCODE lockstep constants match the code', () => {
    expect(MAX_INPUTS_PER_PACKET).toBe(64);
    expect(MAX_HASHES_PER_PACKET).toBe(4);
    expect(DEFAULT_TIMEOUT_TICKS).toBe(250);
    expect(ROLLBACK_WINDOW).toBe(8);
    const session = read('src/core/net/session.ts');
    expect(session).toContain('opts.inputDelay ?? 2');
    expect(session).toContain('opts.maxInputDelay ?? 4');
    expect(session).toContain('opts.hashInterval ?? 50');
    expect(read('src/core/net/hash-log.ts')).toContain('HASH_HISTORY = 64');
    const n = docs.NETCODE;
    expect(n).toContain('(2, raised one step at a time to at most 4');
    expect(n).toContain('(up to 64)');
    expect(n).toContain('the last 4 state hashes');
    expect(n).toContain('`hashInterval` ticks (50)');
    expect(n).toContain('`timeoutTicks` (250 = 5 s)');
    expect(n).toContain('hash history keeps the last 64 ticks');
    expect(n).toContain('the Arena uses 8');
    expect(DEFAULT_TIMEOUT_TICKS * TICK_MS).toBe(5000);
  });

  it('NETCODE cites a real sim:net script', () => {
    expect(docs.NETCODE).toContain('pnpm sim:net');
    expect(pkg.scripts['sim:net']).toContain('tools/sim/run-net.ts');
    expect(existsSync('tools/sim/run-net.ts')).toBe(true);
  });
});
