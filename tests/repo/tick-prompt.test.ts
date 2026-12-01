import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { POOL_DEFAULT_TARGET } from '../../tools/ci/pool-queue-depth';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string): string => readFileSync(ROOT + p, 'utf8');

function ruleBuilders(rule: string): number | null {
  if (/Keep the pool target of builders/.test(rule)) return POOL_DEFAULT_TARGET;
  const m = /Keep (\d+) builders/.exec(rule);
  return m ? Number(m[1]) : null;
}
function promptBuilders(prompt: string): number | null {
  if (/toward the pool target of builders/.test(prompt)) return POOL_DEFAULT_TARGET;
  const m = /toward (\d+) builders/.exec(prompt);
  return m ? Number(m[1]) : null;
}
const NP = 'never push';
function promptProblems(prompt: string, rule: string): string[] {
  const out: string[] = [];
  const want = ruleBuilders(rule);
  if (want === null) out.push('coordinator-loop.md lacks the builder count');
  if (promptBuilders(prompt) !== want) out.push('builder target ' + String(promptBuilders(prompt)) + ' != ' + String(want));
  if (/\bchain/i.test(prompt)) out.push('mentions chain scripts');
  for (const need of ['mq-add.sh', 'pc:gate tick', NP]) {
    if (!prompt.includes(need)) out.push('missing ' + need);
  }
  return out;
}

describe('tick prompt file matches the coordinator loop rule', () => {
  const rule = read('.claude/rules/coordinator-loop.md');
  it('the real prompt has no drift', () => {
    expect(promptProblems(read('.claude/tick-prompt.md'), rule)).toEqual([]);
  });
  it('detects the old drifted prompt', () => {
    const old = 'refill toward 10 builders, chain scripts, pc:gate tick, ' + NP;
    const p = promptProblems(old, rule);
    expect(p).toContain('builder target 10 != ' + String(ruleBuilders(rule)));
    expect(p).toContain('mentions chain scripts');
    expect(p).toContain('missing mq-add.sh');
  });
});
