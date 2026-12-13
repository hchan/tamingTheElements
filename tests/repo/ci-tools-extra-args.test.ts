import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const home = join(root, '.scratch', 'ci-tools-extra-args-home');

function run(script: string, args: string[]): { code: number | null; err: string } {
  mkdirSync(home, { recursive: true });
  const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', `tools/ci/${script}`, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120_000,
    env: { ...process.env, HOME: home, TTE_GATE_FALLBACK_LOG: join(home, 'fb.jsonl') },
  });
  return { code: r.status, err: r.stderr };
}

describe('ci tools reject extra arguments', () => {
  const cases: [string, string[]][] = [
    ['idea-claim.ts', ['--bogus']],
    ['idea-claim.ts', ['some-slug', 'extra']],
    ['fallback-log.ts', ['--bogus']],
    ['owed-reruns.ts', ['list', '--bogus']],
    ['owed-reruns.ts', ['--bogus']],
    ['e2e-red-inbox.ts', ['--bogus']],
    ['detect-tick.ts', ['--bogus']],
  ];
  for (const [script, args] of cases) {
    it(`${script} ${args.join(' ')} exits 2 with usage`, () => {
      const r = run(script, args);
      expect(r.code).toBe(2);
      expect(r.err.toLowerCase()).toContain('usage');
    });
  }
});
