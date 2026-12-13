import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const HOOK = resolve(import.meta.dirname, '../../.claude/hooks/reject-bare-sleep-loops.mjs');
const run = (command: string): { code: number | null; err: string } => {
  const r = spawnSync('node', [HOOK], { timeout: 60_000, input: JSON.stringify({ tool_input: { command } }), encoding: 'utf8' });
  return { code: r.status, err: r.stderr };
};

describe('reject-bare-sleep-loops.mjs', () => {
  it.each([
    ['one-line until', 'until [ -f x ]; do sleep 5; done'],
    ['one-line while', 'while ! test -f x; do sleep 2; done'],
    ['multi-line until', 'until [ -f x ]\ndo\n  sleep 5\ndone'],
    ['loop with a quoted condition', 'until [ -f "$x" ]; do sleep 5; done'],
    ['loop after a quoted echo', 'echo "go"; while ! test -f x; do echo w; sleep 2; done'],
    ['multi-line while','echo hi\nwhile ! test -f x\ndo\n  echo w\n  sleep 2\ndone'],
  ])('rejects %s and names the helper', (_n, c) => {
    const r = run(c);
    expect(r.code).toBe(2);
    expect(r.err).toContain('tools/ci/wait-until.sh');
  });

  it.each([
    'sh tools/ci/wait-until.sh --timeout 60 --interval 5 -- test -f x',
    'sleep 5',
    'echo done && sleep 1',
    'for i in 1 2 3; do echo $i; done',
    'while read l; do echo "$l"; done < f',
    'git ls-files | while read f; do wc -l "$f"; done; sleep 2',
    'git commit -m "Reject while loops; do not sleep in hooks"',
    'grep -nE "while .*; do .*sleep" docs/x.md',
    'echo "until done; do sleep"',
    "git commit -F - <<'EOF'\nwhile x; do sleep 1; done\nEOF",
  ])('allows %s', (c) => {
    expect(run(c).code).toBe(0);
  });

  it('fails open on garbage input', () => {
    const r = spawnSync('node', [HOOK], { timeout: 60_000, input: 'not json', encoding: 'utf8' });
    expect(r.status).toBe(0);
  });
});

describe('reject-bare-sleep-loops.mjs false positives and quote pairing', () => {
  it.each([
    'while read l; do echo "$l" | grep sleep; done',
    'until [ -f x ]; do grep -c sleep log; done',
  ])('allows a loop body that only mentions sleep: %s', (c) => {
    expect(run(c).code).toBe(0);
  });

  it.each([
    ['a single-quoted double quote before the loop', "echo 'a\"b'; until [ -f x ]; do sleep 5; done"],
    ['a single-quoted double quote and a quoted condition', "echo 'it\"s'; while ! test -f \"x\"; do sleep 2; done"],
    ['sleep after && in the body', 'until [ -f x ]; do echo w && sleep 5; done'],
  ])('still rejects %s', (_n, c) => {
    expect(run(c).code).toBe(2);
  });

  it('a double quote inside single quotes does not hide a later loop', () => {
    expect(run("echo 'a\"b' 'c\"d'; while true; do sleep 1; done").code).toBe(2);
  });
});
