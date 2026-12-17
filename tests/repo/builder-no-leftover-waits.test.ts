import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const FILE = fileURLToPath(new URL('../../.claude/agents/wp-implementer.md', import.meta.url));
const text = readFileSync(FILE, 'utf8');

describe('wp-implementer leaves no background waits', () => {
  it('has a "Before your final report" section', () => {
    expect(text).toMatch(/^## Before your final report$/m);
  });

  it('says to run needed waits in the foreground and stop the rest', () => {
    expect(text).toMatch(/FOREGROUND/);
    expect(text).toMatch(/stop each one you started/);
  });

  it('says to report the result of a pending run, or that it was killed', () => {
    expect(text).toContain('Never end a turn while a background run you started is pending');
    expect(text).toContain('report its result, or say it was killed');
  });

  it('requires "background tasks left: none" in the report', () => {
    expect(text).toContain('background tasks left: none');
  });
});
