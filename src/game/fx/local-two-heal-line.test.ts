import { describe, expect, it } from 'vitest';
import { Announcer } from '../a11y/announcer';
import { announceHeal } from './heal-fx';

// A water patch or a mend heals about once a second: the steady heal is read once, for one player or two.
describe('a steady heal with two players at one screen', () => {
  const run = (player: number[] | undefined): string[] => {
    let now = 0;
    const said: string[] = [];
    const announcer = new Announcer((text) => said.push(text), () => now);
    for (let second = 0; second < 30; second++) {
      for (const p of player ?? [undefined]) announceHeal({}, true, (l) => { announcer.say(l); }, p);
      now += 1000;
      announcer.flush();
    }
    return said;
  };

  it('reads it once for one player', () => {
    expect(run(undefined)).toEqual(['Healed.']);
  });

  it('reads it once for each of two players', () => {
    expect(run([0, 1])).toEqual(['Player 1 healed.', 'Player 2 healed.']);
  });

  it('reads a heal again after a quiet spell', () => {
    let now = 0;
    const said: string[] = [];
    const announcer = new Announcer((text) => said.push(text), () => now);
    announceHeal({}, true, (l) => { announcer.say(l); }, 1);
    now += 7000;
    announceHeal({}, true, (l) => { announcer.say(l); }, 1);
    expect(said).toEqual(['Player 2 healed.', 'Player 2 healed.']);
  });
});
