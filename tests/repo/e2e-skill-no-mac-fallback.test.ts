import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

// Every e2e run is PC only (owner 2026-12-01): no text may promise a Mac fallback.
const FILES = ['.claude/skills/e2e-test/SKILL.md', '.claude/agents/wp-implementer.md'];

describe('e2e docs for agents: PC only, no Mac fallback', () => {
  for (const f of FILES) {
    it(`${f} does not promise a Mac fallback`, () => {
      const text = read(f);
      expect(text).not.toMatch(/fall\s*back to the Mac/i);
      expect(text).not.toMatch(/Mac\s*\(short-run fallback\)/i);
    });
  }

  it('the e2e-test skill says PC only and mentions exit 94', () => {
    const text = read('.claude/skills/e2e-test/SKILL.md');
    expect(text).toMatch(/PC only/);
    expect(text).toMatch(/\b94\b/);
  });
});
