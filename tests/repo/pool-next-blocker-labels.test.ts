import { describe, expect, it } from 'vitest';
import { blockerLines } from '../../tools/ci/pool-check-next';

describe('pool:check --next blocker labels', () => {
  const ctx = { isDone: () => false, running: new Set(['busy']), simHold: true };
  const idea = (slug: string, text = ''): { slug: string; text: string } => ({ slug, text });
  it('prints sim-held, itch, art and running labels per candidate', () => {
    expect(blockerLines([
      idea('simy', 'touches src/core'), idea('itch-pack'), idea('sprites', 'sim: no\nredo the sprites'), idea('busy'), idea('free', 'sim: no\nplain'),
    ], ctx)).toEqual([
      'blocked busy: running', 'blocked itch-pack: itch', 'blocked simy: sim-held', 'blocked sprites: art',
    ]);
  });
});
