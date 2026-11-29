import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { claudeArgs, claudeFailureFile, claudeFailureWhy } from '../../tools/ci/nightly-fix-logic';
import { dir, go, status, useHarness } from './nightly-fix-harness';

useHarness();
const ARGS = claudeArgs('SECRET PROMPT TEXT');

describe('a failed claude call explains itself', () => {
  it('a reason is the last two output lines, skipping CLI deny-rule warnings', () => {
    const r = { code: 1, stdout: 'Error: Exceeded USD budget (1)', stderr: 'Permission deny rule (x): Write(a) is not matched\n' };
    expect(claudeFailureWhy(r, ARGS, '/bin/claude')).toBe('Error: Exceeded USD budget (1)');
  });
  it('empty output gives exit facts: empty streams, args without the prompt, the claude path', () => {
    const w = claudeFailureWhy({ code: 1, stdout: '', stderr: 'Permission deny rule (x): y\n' }, ARGS, '/Users/someone/.local/bin/claude');
    expect(w).toContain('no output');
    expect(w).toContain('stdout empty, stderr only CLI warnings');
    expect(w).toContain('--max-turns 40');
    expect(w).toContain('~/.local/bin/claude');
    expect(w).not.toContain('SECRET PROMPT');
    expect(claudeFailureWhy({ code: 1, stdout: '', stderr: '' }, ARGS, '')).toContain('not found on PATH');
  });
  it('the failure file has the facts and both streams, redacted, without the prompt', () => {
    const t = claudeFailureFile({ code: 1, signal: undefined, stdout: 'out sk-ant-abcd1234', stderr: 'err at /Users/a/b/c' }, ARGS, '/x/claude', 2);
    expect(t).toContain('attempt: 2');
    expect(t).toContain('exit: 1');
    expect(t).toContain('--- stderr ---\nerr at ~/b/c');
    expect(t).toContain('<api-key>');
    expect(t).not.toContain('SECRET PROMPT');
  });
  it('a failed round with silent output writes nightly-fix-claude-fail-N.txt and an explaining blocker', () => {
    go({ claude: { code: 1, stdout: '', stderr: '' } });
    const b = status().blockers.join(' ');
    expect(b).toContain('claude failed (exit 1: no output');
    const files = readdirSync(join(dir, 'gate')).filter((f) => f.startsWith('nightly-fix-claude-fail-'));
    expect(files.length).toBe(1);
    const text = readFileSync(join(dir, 'gate', files[0] ?? ''), 'utf8');
    expect(text).toContain('attempt: 1');
    expect(text).toContain('attempt: 2');
  });
});
