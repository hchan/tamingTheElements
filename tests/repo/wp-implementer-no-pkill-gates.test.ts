import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('.claude/agents/wp-implementer.md', 'utf8');

describe('wp-implementer gate step', () => {
  it('bans killing gates, wait helpers and cpu-slot processes', () => {
    expect(doc).toMatch(/Never `pkill`\/`kill` a gate, its wait helper or a cpu-slot process/);
  });
  it('requires one gate per branch and reporting a stuck gate', () => {
    expect(doc).toContain('one gate per branch; if a gate seems stuck, report it');
  });
});
