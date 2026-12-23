import { describe, expect, it } from 'vitest';
import { strayMessage } from '../../tools/ci/mq-add-guard';
import { ownCommits, recoveryHint } from '../../tools/ci/mq-add-guard-hint';

const c = (sha: string, subject: string) => ({ sha, subject });
// git log order: newest first
const all = [c('ccc3333333', 'Mine two (mine-1)'), c('bbb2222222', 'Theirs (other-1)'), c('aaa1111111', 'Mine one (mine-1)'), c('ddd4444444', 'wip-marker')];
const stray = [c('bbb2222222', 'Theirs (other-1)')];

describe('mq-add stray recovery hint', () => {
  it('splits own from stray, oldest own first, wip-marker dropped', () => {
    expect(ownCommits(all, stray).map((x) => x.sha)).toEqual(['aaa1111111', 'ccc3333333']);
  });
  it('prints the cherry-pick recovery line and the source branch', () => {
    const t = recoveryHint(all, stray, new Map([['bbb2222222', ['worktree-agent-x']]]));
    expect(t).toContain('git reset --hard refs/heads/main && git cherry-pick aaa111111 ccc333333');
    expect(t).toContain('bbb222222 Theirs (other-1) (also on worktree-agent-x)');
  });
  it('strayMessage embeds the hint when given all commits', () => {
    expect(strayMessage('b', stray, all)).toContain('git cherry-pick aaa111111 ccc333333');
  });
});
