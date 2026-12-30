import { Cmd, DEFAULT_SIM_FLAGS, SIM_VERSION, SimEventKind, characterId, collectCommands, createMatch, step, type Agent, type ObservationView } from '@core/index';
import { afterEach, describe, expect, it } from 'vitest';
import { PAD_DEADZONE_DEFAULT, padBind, setPadDeadzone, setPadOverrides } from '../platform/input/pad-bindings';
import { ASSIST_TAP_MAX_OBSERVATIONS } from './assist-flick';
import type { PadSnapshot } from './gamepad';
import { keyInput as key } from './key-input-testkit';
import { KeyboardAgent } from './keyboard-agent';

/** A gamepad's way to the second benched hero (3v3): the right stick held to any side plus Tag. */
const TAG_BUTTON = 4;
const state = { axes: [0, 0, 0, 0], held: new Set<number>(), link: 'on' as 'on' | 'off' | 'gone' };
const gamepad = (): PadSnapshot | null =>
  state.link === 'gone'
    ? null
    : { connected: state.link === 'on', axes: state.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: state.held.has(i) })) };
const press = (right: readonly [number, number], ...buttons: number[]): void => {
  state.axes = [0, 0, ...right];
  state.held = new Set(buttons);
};
const TAGS = Cmd.swap1 | Cmd.swap2;
const three = { arcade: { partner2Pm: 500 } } as ObservationView;
const two = { arcade: { partner2Pm: -1 } } as ObservationView;
const make = (assist = false): KeyboardAgent => {
  const agent = new KeyboardAgent({ capturable: () => false, cheatsEnabled: false, arcade: true, assist, gamepad });
  agent.pollPad(); // the pad at rest: a button held at the first look is not a press
  return agent;
};
const tags = (agent: KeyboardAgent, view: ObservationView = three): number => agent.observe(view) & TAGS;

afterEach(() => {
  press([0, 0]);
  state.link = 'on';
  setPadOverrides({});
  setPadDeadzone(PAD_DEADZONE_DEFAULT);
});

describe('gamepad Tag 2 (gamepad-third-hero-and-knockout-art-1224)', () => {
  it.each<[string, readonly [number, number]]>([['left', [-1, 0]], ['right', [1, 0]], ['up', [0, -1]], ['down', [0, 1]]])(
    'right stick held %s plus Tag sends Tag 2 and not Tag 1, once', (_name, stick) => {
      const agent = make();
      press(stick, TAG_BUTTON);
      expect(tags(agent)).toBe(Cmd.swap2);
      expect(tags(agent)).toBe(0);
    });

  it('a resting stick that drifts never turns Tag into Tag 2', () => {
    const agent = make();
    for (const stick of [[0.45, 0.45], [-0.45, 0], [0, -0.45], [0.5, -0.5]] as const) {
      press(stick, TAG_BUTTON);
      expect(tags(agent), stick.join()).toBe(Cmd.swap1);
      press(stick);
      expect(tags(agent)).toBe(0);
    }
  });

  it('a stick inside the deadzone raised in Settings never turns Tag into Tag 2, and a push past it does', () => {
    setPadDeadzone(0.8);
    const agent = make();
    press([0.7, 0], TAG_BUTTON);
    expect(tags(agent)).toBe(Cmd.swap1);
    press([0, 0]);
    expect(tags(agent)).toBe(0);
    press([0.9, 0], TAG_BUTTON);
    expect(tags(agent)).toBe(Cmd.swap2);
  });

  it('with no second benched hero to bring in (1v1, 2v2, or one knocked out) Tag does what it did', () => {
    for (const view of [two, {} as ObservationView]) {
      const agent = make();
      press([1, 0], TAG_BUTTON);
      expect(tags(agent, view)).toBe(Cmd.swap1);
      press([0, 0]);
      expect(tags(agent, view)).toBe(0);
    }
  });

  it('the right stick alone, or with another button, sends what it did before', () => {
    const agent = make();
    for (const buttons of [[], [0], [5]]) {
      press([1, 0], ...buttons);
      const withStick = agent.observe(three);
      press([0, 0], ...buttons);
      expect(agent.observe(three)).toBe(withStick);
      press([0, 0]);
      agent.observe(three);
    }
  });

  it('pushing the stick while Tag is already held does not tag again', () => {
    const agent = make();
    press([0, 0], TAG_BUTTON);
    expect(tags(agent)).toBe(Cmd.swap1);
    press([1, 0], TAG_BUTTON);
    expect(tags(agent)).toBe(0);
  });

  it('a press released between two ticks still arrives as Tag 2, and the next plain Tag is Tag 1', () => {
    const agent = make();
    press([0, 1], TAG_BUTTON);
    agent.pollPad();
    press([0, 0]);
    expect(tags(agent)).toBe(Cmd.swap2);
    press([0, 0], TAG_BUTTON);
    expect(tags(agent)).toBe(Cmd.swap1);
  });

  it('dropping held input (a dialog takes focus) drops a waiting Tag 2 too', () => {
    const agent = make();
    press([0, 1], TAG_BUTTON);
    agent.pollPad();
    agent.releaseAll();
    press([0, 0]);
    expect(tags(agent)).toBe(0);
    press([0, 0], TAG_BUTTON);
    expect(tags(agent)).toBe(Cmd.swap1);
  });

  it('follows a rebound Tag button', () => {
    setPadOverrides(padBind({}, 'swap1', 11).overrides);
    const agent = make();
    press([1, 0], 11);
    expect(tags(agent)).toBe(Cmd.swap2);
  });

  it('leaves the keyboard Tag keys alone while the stick is held', () => {
    const agent = make();
    press([1, 0]);
    agent.handle(key('down', 'Digit9'));
    expect(tags(agent)).toBe(Cmd.swap1);
  });

  it('in a real 3v3 match it brings in the third hero, with nobody knocked out', () => {
    const roster = [{ character: characterId('sindarosa'), xp: 0 }, { character: characterId('fiara'), xp: 0 }, { character: characterId('curomo'), xp: 0 }];
    const world = createMatch({ simVersion: SIM_VERSION, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: roster, p2: roster });
    const idle: Agent = { id: 'idle', observe: () => 0, save: () => null, load: () => undefined };
    const player = make();
    const run = (ticks: number): number[] => {
      const to: number[] = [];
      for (let i = 0; i < ticks; i++) {
        for (const e of step(world, collectCommands(world, [player, idle]))) if (e.kind === SimEventKind.tagIn && e['team'] === 0) to.push(e['to'] ?? -1);
      }
      return to;
    };
    run(200);
    press([0, -1], TAG_BUTTON);
    expect(run(5)).toEqual([2]);
  });
});

describe('gamepad Tag 2 with assists on (pad-tag2-with-assist-1227)', () => {
  const SENT = TAGS | Cmd.assist;
  /** The Tag and assist bits of each of `n` observations, the empty ones left out. */
  const sent = (agent: KeyboardAgent, n = 1, view: ObservationView = three): number[] =>
    Array.from({ length: n }, () => agent.observe(view) & SENT).filter((bits) => bits !== 0);
  const MAX = ASSIST_TAP_MAX_OBSERVATIONS;

  it.each([0, 1, 5, MAX + 20])('3v3: stick held for %i ticks, then Tag, sends Tag 2 and never the assist', (hold) => {
    const agent = make(true);
    press([1, 0]);
    expect(sent(agent, hold)).toEqual([]);
    press([1, 0], TAG_BUTTON);
    expect(sent(agent, 3)).toEqual([Cmd.swap2]);
    press([0, 0]);
    expect(sent(agent, 3)).toEqual([]);
  });

  it('3v3: stick and Tag seen only by the frame poll, both released before the tick, is still Tag 2 alone', () => {
    const agent = make(true);
    expect(sent(agent)).toEqual([]);
    press([0, 1], TAG_BUTTON);
    agent.pollPad();
    press([0, 0]);
    expect(sent(agent, 3)).toEqual([Cmd.swap2]);
  });

  it.each<[string, readonly [number, number]]>([['left', [-1, 0]], ['right', [1, 0]], ['up', [0, -1]], ['down', [0, 1]]])(
    '3v3: a quick flick %s calls the assist once, when the stick comes back', (_name, stick) => {
      const agent = make(true);
      for (let again = 0; again < 2; again++) {
        press(stick);
        expect(sent(agent, 3)).toEqual([]);
        press([0, 0]);
        expect(sent(agent, 3)).toEqual([Cmd.assist]);
      }
    });

  it('3v3: a flick shorter than a tick is sent once', () => {
    const agent = make(true);
    expect(sent(agent)).toEqual([]);
    press([1, 0]);
    agent.pollPad();
    press([0, 0]);
    agent.pollPad();
    expect(sent(agent, 3)).toEqual([Cmd.assist]);
  });

  it.each<[number, number[]]>([[MAX, [Cmd.assist]], [MAX + 1, []]])('3v3: a stick out for %i ticks then released sends %j', (hold, want) => {
    const agent = make(true);
    press([1, 0]);
    expect(sent(agent, hold)).toEqual([]);
    press([0, 0]);
    expect(sent(agent, 3)).toEqual(want);
  });

  it('counts ticks, not frames: many frame polls during a flick do not expire it', () => {
    const agent = make(true);
    expect(sent(agent)).toEqual([]);
    press([1, 0]);
    for (let frame = 0; frame < MAX * 10; frame++) agent.pollPad();
    press([0, 0]);
    expect(sent(agent, 3)).toEqual([Cmd.assist]);
  });

  it.each([['2v2 or a partner down', two], ['no partner view', {} as ObservationView]])(
    'with no second benched hero (%s) the assist goes on the push and Tag is Tag 1', (_name, view) => {
      const agent = make(true);
      press([1, 0]);
      expect(sent(agent, MAX + 5, view)).toEqual([Cmd.assist]);
      press([1, 0], TAG_BUTTON);
      expect(sent(agent, 2, view)).toEqual([Cmd.swap1]);
      press([0, 0]);
      expect(sent(agent, 2, view)).toEqual([]);
      press([1, 0], TAG_BUTTON);
      expect(sent(agent, 1, view)).toEqual([Cmd.swap1 | Cmd.assist]);
    });

  it.each(['off', 'gone'] as const)('a pad unplugged mid-hold (%s) leaves no late assist', (link) => {
    const agent = make(true);
    press([1, 0]);
    expect(sent(agent, 2)).toEqual([]);
    state.link = link;
    press([0, 0]);
    expect(sent(agent, 2)).toEqual([]);
    state.link = 'on';
    expect(sent(agent, 2)).toEqual([]);
  });

  it('a flick inside the deadzone raised in Settings calls no assist, and one past it does', () => {
    setPadDeadzone(0.8);
    const agent = make(true);
    press([0.7, 0]);
    expect(sent(agent, 1, two)).toEqual([]);
    press([0, 0]);
    expect(sent(agent, 3, two)).toEqual([]);
    press([0.9, 0]);
    expect(sent(agent, 1, two)).toEqual([Cmd.assist]);
  });

  it('dropping held input mid-hold, or with a flick not yet sent, leaves no late assist; the next flick works', () => {
    const agent = make(true);
    press([1, 0]);
    expect(sent(agent, 2)).toEqual([]);
    agent.releaseAll();
    expect(sent(agent, 2)).toEqual([]);
    press([0, 0]);
    expect(sent(agent, 2)).toEqual([]);
    press([1, 0]);
    agent.pollPad();
    press([0, 0]);
    agent.pollPad();
    agent.releaseAll();
    expect(sent(agent, 2)).toEqual([]);
    press([1, 0]);
    expect(sent(agent)).toEqual([]);
    press([0, 0]);
    expect(sent(agent)).toEqual([Cmd.assist]);
  });

  it('a second benched hero falling mid-hold: Tag is Tag 1 with no assist, and a long hold sends nothing', () => {
    const tagged = make(true);
    press([1, 0]);
    expect(sent(tagged, 2)).toEqual([]);
    press([1, 0], TAG_BUTTON);
    expect(sent(tagged, 2, two)).toEqual([Cmd.swap1]);
    press([0, 0]);
    expect(sent(tagged, 2, two)).toEqual([]);

    const held = make(true);
    press([1, 0]);
    expect(sent(held, 2)).toEqual([]);
    expect(sent(held, MAX + 5, two)).toEqual([]);
    press([0, 0]);
    expect(sent(held, 2, two)).toEqual([]);
  });

  it('a second benched hero falling during a quick flick still calls the assist once', () => {
    const agent = make(true);
    press([1, 0]);
    expect(sent(agent, 2)).toEqual([]);
    expect(sent(agent, 2, two)).toEqual([]);
    press([0, 0]);
    expect(sent(agent, 3, two)).toEqual([Cmd.assist]);
  });

  it('in a real 3v3 match with assists, stick held plus Tag brings in the third hero and calls nobody', () => {
    const roster = [{ character: characterId('sindarosa'), xp: 0 }, { character: characterId('fiara'), xp: 0 }, { character: characterId('curomo'), xp: 0 }];
    const world = createMatch({ simVersion: SIM_VERSION, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true }, chapter: 1, difficulty: 1, p1: roster, p2: roster });
    const idle: Agent = { id: 'idle', observe: () => 0, save: () => null, load: () => undefined };
    const player = make(true);
    let called = 0;
    const tap: Agent = { ...idle, id: 'tap', observe: (view) => { const cmd = player.observe(view); called |= cmd & Cmd.assist; return cmd; } };
    const run = (ticks: number): number[] => {
      const to: number[] = [];
      for (let i = 0; i < ticks; i++) {
        for (const e of step(world, collectCommands(world, [tap, idle]))) if (e.kind === SimEventKind.tagIn && e['team'] === 0) to.push(e['to'] ?? -1);
      }
      return to;
    };
    run(200);
    press([0, -1]);
    run(20);
    press([0, -1], TAG_BUTTON);
    expect(run(5)).toEqual([2]);
    press([0, 0]);
    run(20);
    expect(called).toBe(0);
  });
});
