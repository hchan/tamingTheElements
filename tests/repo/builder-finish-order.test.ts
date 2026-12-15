import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

// Builders removed node_modules before idea:move, then amended after mq-add (2026-12-15, twice).
const text = readFileSync(resolve(repoRoot, '.claude/agents/wp-implementer.md'), 'utf8');

describe('builder finish order', () => {
  it('wp-implementer.md states the ordered finish rule', () => {
    const marker = 'Finish order:';
    const at = text.indexOf(marker);
    expect(at, 'wp-implementer.md needs a "Finish order:" rule').toBeGreaterThanOrEqual(0);
    const rule = text.slice(at, text.indexOf('\n', at));
    const steps = [
      'node_modules is linked',
      'move it to ideas/done',
      'remove the node_modules symlink',
      'ONE commit',
      'mq-add',
      'never amend or add commits after mq-add',
    ];
    let prev = -1;
    for (const s of steps) {
      const i = rule.indexOf(s);
      expect(i, `finish order is missing "${s}"`).toBeGreaterThan(prev);
      prev = i;
    }
  });
});
