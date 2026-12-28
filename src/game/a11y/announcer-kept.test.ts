import { SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { RoundAnnouncer } from '../hud/round-announcer';
import { tagLine } from '../hud/tag-fx';
import { Announcer, announcementsFor, type Announcement } from './announcer';

/** What a screen reader player must hear of a fight: every knockout and result, once, with no old chatter in front. */

let seq = 0;
const ev = (kind: number, payload: Record<string, number> = {}, sourceId = 0): SimEvent => ({ tick: 100, seq: seq++, kind, sourceId, ...payload }) as SimEvent;

const chatter = (key: string): Announcement => ({ key, text: `${key}.`, important: false });

/** An announcer on a hand-turned clock, with every spoken line in `said`. */
function rig() {
  let t = 0;
  const said: string[] = [];
  const a = new Announcer((text) => void said.push(text), () => t);
  /** Lets every waiting line out, one gap at a time. */
  const drain = (): void => {
    while (a.pending > 0) {
      t += 1500;
      a.flush();
    }
  };
  return { a, said, drain, wait: (ms: number) => { t += ms; a.flush(); } };
}

const rounds = (a: Announcer) => new RoundAnnouncer({ banner: () => undefined, say: (line) => { a.say(line); } });

describe('knockouts of a team fight', () => {
  const first = tagLine(1, 'Rokcore', 'Morblass', true);
  const second = tagLine(1, 'Morblass', 'Lavax', true);

  it('are both spoken when the second comes within the repeat window', () => {
    const { a, said, drain } = rig();
    a.say(first);
    a.say(second);
    drain();
    expect(said).toEqual(['Enemy Rokcore is down. Morblass steps in.', 'Enemy Morblass is down. Lavax steps in.']);
  });

  it('are never pushed out by chatter, and are read before it', () => {
    const { a, said, drain } = rig();
    a.say(chatter('charged'));
    for (const k of ['rooted', 'burning', 'gem']) a.say(chatter(k));
    a.say(first);
    for (const k of ['cleansed', 'parried', 'dodged']) a.say(chatter(k));
    drain();
    expect(said[1]).toBe('Enemy Rokcore is down. Morblass steps in.');
  });
});

describe('the knockout that ends a round', () => {
  const lines = (events: SimEvent[]): string[] => announcementsFor(events, () => 0).map((l) => l.text);

  it('is told by the K.O. line alone, not by "defeated" as well', () => {
    expect(lines([ev(SimEventKind.died, { team: 1 }, 3), ev(SimEventKind.ko, { team: 1 })])).toEqual([]);
    expect(lines([ev(SimEventKind.died, { team: 0 }, 0), ev(SimEventKind.ko, { team: 0 })])).toEqual([]);
    expect(lines([ev(SimEventKind.died, { team: 0 }, 0), ev(SimEventKind.died, { team: 1 }, 3), ev(SimEventKind.ko, { team: -1 })])).toEqual([]);
  });

  it('keeps the line of a death no K.O. tells', () => {
    expect(lines([ev(SimEventKind.died, { team: 1 }, 3)])).toEqual(['Enemy elemental defeated.']);
  });
});

describe.each([
  { name: 'K.O.', end: () => ev(SimEventKind.ko, { team: 1 }), line: 'K.O. You knocked out the enemy.' },
  { name: 'Time over', end: () => ev(SimEventKind.timeOver), line: 'Time over.' },
])('$name', ({ end, line }) => {
  it('drops the chatter still waiting, so it is not read in front of the news', () => {
    const { a, said } = rig();
    a.say(chatter('charged'));
    a.say(chatter('rooted'));
    a.say(chatter('low'));
    rounds(a).consume([end()]);
    expect(said).toEqual(['charged.', line]);
  });

  it('still carries a waiting knockout', () => {
    const { a, said } = rig();
    a.say(chatter('charged'));
    a.say(tagLine(0, 'Curomo', 'Wispera', true));
    rounds(a).consume([end()]);
    expect(said[1]).toContain('is down. Wispera steps in.');
    expect(said[1]).toContain(line);
  });
});

describe('a line already waiting', () => {
  it('is not read a second time', () => {
    const { a, said, drain, wait } = rig();
    a.say(chatter('charged'));
    const burning: Announcement = { key: 'burningMine', text: 'You are burning.', important: false, low: true };
    a.say(burning);
    wait(100);
    a.say(burning);
    a.say(burning);
    drain();
    expect(said).toEqual(['charged.', 'You are burning.']);
  });
});
