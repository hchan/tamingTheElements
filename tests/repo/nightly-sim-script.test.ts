import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('nightly:sim npm script', () => {
  it('exists and points at an existing file', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const cmd = pkg.scripts['nightly:sim'];
    expect(cmd).toBeDefined();
    const file = /^tsx (\S+)$/.exec(cmd ?? '')?.[1] ?? '';
    expect(file, 'script is `tsx <file>`').not.toBe('');
    expect(existsSync(join(ROOT, file))).toBe(true);
  });
});
