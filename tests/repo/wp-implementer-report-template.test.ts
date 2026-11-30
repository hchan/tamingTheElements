import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('.claude/agents/wp-implementer.md', 'utf8');

describe('wp-implementer report template', () => {
  it('requires the failing-test-without-the-change line', () => {
    expect(doc).toContain('failing test confirmed without the change: yes/no');
  });
  it('bans echo exit=$? after a pipe', () => {
    expect(doc).toContain('echo exit=$?');
    expect(doc).toMatch(/Never report an exit code taken from `echo exit=\$\?` after a pipe/);
  });
});
