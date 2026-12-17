import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BATCH_EVERY,
  MAX_BATCH_FRAME,
  MAX_QUEUE,
  REORDER_LEAD_MAX,
  RESTING_CLOSE_MS,
} from '../../src/core/relay/constants';
import { repoRoot } from './helpers/repo-root';

const doc = readFileSync(join(repoRoot, 'docs/RELAY-PACKAGE.md'), 'utf8').replace(/\s+/g, ' ');

describe('docs/RELAY-PACKAGE.md numbers match src/core/relay/constants.ts', () => {
  it('MAX_BATCH_FRAME', () => {
    expect(doc).toContain(`\`MAX_BATCH_FRAME\` ${String(MAX_BATCH_FRAME)}.`);
  });
  it('REORDER_LEAD_MAX', () => {
    expect(doc).toContain(`\`REORDER_LEAD_MAX\` (${String(REORDER_LEAD_MAX)})`);
  });
  it('MAX_QUEUE', () => {
    expect(doc).toContain(`\`MAX_QUEUE\` (${String(MAX_QUEUE)})`);
  });
  it('RESTING_CLOSE_MS', () => {
    expect(doc).toContain(`\`RESTING_CLOSE_MS\` (${String(RESTING_CLOSE_MS / 1000)} s)`);
  });
  it('DEFAULT_BATCH_EVERY', () => {
    expect(doc).toContain(`\`DEFAULT_BATCH_EVERY\` (${String(DEFAULT_BATCH_EVERY)})`);
  });
});
