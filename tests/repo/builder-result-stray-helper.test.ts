import { describe, expect, it } from 'vitest';
import { formatBuilderResult, parseBuilderResult, strayHelperLines } from '../../tools/ci/builder-result';

const ROOT = '/repo/.claude/worktrees/agent-a';
const PS = [
  '  PID COMMAND',
  `  100 sh ${ROOT}/tools/ci/wait-until.sh --timeout 900 -- test -f x`,
  '  101 sh /repo/.claude/worktrees/agent-b/tools/ci/wait-until.sh --timeout 900 -- test -f x',
  `  102 node ${ROOT}/node_modules/.bin/vitest`,
  `  103 sh ${ROOT}/tools/ci/wait-until.sh --timeout 5`,
].join('\n');

describe('strayHelperLines', () => {
  it('warns for a wait-until helper in this worktree only', () => {
    expect(strayHelperLines(PS, ROOT, 103)).toEqual([`stray helper: 100 sh ${ROOT}/tools/ci/wait-until.sh --timeout 900 -- test -f x`]);
  });
  it('is silent with none', () => {
    expect(strayHelperLines('  PID COMMAND\n  1 launchd', ROOT, 1)).toEqual([]);
  });
  it('is recorded on the clean line and keeps five lines', () => {
    const strays = strayHelperLines(PS, ROOT, 103);
    const t = formatBuilderResult({ sha: 'a', gate: 'gate:fast', exit: 0, e2e: '', followups: [], clean: true, strays });
    expect(parseBuilderResult(t)?.['worktree clean']).toContain('stray helper: 100');
  });
});
