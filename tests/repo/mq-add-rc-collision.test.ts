import { describe, expect, it } from 'vitest';
import { EXIT_DUPLICATE, EXIT_HEAD_NOT_MAIN, EXIT_IDENTICAL, EXIT_LINT, EXIT_NOTE_ONLY, EXIT_NO_COMMITS, EXIT_SCRATCH, EXIT_SLUG_MISMATCH, EXIT_USAGE } from '../../tools/ci/mq-add';
import { EXIT_IDEAS_CHECK } from '../../tools/ci/mq-ideas-check-pure';
import { EXIT_WAIT_TIMEOUT } from '../../tools/ci/mq-wait-pure';
import { readFileSync } from 'node:fs';
import { GATE_CODES, MQ_ADD_CHECKS_REFUSED, MQ_ADD_CODES, MQ_ADD_GUARD_CODES, RC_TABLE } from '../../tools/ci/mq-rc';
import { CHECKS_REFUSED } from '../../tools/ci/mq-add-guard';

describe('mq-add refusal codes vs the runner rc table', () => {
  it('no mq-add code appears in RC_TABLE', () => {
    const runner = new Set(RC_TABLE.map((e) => e.code));
    for (const c of MQ_ADD_CODES) expect(runner.has(c.code), `${c.name}=${String(c.code)} collides with the runner table`).toBe(false);
  });
  it('mq-add codes are 64 and up, unique, and clear of the wait codes', () => {
    const codes = MQ_ADD_CODES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) {
      expect(c).toBeGreaterThanOrEqual(64);
      expect(c).not.toBe(EXIT_WAIT_TIMEOUT);
    }
  });
  it('mq-add exports its codes from the one source', () => {
    const used = [EXIT_USAGE, EXIT_HEAD_NOT_MAIN, EXIT_IDENTICAL, EXIT_IDEAS_CHECK, EXIT_SCRATCH, EXIT_NO_COMMITS, EXIT_LINT, EXIT_NOTE_ONLY, EXIT_DUPLICATE, EXIT_SLUG_MISMATCH];
    expect([...used].sort((a, b) => a - b)).toEqual(MQ_ADD_CODES.map((c) => c.code).sort((a, b) => a - b));
  });
  it('GATE_CODES (75-77) clash with neither the runner table nor the mq-add codes', () => {
    const others = new Set([...RC_TABLE.map((e) => e.code), ...MQ_ADD_CODES.map((e) => e.code)]);
    for (const c of GATE_CODES) expect(others.has(c.code), `${c.name}=${String(c.code)}`).toBe(false);
  });
});

describe('mq-add-guard codes (78 checks, 79 stray) are registered and collision-free', () => {
  it('are exactly 78, 79, 80, 81, 82, 83 and 85 (84 is check:pc stale srcTests), clear of every other table and of cpu-slot 75-77', () => {
    expect(MQ_ADD_GUARD_CODES.map((c) => c.code)).toEqual([78, 79, 80, 81, 82, 83, 85, 87]);
    const others = new Set([...RC_TABLE, ...MQ_ADD_CODES, ...GATE_CODES].map((e) => e.code));
    for (const c of MQ_ADD_GUARD_CODES) expect(others.has(c.code), `${c.name}=${String(c.code)}`).toBe(false);
  });
  it('the guard script exports and exits with the registered codes', () => {
    expect(CHECKS_REFUSED).toBe(MQ_ADD_CHECKS_REFUSED);
    expect(readFileSync('tools/ci/mq-add-guard.ts', 'utf8')).toContain('process.exit(MQ_ADD_STRAY_COMMITS)');
  });
});
