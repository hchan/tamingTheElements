/** The edges of the Trap refusal wait, on a hand-held view (real fights: scenes/trap-refusal.dom.test.ts). */
import { RoundPhase, SwapBlock, TRAP_VIEW_STRIDE, type RenderActionBar, type RenderArcade } from '@core/index';
import { beforeEach, describe, expect, it } from 'vitest';
import { TRAP_ANSWER_TICKS, TrapPresses } from './trap-refusal';

type Team = 0 | 1;
const NOW = 1000;
const EARTH_STAGE = 3;
const world = { tick: NOW, phase: RoundPhase.fight as number, active: [0, 1], block: [0, 0], stage: 0, patches: 0, traps: [] as number[] };
const bar = { tick: NOW, readyTick: 0, count: 0, max: 2, present: true };

const arcade = {
  get gameTick() { return world.tick; },
  get phase() { return world.phase; },
  get stage() { return world.stage; },
  get patchCount() { return world.patches; },
  get traps() { return world.traps; },
  active: (t: Team) => world.active[t],
  swapBlock: (t: Team) => world.block[t],
  heroId: () => 'fiara',
} as unknown as RenderArcade;
const actionBar = (): RenderActionBar => ({ tick: bar.tick, trap: bar.present ? { readyTick: bar.readyTick, count: bar.count, max: bar.max } : undefined }) as unknown as RenderActionBar;

let presses: TrapPresses;
const watch = (team: Team = 0): void => { presses.watch(arcade, actionBar(), team); };
const due = (team: Team = 0, delay = 0): string | undefined => presses.due(arcade, team, actionBar, delay);
const pass = (ticks = TRAP_ANSWER_TICKS + 1): void => { world.tick += ticks; bar.tick += ticks; };
/** A trap view with its second slot taken. */
const aTrap = (): number[] => Array.from({ length: 2 * TRAP_VIEW_STRIDE }, (_, i) => (i === TRAP_VIEW_STRIDE ? 1 : 0));

beforeEach(() => {
  presses = new TrapPresses();
  Object.assign(world, { tick: NOW, phase: RoundPhase.fight, active: [0, 1], block: [0, 0], stage: 0, patches: 0, traps: [] });
  Object.assign(bar, { tick: NOW, readyTick: 0, count: 0, max: 2, present: true });
});

describe('TrapPresses', () => {
  it('answers only after the sim has had its ticks, and once', () => {
    bar.readyTick = NOW + 500;
    watch();
    pass(TRAP_ANSWER_TICKS);
    expect(due()).toBeUndefined();
    pass(1);
    expect(due()).toMatch(/ ready in \d+s$/);
    expect(due()).toBeUndefined();
  });

  it.each([
    ['the hero is tagged out or down', () => { world.active[0] = 2; }],
    ['the round ends', () => { world.phase = RoundPhase.intro; }],
    ['the trap is planted', () => { bar.readyTick = NOW + 500; }],
    ['the hero has no Trap box', () => { bar.present = false; }],
  ])('drops the press for good when %s', (_name, change) => {
    world.traps = aTrap();
    watch();
    change();
    expect(due()).toBeUndefined();
    Object.assign(world, { phase: RoundPhase.fight, active: [0, 1] });
    Object.assign(bar, { present: true, readyTick: 0 });
    pass();
    expect(due()).toBeUndefined();
  });

  it('drops a forgotten press, and watches nothing without a Trap box', () => {
    world.traps = aTrap();
    watch();
    presses.forget(0);
    bar.present = false;
    watch(1);
    bar.present = true;
    pass();
    expect([due(0), due(1)]).toEqual([undefined, undefined]);
  });

  it('keeps each team its own press', () => {
    world.traps = aTrap();
    watch(1);
    pass();
    expect(due(0)).toBeUndefined();
    expect(due(1)).toBe('Too close to another trap');
  });

  it('says the cap is full when the team filled it while the press waited', () => {
    watch();
    bar.count = 2;
    pass();
    expect(due()).toMatch(/full: your team has 2 traps out$/);
  });

  it('names no spot reason with nothing in the way', () => {
    watch();
    pass();
    expect(due()).toBeUndefined();
  });

  it.each([
    ['rock alone', EARTH_STAGE, 1, false, "Can't set a trap on rock"],
    ['rock and a trap', EARTH_STAGE, 1, true, 'No room for a trap here'],
    ['an Earth stage with no rocks', EARTH_STAGE, 0, true, 'Too close to another trap'],
    ['another stage with patches', 1, 1, false, undefined],
  ])('reads the spot: %s', (_name, stage, patches, trapped, line) => {
    Object.assign(world, { stage, patches, traps: trapped ? aTrap() : [] });
    watch();
    pass();
    expect(due()).toBe(line);
  });

  it.each([SwapBlock.busy, SwapBlock.stun])('blames no spot for a hero held for a moment of the wait (block %i)', (block) => {
    world.traps = aTrap();
    watch();
    world.block[0] = block;
    pass(1);
    expect(due()).toBeUndefined();
    world.block[0] = 0;
    pass();
    expect(due()).toBeUndefined();
  });

  it('answers a press made free while one lost to a stun still waits', () => {
    world.traps = aTrap();
    world.block[0] = SwapBlock.stun;
    watch();
    pass(1);
    due();
    world.block[0] = 0;
    pass(8);
    watch();
    pass();
    expect(due()).toBe('Too close to another trap');
  });

  it('keeps the first wait for presses mashed while still stunned', () => {
    bar.readyTick = NOW + 500;
    world.block[0] = SwapBlock.stun;
    watch();
    pass(TRAP_ANSWER_TICKS);
    due();
    watch();
    pass(1);
    expect(due()).toMatch(/ ready in \d+s$/);
  });

  it('waits the online input delay as well', () => {
    world.traps = aTrap();
    watch();
    pass(TRAP_ANSWER_TICKS + 4);
    expect(due(0, 4)).toBeUndefined();
    pass(1);
    expect(due(0, 4)).toBe('Too close to another trap');
  });

  it('waits while the game clock stands still, as in a pause or hit-stop', () => {
    world.traps = aTrap();
    watch();
    for (let i = 0; i < 100; i++) expect(due()).toBeUndefined();
    pass();
    expect(due()).toBe('Too close to another trap');
  });
});
