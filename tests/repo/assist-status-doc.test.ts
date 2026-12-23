import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FLAG_NAMES } from '../../src/core/flags';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const FULL = readFileSync(`${ROOT}docs/FUN-DESIGN.md`, 'utf8');
const SECTION = FULL.split(/^### 2\.31 /m)[1]?.split(/^#{2,3} /m)[0] ?? '';

describe('FUN-DESIGN 2.31 states the assist status', () => {
  it('says built dark and names the flag', () => {
    expect(SECTION).toContain('built dark');
    expect(SECTION).toContain('yAssist');
  });
  it('the yAssist flag exists in src/core', () => {
    expect(FLAG_NAMES).toContain('yAssist');
  });
});
