import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { skipVerdict } from '../../tools/ci/gate-fast';

describe('builder flow with check:builder --pc-only skips gate:builder-lite', () => {
  it('the gate:fast skip line tells a builder to skip lite when it runs the PC check', () => {
    const line = skipVerdict().line;
    expect(line).toContain('check:builder --pc-only');
    expect(line).toMatch(/skip lite/);
  });

  it('no check:builder module starts gate:builder-lite or its cpu-slot', () => {
    const files = readdirSync('tools/ci').filter((f) => /^check-builder.*\.ts$/.test(f));
    expect(files).toContain('check-builder.ts');
    for (const f of files) expect(readFileSync(`tools/ci/${f}`, 'utf8'), f).not.toMatch(/builder-lite/);
  });
});
