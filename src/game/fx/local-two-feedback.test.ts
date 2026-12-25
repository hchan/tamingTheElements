import { describe, expect, it } from 'vitest';
import { Cmd, EntityFlag, SimEventKind, SnagEvent, TrapKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import type { Announcement, Announcer } from '../a11y/announcer';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { announceEarlyTags } from '../scenes/early-tag';
import { mountDefenceView } from './defence-view';
import { ev as defenceEv, fakeScene, fighter, world } from './defence-view-rig';
import { announceHeal } from './heal-fx';
import { TerrainFx, type TerrainSink } from './terrain-fx';
import { ev, mount as mountTerrain } from './terrain-view-testkit';
import { trapLabel } from './trap-fx';
import { WeatherFx } from './weather-fx';

/** Local two-player (two humans at one screen): feedback names Player 1 or 2, never "you" or "the enemy". */

function defence(localTwo: boolean): { said: Announcement[]; healed: boolean[]; feed: (e: SimEvent[]) => void; heal: () => void } {
  const w = world();
  const s = fakeScene();
  if (localTwo) s.reg.set(LOCAL_TWO_KEY, true);
  const healed: boolean[] = [];
  (s.scene as unknown as { audio: unknown }).audio = { audio: { healed: (mine: boolean) => healed.push(mine) } };
  const said: Announcement[] = [];
  const feed = mountDefenceView(s.scene, w.view, (l) => said.push(l), () => ({ reduceMotion: false, highContrast: false }), w.fighters);
  const hp = (a: number, b: number): void => {
    w.chars[0] = { ...fighter(0, 0, 200), hp: a };
    w.chars[1] = { ...fighter(1, 1, 800), hp: b };
    s.events.emit('postupdate', 0, 16);
  };
  return { said, healed, feed, heal: () => { hp(50, 50); hp(50, 60); hp(60, 60); } };
}

const defenceEvents = (): SimEvent[] => [
  defenceEv(SimEventKind.chargeStarted, 100, 0),
  defenceEv(SimEventKind.snag, 100, 0, { id: 0, reason: SnagEvent.rooted }),
  defenceEv(SimEventKind.snag, 100, 0, { id: 1, reason: SnagEvent.rooted }),
  defenceEv(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 0 }),
  defenceEv(SimEventKind.parried, 100, 8, { target: 1, attacker: 0, reflected: 0 }),
  defenceEv(SimEventKind.guardBroken, 100, 9, { target: 1 }),
];

describe('defence lines and heals with two players at one screen', () => {
  it('names the player on parry, guard break, charge and root, each with its own repeat key', () => {
    const d = defence(true);
    d.feed(defenceEvents());
    expect(d.said.map((l) => l.text).sort()).toEqual([
      'Player 1 charged.', 'Player 1 is rooted.', 'Player 1 parried.', 'Player 2 is rooted.', 'Player 2 parried.', "Player 2's guard broke.",
    ].sort());
    expect(new Set(d.said.map((l) => l.key)).size).toBe(d.said.length);
  });

  it('keeps the one-player words and keys', () => {
    const d = defence(false);
    d.feed(defenceEvents());
    const heard = d.said.map((l) => `${l.key}: ${l.text}`).sort();
    expect(heard).toEqual([
      'charge: You charged.', 'guardBreak: Enemy guard broken.', 'parry: The enemy parried.', 'parry: You parried.',
      'snag: Enemy rooted.', 'snag: You are rooted.',
    ]);
  });

  it('says whose heal it was and plays both at full level', () => {
    const two = defence(true);
    two.heal();
    expect(two.said.map((l) => l.text)).toEqual(['Player 2 healed.', 'Player 1 healed.']);
    expect(two.healed).toEqual([true, true]);
    const one = defence(false);
    one.heal();
    expect(one.said.map((l) => l.text)).toEqual(['Healed.', 'Healed.']);
    expect(one.healed).toEqual([false, true]);
  });

  it('keeps the unnamed heal line without a player', () => {
    const said: Announcement[] = [];
    announceHeal({}, true, (l) => said.push(l));
    expect(said).toEqual([{ key: 'healed', text: 'Healed.', important: false, low: true }]);
  });
});

describe('weather lines with two players at one screen', () => {
  const lines = (localTwo: boolean): Announcement[] => {
    const said: Announcement[] = [];
    const fx = new WeatherFx({ start: () => undefined, call: () => undefined, end: () => undefined, say: (l) => said.push(l) }, () => false, localTwo);
    fx.consume([
      ev(SimEventKind.weatherChanged, 100, { weather: 2, prev: 0, team: 0 }),
      ev(SimEventKind.weatherChanged, 101, { weather: 2, prev: 2, team: 1 }),
    ]);
    return said;
  };

  it('names who called it and who renewed it', () => {
    const [called, renewed] = lines(true);
    expect(called?.text).toMatch(/^Player 1 called Rain: /);
    expect(renewed?.text).toBe('Player 2 renewed the Rain.');
  });

  it('keeps "You" and "The enemy" otherwise', () => {
    const [called, renewed] = lines(false);
    expect(called?.text).toMatch(/^You called Rain: /);
    expect(renewed?.text).toBe('The enemy renewed the Rain.');
  });
});

describe('the patch line and badge with two players at one screen', () => {
  const patchLines = (localTwo: boolean): string[] => {
    const said: string[] = [];
    const sink = { swap: () => undefined, changed: () => undefined, blocked: () => undefined, stood: () => undefined, healed: () => undefined, say: (l: Announcement) => said.push(l.text) } as unknown as TerrainSink;
    new TerrainFx(sink, localTwo).consume([
      ev(SimEventKind.patchEntered, 100, { team: 0, stage: 1 }),
      ev(SimEventKind.patchEntered, 101, { team: 1, stage: 3 }),
    ]);
    return said;
  };

  it('says which player stands on a patch', () => {
    expect(patchLines(true)).toEqual([
      'Player 1 stands on a fire patch: damage doubled.',
      'Player 2 stands on an earth patch: rocks do not stop them.',
    ]);
    expect(patchLines(false)).toEqual(['You stand on a fire patch: damage doubled.']);
  });

  const rival = (x: number): RenderCharacter => ({ id: 1, team: 1, flags: EntityFlag.alive, x, y: 300, w: 80, h: 80, element: 'fire' }) as RenderCharacter;
  const badge = (opts: Parameters<typeof mountTerrain>[0]): string => {
    const m = mountTerrain(opts);
    m.feed(100);
    m.frame();
    return m.state().badge;
  };

  it('shows the buff badge for whichever player has it, named', () => {
    expect(badge({ localTwo: true, others: [rival(80)] })).toBe('P1 + P2 FIRE x2');
    expect(badge({ localTwo: true, x: 900, others: [rival(80)] })).toBe('P2 FIRE x2');
    expect(badge({ localTwo: true, others: [rival(900)] })).toBe('P1 FIRE x2');
    expect(badge({ localTwo: true, x: 900, others: [rival(900)] })).toBe('');
    expect(badge({ others: [rival(80)] })).toBe('FIRE x2');
    expect(badge({ x: 900, others: [rival(80)] })).toBe('');
  });
});

describe('trap labels and the early-tag line with two players', () => {
  it('labels a trap P1 or P2, and "Foe" only against the computer or online', () => {
    expect(trapLabel(TrapKind.fireBomb, 0, 0, true)).toBe('P1 Fire Bomb');
    expect(trapLabel(TrapKind.fireBomb, 1, 20, true)).toBe('P2 Fire Bomb (arming)');
    expect(trapLabel(TrapKind.fireBomb, 1, 0)).toBe('Foe Fire Bomb');
    expect(trapLabel(0, 1, 0, true)).toBe('');
  });

  const early = (localTwo: boolean): string[] => {
    const said: Announcement[] = [];
    const view = { actionBar: (side: number) => ({ swapReadyTick: side === 0 ? 101 : 51, tick: 0, swaps: [1] }) } as unknown as RenderView;
    announceEarlyTags({ say: (l: Announcement) => said.push(l) } as unknown as Announcer, view, [Cmd.swap1, Cmd.swap1], 0, localTwo);
    return said.map((l) => `${l.key}|${l.text}`);
  };

  it('tells each player about their own early tag', () => {
    const two = early(true);
    expect(two.map((l) => l.split('|')[1])).toEqual(['Player 1: Tag ready in 3 seconds.', 'Player 2: Tag ready in 2 seconds.']);
    expect(new Set(two.map((l) => l.split('|')[0])).size).toBe(2);
    expect(early(false).map((l) => l.split('|')[1])).toEqual(['Tag ready in 3 seconds.']);
  });
});
