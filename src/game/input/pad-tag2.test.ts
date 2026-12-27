import { Cmd, DEFAULT_SIM_FLAGS, SIM_VERSION, SimEventKind, characterId, collectCommands, createMatch, step, type Agent, type ObservationView } from '@core/index';
import { afterEach, describe, expect, it } from 'vitest';
import { padBind, setPadOverrides } from '../platform/input/pad-bindings';
import type { PadSnapshot } from './gamepad';
import { keyInput as key } from './key-input-testkit';
import { KeyboardAgent } from './keyboard-agent';

/** A gamepad's way to the second benched hero (3v3): the right stick held to any side plus Tag. */
const TAG_BUTTON = 4;
const state = { axes: [0, 0, 0, 0], held: new Set<number>() };
const gamepad = (): PadSnapshot => ({ axes: state.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: state.held.has(i) })) });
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
  setPadOverrides({});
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

  it('with assist on the right stick stays the assist flick and Tag stays Tag 1', () => {
    const agent = make(true);
    press([1, 0], TAG_BUTTON);
    const cmd = agent.observe(three);
    expect(cmd & TAGS).toBe(Cmd.swap1);
    expect(cmd & Cmd.assist).toBe(Cmd.assist);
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
