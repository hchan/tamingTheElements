import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** Test files allowed to call the fake-timers installer without a restore. Shrink-only; keep empty. */
export const ALLOWLIST: readonly string[] = [];

const SELF = 'tests/repo/fake-timers-restored.test.ts';

/** Files whose text installs fake timers but never restores real ones. */
export function missingRestore(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([, text]) => /useFakeTimers\s*\(/.test(text) && !/useRealTimers\s*\(/.test(text))
    .map(([f]) => f)
    .sort();
}

function trackedTests(): string[] {
  const out = execFileSync('git', ['ls-files', '*.test.ts', '*.spec.ts', '*.test.tsx'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 30000,
  });
  return out.split('\n').filter((f) => f && f !== SELF);
}

describe('fake timers are restored', () => {
  it('every tracked test file that fakes timers also restores real ones', () => {
    const files: Record<string, string> = {};
    for (const f of trackedTests()) files[f] = readFileSync(join(ROOT, f), 'utf8');
    expect(Object.keys(files).length, 'git ls-files listed no test files').toBeGreaterThan(0);
    const bad = missingRestore(files).filter((f) => !ALLOWLIST.includes(f));
    expect(bad, 'add vi.useRealTimers() in afterEach or a finally').toEqual([]);
  });

  it('the allowlist has no stale entries', () => {
    const files: Record<string, string> = {};
    for (const f of trackedTests()) files[f] = readFileSync(join(ROOT, f), 'utf8');
    expect(Object.keys(files).length, 'git ls-files listed no test files').toBeGreaterThan(0);
    const bad = missingRestore(files);
    expect(ALLOWLIST.filter((f) => !bad.includes(f))).toEqual([]);
  });

  it('detects a file whose restore was removed', () => {
    const src = readFileSync(join(ROOT, 'tests/repo/pc-gate-never-cancel-running.test.ts'), 'utf8');
    expect(missingRestore({ a: src })).toEqual([]);
    expect(missingRestore({ a: src.replace(/useRealTimers\s*\(/g, 'noop(') })).toEqual(['a']);
  });
});
