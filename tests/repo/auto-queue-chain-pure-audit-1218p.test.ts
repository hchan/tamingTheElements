import { describe, expect, it } from 'vitest';
import { BRANCH_RE, EXIT_QUEUE_LOCKED, namesIn, oneLine, planChain, renderChain, shellQuote } from '../../tools/ci/auto-queue-chain-pure';

describe('auto-queue-chain-pure audit', () => {
  it('planChain: reason precedence, ahead boundary and sorted order', () => {
    const p = planChain(
      [
        { branch: 'wt-z', ahead: 1, subject: 'z' },
        { branch: 'bad name', ahead: 0, subject: 'x' },
        { branch: 'wt-m', ahead: 0, subject: 'm' },
        { branch: 'wt-l', ahead: 2, subject: 'l' },
        { branch: 'wt-a', ahead: 1, subject: '  first\nsecond ' },
      ],
      new Set(['wt-l', 'wt-m']),
    );
    expect(p.queue).toEqual([{ branch: 'wt-a', subject: 'first' }, { branch: 'wt-z', subject: 'z' }]);
    expect(p.skipped).toEqual([
      { branch: 'bad name', reason: 'bad-name' },
      { branch: 'wt-l', reason: 'listed' },
      { branch: 'wt-m', reason: 'merged' },
    ]);
  });

  it('BRANCH_RE is anchored and requires the wt- prefix', () => {
    expect(BRANCH_RE.test('wt-a.b_c-1')).toBe(true);
    expect(BRANCH_RE.test('xwt-a')).toBe(false);
    expect(BRANCH_RE.test('wt-a b')).toBe(false);
    expect(BRANCH_RE.test('wt-')).toBe(false);
  });

  it('namesIn finds names, trims trailing punctuation, dedupes', () => {
    expect([...namesIn("m 'wt-a1' 'x' || exit\nm 'wt-b.c-' wt-a1 awt-no")].sort()).toEqual(['wt-a1', 'wt-b.c']);
    expect(namesIn('nothing').size).toBe(0);
  });

  it('shellQuote and oneLine', () => {
    expect(shellQuote("a'b")).toBe(`'a'\\''b'`);
    expect(shellQuote('x')).toBe("'x'");
    expect(oneLine('  a \nb')).toBe('a');
    expect(oneLine('')).toBe('');
  });

  it('renderChain emits exit code 6 retry, custom cmd, per-entry lines and trailing newline', () => {
    expect(EXIT_QUEUE_LOCKED).toBe(6);
    const t = renderChain([{ branch: 'wt-a', subject: "it's" }], 'MQ');
    const lines = t.split('\n');
    expect(lines[0]).toBe('#!/bin/sh');
    expect(lines[3]).toContain('[ "$rc" = 6 ] || return "$rc"; sleep 20;');
    expect(lines[3]).toContain('; MQ "$b" "$s";');
    expect(lines[4]).toBe(`m 'wt-a' 'it'\\''s' || exit $?`);
    expect(t.endsWith('exit $?\n')).toBe(true);
    expect(renderChain([]).split('\n')).toHaveLength(5);
    expect(renderChain([])).toContain('corepack pnpm merge:queue "$b"');
  });
});
