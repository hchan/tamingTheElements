import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(process.cwd(), '.claude', 'agents');
const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
const read = (f: string): string => readFileSync(join(dir, f), 'utf8');

describe('agent prompts do not drift from the repo', () => {
  it('a11y-ux-reviewer runs the dom vitest project for src/ui', () => {
    expect(read('a11y-ux-reviewer.md')).toContain('--project dom');
  });

  it('no agent prompt cites tools/*.pl or a bare war/ path', () => {
    for (const f of files) {
      const text = read(f);
      expect(text, f).not.toContain('tools/*.pl');
      expect(text, f).not.toMatch(/(^|[^./\w])war\//);
    }
  });

  it('code-reviewer still guards credentials', () => {
    expect(read('code-reviewer.md')).toMatch(/credentials/i);
  });
});
