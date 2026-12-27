import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FLAG_NAMES } from '../../src/core/flags';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const FULL = readFileSync(`${ROOT}docs/FUN-DESIGN.md`, 'utf8');
const SECTION = FULL.split(/^### 2\.31 /m)[1]?.split(/^#{2,3} /m)[0] ?? '';

describe('FUN-DESIGN 2.31 states the assist status', () => {
  it('says live and names the flag', () => {
    expect(SECTION).toContain('live since SIM_VERSION 183');
    expect(SECTION).not.toContain('Not live');
    expect(SECTION).toContain('yAssist');
  });
  it('the yAssist flag exists in src/core', () => {
    expect(FLAG_NAMES).toContain('yAssist');
  });
});
