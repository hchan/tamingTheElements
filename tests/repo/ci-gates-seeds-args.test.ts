import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main as abilityMain } from '../../tools/ci/ability-usage-gates';
import { main as funMain } from '../../tools/ci/fun-gates';
import { main as rangedMain } from '../../tools/ci/ranged-spacing-gates';

const GATES = [
  ['ability-usage-gates', abilityMain],
  ['fun-gates', funMain],
  ['ranged-spacing-gates', rangedMain],
] as const;
const BAD = ['abc', '', '0', '-1', '1e2', '0x2', '1.5'];

describe('CI gate scripts parse --seeds / --seed strictly', () => {
  let dir = '';
  let errors: string[] = [];
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'gates-seeds-'));
    errors = [];
    vi.spyOn(console, 'error').mockImplementation((m: unknown) => void errors.push(String(m)));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  for (const [name, main] of GATES) {
    for (const bad of BAD) {
      it(`${name} --seeds "${bad}" exits 2 without running`, () => {
        const out = join(dir, 'out.json');
        expect(main(['--seeds', bad, '--out', out])).toBe(2);
        expect(errors.join('\n')).toContain('--seeds');
        expect(existsSync(out)).toBe(false);
      });
    }
    it(`${name} --seed abc exits 2 without running`, () => {
      const out = join(dir, 'out.json');
      expect(main(['--seed', 'abc', '--out', out])).toBe(2);
      expect(errors.join('\n')).toContain('--seed');
      expect(existsSync(out)).toBe(false);
    });
  }
});
