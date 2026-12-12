import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// rearch-lease-system slice 2b-3: gate.ts and its gate-*.ts helpers take locks only through gate-locks.ts (lease-backed).
const CI = join(__dirname, '..', '..', 'tools', 'ci');
const OWN = new Set(['gate-locks.ts']);
const files = readdirSync(CI).filter((f) => /^gate(-[a-z-]+)?\.ts$/.test(f) && !OWN.has(f));

describe('gate.ts and helpers have no ad-hoc lock', () => {
  it('scans gate.ts and the gate-*.ts helpers', () => {
    expect(files).toContain('gate.ts');
    expect(files.length).toBeGreaterThan(10);
  });
  it.each(files)('%s has no O_EXCL, wx-flag or lock/pid-file creation', (f) => {
    const src = readFileSync(join(CI, f), 'utf8');
    expect(src).not.toMatch(/O_EXCL|flag:\s*'wx'|['"]wx['"]/);
    expect(src).not.toMatch(/mkdirSync\([^)]*(lock|\.pid)/i);
    expect(src).not.toMatch(/writeFileSync\([^)]*(\.lock|\.pid|pidfile)/i);
  });
});
