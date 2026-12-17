import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROFILES } from '../../src/testing/net/online-measure';
import { repoRoot as ROOT } from './helpers/repo-root';

const keys = Object.keys(PROFILES).sort();
const doc = readFileSync(join(ROOT, 'docs/ONLINE-MEASURE.md'), 'utf8');
const cli = readFileSync(join(ROOT, 'tools/online-measure.ts'), 'utf8');

function profileToken(text: string): string[] {
  const m = /--profile ([a-z]+(?:\|[a-z]+)+)/.exec(text);
  if (!m?.[1]) throw new Error('no --profile a|b|c token found');
  return m[1].split('|').sort();
}

describe('online:measure profile names', () => {
  it('docs usage line matches PROFILES', () => {
    expect(profileToken(doc)).toEqual(keys);
  });
  it('CLI header comment matches PROFILES', () => {
    expect(profileToken(cli)).toEqual(keys);
  });
  it('the doc Presets sentence names every preset in backticks', () => {
    const sentence = /Presets:[^]*?\n\n/.exec(doc)?.[0] ?? '';
    expect(sentence).not.toBe('');
    for (const k of keys) expect(sentence).toContain(`\`${k}\``);
  });
  it('the doc usage flags equal the CLI header flags and no stale --rollback 6', () => {
    const flags = (text: string): string[] => [...new Set(text.match(/--[a-z][a-z-]*/g) ?? [])].sort();
    const usage = /pnpm online:measure[^`]*?(?=\n```)/.exec(doc)?.[0] ?? '';
    const header = cli
      .split('\n')
      .filter((l) => /^\/\/ +(pnpm online:measure|\[)/.test(l))
      .join('\n');
    expect(usage).not.toBe('');
    expect(flags(usage)).toEqual(flags(header));
    expect(doc).not.toContain('--rollback 6');
  });
});
