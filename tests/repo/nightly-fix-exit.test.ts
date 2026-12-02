import { EventEmitter } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ensureFixStatus, installExitGuard } from '../../tools/ci/nightly-fix-exit';
import { fix } from '../../tools/ci/nightly-fix';
import { BLOCKING_ENV } from '../../tools/ci/nightly-fix-logic';
import { notRunStatus } from '../../tools/ci/nightly-status';
import { deps, dir, SHA, status, useHarness, writeRed } from './nightly-fix-harness';

const KEY = BLOCKING_ENV[0] ?? 'ANTHROPIC_API_KEY';

describe('every exit of the nightly fix loop leaves a status', () => {
  useHarness();
  it('a refused run (blocking env var) writes pushed:false with the reason and the sha', () => {
    writeRed();
    expect(fix(deps({ env: { [KEY]: 'x' } }), false, {})).toBe(2);
    const s = status();
    expect(s.pushed).toBe(false);
    expect(s.state).toBe('needs-human');
    expect(s.blockers[0]).toContain(KEY);
  });
  it('a dry run writes nothing', () => {
    writeRed();
    fix(deps({ env: { [KEY]: 'x' } }), true, {});
    expect(() => status()).toThrow();
  });
  it('ensureFixStatus writes once and keeps a status that is already there', () => {
    const d = deps();
    const t = new Date(2026, 10, 20, 6, 0, 0).toISOString();
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(notRunStatus(SHA, t, t, null, 'x')));
    expect(ensureFixStatus(d, '2000-01-01T00:00:00.000Z', 'boom')).toBe('written');
    expect(status().blockers).toEqual(['boom']);
    expect(status().state).toBe('needs-human');
    expect(ensureFixStatus(d, '2000-01-01T00:00:00.000Z', 'again')).toBe('present');
    expect(status().blockers).toEqual(['boom']);
  });
  it('a failed write prints a stderr line and returns failed, not present', () => {
    mkdirSync(dir, { recursive: true });
    const blocker = join(dir, 'not-a-dir');
    writeFileSync(blocker, 'x');
    const errs: string[] = [];
    const d = { ...deps(), statusDir: join(blocker, 'gate'), err: (s: string) => void errs.push(s) };
    expect(ensureFixStatus(d, '2000-01-01T00:00:00.000Z', 'boom')).toBe('failed');
    expect(errs.join('')).toContain(join(blocker, 'gate'));
    expect(errs.join('')).toMatch(/ENOTDIR|EEXIST/);
  });
  it('SIGTERM writes the fallback status', () => {
    writeRed();
    const proc = Object.assign(new EventEmitter(), {
      exit: (c?: number): never => {
        throw new Error(`exit ${String(c)}`);
      },
    });
    installExitGuard(deps(), proc as never);
    expect(() => proc.emit('SIGTERM')).toThrow('exit 143');
    expect(status().blockers).toEqual(['fix loop killed by SIGTERM before it finished']);
    expect(status().pushed).toBe(false);
  });
  it('a non-zero process exit without a status writes one; exit 0 writes none', () => {
    writeRed();
    const proc = Object.assign(new EventEmitter(), {
      exit: (): never => {
        throw new Error('x');
      },
    });
    installExitGuard(deps(), proc as never);
    proc.emit('exit', 0);
    expect(() => status()).toThrow();
    proc.emit('exit', 1);
    expect(status().blockers[0]).toContain('code 1');
  });
});
