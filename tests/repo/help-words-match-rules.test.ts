/**
 * Help, hero panel and tooltip words against the sim as shipped. Each case runs the real rule (or reads the real data
 * constant) and then checks the sentence the player reads about it.
 */
import { describe, expect, it } from 'vitest';
import { SHELL_HP, SNAG_FIRE_ABILITIES, SNAG_ROOT_TICKS, TRAP_ARM_TICKS, TRAP_BOX_PX, METER_BARS } from '../../src/core/data/arcade';
import { CHARACTERS } from '../../src/core/data/characters';
import { abilityId, characterId } from '../../src/core/data/ids';
import { sizeOfSlug } from '../../src/core/data/size';
import { ABILITY_NAMES, RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION } from '../../src/core/data/text-ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { now } from '../../src/core/sim/clock';
import { Cmd, type Command } from '../../src/core/sim/commands';
import { SimEventKind } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, EntityKind, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { snagRootTicks } from '../../src/core/sim/systems/arcade/snag';
import { isGuarding } from '../../src/core/sim/systems/arcade/stun';
import type { SimWorld } from '../../src/core/sim/world';
import { COMMON_EFFECT } from '../../src/game/platform/ability-text';
import { FREEZE_TEXT, ROOT_BLOCKS, SNAG_WORDS } from '../../src/game/platform/cleanse-info';
import { statusWordCards } from '../../src/ui/screens/guide-data';
import { LESSONS, lessons } from '../../src/ui/screens/help-guide';
import { SIGNATURE_TRAP_COUNTERPLAY } from '../../src/ui/screens/signature-traps';

const shell = (s: SimWorld['state'], f: number): number => s.arcade[ARCADE_WORLD_BASE + TRAP_TABLE + 0 * TRAP_STRIDE + f] ?? 0;
const words = (hero: string): string => SIGNATURE_TRAP_COUNTERPLAY[hero] ?? '';

/** A real match on bare ground: team 0 is `p1`, team 1 is `p2`, far apart and both with plenty of life. */
function duel(p1: string, p2 = 'fiara'): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId(p2), xp: 1 }],
  }));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.x[1] = 900; s.y[1] = 300;
  s.hp[0] = 10_000; s.hp[1] = 10_000;
  return world;
}

/** Team 0 presses Trap and waits until it is armed, the foe holding `foeCmd` well away from it. */
function plantAndArm(world: SimWorld, foeCmd: Command = 0): void {
  step(world, [Cmd.trap, foeCmd]);
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(world, [0, foeCmd]);
}

/** One tick with the foe standing on the first trap. */
function stand(world: SimWorld, foeCmd: Command): void {
  const s = world.state;
  s.x[1] = shell(s, TrapF.x); s.y[1] = shell(s, TrapF.y);
  step(world, [0, foeCmd]);
}

describe('signature trap advice', () => {
  it('Curomo: holding Guard stops the latch, and the words say so', () => {
    const w = duel('curomo');
    plantAndArm(w, Cmd.guard);
    for (let i = 0; i < 20 && shell(w.state, TrapF.armAt) >= 0; i++) stand(w, Cmd.guard);
    expect(isGuarding(w.state, 1)).toBe(true);
    expect(shell(w.state, TrapF.armAt)).toBeGreaterThanOrEqual(0); // never latched (SIM_VERSION 191)
    expect(words('curomo')).toContain('Guard stops it latching on');
  });

  it('Lavax: the pool does not drip on a foe who holds Guard, and the words say so', () => {
    const lifeAfter = (stay: boolean): number => {
      const w = duel('lavax');
      plantAndArm(w, Cmd.guard);
      stand(w, Cmd.guard); // erupts
      for (let i = 0; i < 100; i++) {
        if (stay) stand(w, Cmd.guard);
        else { w.state.x[1] = 900; step(w, [0, Cmd.guard]); }
      }
      return w.state.hp[1] ?? 0;
    };
    expect(lifeAfter(true)).toBe(lifeAfter(false)); // SIM_VERSION 191: staying in the pool costs a guarding foe nothing more
    expect(words('lavax')).toContain('stops the drip while held');
    expect(words('lavax')).toContain('step out of the pool');
  });

  it('Echo: the first ring hurts too', () => {
    const w = duel('echo');
    plantAndArm(w);
    const before = w.state.hp[1] ?? 0;
    stand(w, 0);
    expect(w.state.hp[1]).toBeLessThan(before);
    expect(words('echo')).toContain('first ring hurts too');
  });

  it('Rokcore: a melee swing through the shell leaves it whole, a shot wears it down', () => {
    const hitShell = (foe: string): number => {
      const w = duel('rokcore', foe);
      plantAndArm(w);
      const s = w.state;
      expect(shell(s, TrapF.armAt)).toBe(-SHELL_HP);
      s.x[1] = shell(s, TrapF.x) + 60; s.y[1] = shell(s, TrapF.y) + TRAP_BOX_PX / 2 - (s.h[1] ?? 0) / 2;
      step(w, [0, Cmd.secondary | Cmd.left]);
      // The attack (swing or shot) is really on the board.
      expect(s.kind.some((k) => k === EntityKind.melee || k === EntityKind.projectile)).toBe(true);
      for (let i = 0; i < 30; i++) step(w, [0, 0]);
      return shell(s, TrapF.armAt);
    };
    expect(hitShell('pax')).toBe(-SHELL_HP); // Ground Shock, all around Pax
    expect(hitShell('fiara')).toBeGreaterThan(-SHELL_HP); // Fireball
    expect(words('rokcore')).toBe(`Only shots can break it: ${String(SHELL_HP)} damage.`);
  });
});

describe('Snag, Dash and Super words', () => {
  /** Tooltip, status card and the menus' one sentence (hero panel, race rows, Help, lessons: pinned by the src/ui tests). */
  const snagTexts = (): readonly string[] => [COMMON_EFFECT.snag, statusWordCards().find((c) => c.word === 'SNAGGED')?.text ?? '', SNAG_WORDS];

  it('Snag names what really ends the rope, not fire in general', () => {
    const fireHeroes = CHARACTERS.filter((c) => c.element === 'fire');
    expect(fireHeroes.some((c) => !c.abilities.some((a) => SNAG_FIRE_ABILITIES.includes(a)))).toBe(true);
    const shots = SNAG_FIRE_ABILITIES.filter((id) => CHARACTERS.some((c) => c.abilities.some((a) => a === id)));
    expect(shots.length).toBeGreaterThan(0);
    for (const text of snagTexts()) {
      expect(text).not.toMatch(/fire and the Sun|fire burns/i);
      for (const name of ['Cleanse', 'the Sun', 'Fire Bomb', ...shots.map((id) => ABILITY_NAMES.get(abilityId(id)) ?? id)]) expect(text).toContain(name);
    }
  });

  it('Snag says the root time depends on size', () => {
    expect(snagRootTicks(sizeOfSlug('rokcore'))).toBeLessThan(SNAG_ROOT_TICKS);
    expect(snagRootTicks(sizeOfSlug('zephra'))).toBeGreaterThan(SNAG_ROOT_TICKS);
    expect(COMMON_EFFECT.snag).toContain('less on big heroes, more on small ones');
  });

  it('Dash goes the held way even against the aim', () => {
    const w = duel('fiara');
    w.state.dir[0] = 0;
    step(w, [Cmd.dash | Cmd.left, 0]);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.dashUntil]).toBeGreaterThan(0);
    expect(w.state.vx[0]).toBeLessThan(0);
    expect(COMMON_EFFECT.dash).toContain('the way you hold');
  });

  it('the Super lesson does not read as "hold the 3 key"', () => {
    const text = LESSONS.find((l) => l.title === 'Super')?.text ?? '';
    expect(text).not.toMatch(/hold \d/);
    expect(text).toContain(`hold at ${String(METER_BARS)} bars`);
  });
});

describe('Run words', () => {
  /** Team 0, stunned and with `also` done to it, presses Run: true when a run starts. */
  const breaksFree = (also: (w: SimWorld, until: number) => void): boolean => {
    const w = duel('fiara');
    const until = now(w.state) + 100;
    w.state.arcade[ArcadeE.stunUntil] = until;
    also(w, until);
    return step(w, [Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted);
  };

  it('the stun break needs Run ready and a hero who is not rooted, and the words say so', () => {
    expect(breaksFree(() => undefined)).toBe(true);
    expect(breaksFree((w, until) => { w.state.arcade[ArcadeE.runReadyAt] = until; })).toBe(false);
    expect(breaksFree((w, until) => { w.state.arcade[ArcadeE.rootUntil] = until; })).toBe(false);
    for (const text of [RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION]) expect(text).toContain('If ready and not rooted, press while stunned to break free');
  });

  it('a held Guard stops the stun break, and the Run tooltips say so', () => {
    const w = duel('fiara');
    w.state.arcade[ArcadeE.stunUntil] = now(w.state) + 100;
    expect(step(w, [Cmd.guard | Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted)).toBe(false);
    expect(step(w, [Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted)).toBe(false); // Run never let go
    step(w, [0, 0]);
    expect(step(w, [Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted)).toBe(true);
    for (const text of [RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION]) expect(text).toContain('Let go of Guard to break free.');
  });

  it('a stun during a run spends it, so no break, and the words say so', () => {
    const w = duel('fiara');
    expect(step(w, [Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted)).toBe(true);
    w.state.arcade[ArcadeE.stunUntil] = now(w.state) + 100;
    expect(step(w, [0, 0]).some((e) => e.kind === SimEventKind.runEnded)).toBe(true);
    expect(step(w, [Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted)).toBe(false);
    const help = lessons().find((l) => l.title === 'Break free')?.text;
    for (const text of [RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION, help]) expect(text).toContain('A stun mid-run spends it.');
  });

  it('a snagged hero cannot Run, and the Snag line lists Run with the other moves', () => {
    const w = duel('fiara');
    w.state.arcade[ArcadeE.rootUntil] = now(w.state) + 100;
    expect(step(w, [Cmd.run, 0]).some((e) => e.kind === SimEventKind.runStarted)).toBe(false);
    expect(SNAG_WORDS).toContain('no walking, Dash, Charge or Run.');
  });
});

describe('rooted words', () => {
  /** Team 0 (a melee hero, so Charge is one of its moves) presses `cmd`, rooted or not: what it managed to do. */
  const does = (cmd: Command, rooted: boolean): { walk: boolean; dash: boolean; charge: boolean; run: boolean } => {
    const w = duel('pax');
    if (rooted) w.state.arcade[ArcadeE.rootUntil] = now(w.state) + 100;
    const x = w.state.x[0];
    const events = step(w, [cmd, 0]);
    return {
      walk: w.state.x[0] !== x,
      dash: (w.state.arcade[ArcadeE.dashUntil] ?? 0) > 0,
      charge: (w.state.arcade[ArcadeE.chargeUntil] ?? 0) > 0,
      run: events.some((e) => e.kind === SimEventKind.runStarted),
    };
  };

  it('a root stops walking, Dash, the jump (a Dash chord), Charge and Run', () => {
    const moves = [['walk', Cmd.right], ['dash', Cmd.dash | Cmd.right], ['dash', Cmd.dash | Cmd.up | Cmd.down], ['charge', Cmd.charge], ['run', Cmd.run]] as const;
    for (const [move, cmd] of moves) {
      expect(does(cmd, false)[move], `${move} free`).toBe(true);
      expect(does(cmd, true)[move], `${move} rooted`).toBe(false);
    }
  });

  it('every line about a Snag or a Freeze names those moves, not walking alone', () => {
    expect(ROOT_BLOCKS).toBe('no walking, Dash, Charge or Run');
    const card = (word: string): string => statusWordCards(true).find((c) => c.word === word)?.text ?? '';
    for (const text of [card('SNAGGED'), card('FREEZE'), COMMON_EFFECT.snag, SNAG_WORDS, FREEZE_TEXT]) {
      expect(text).toContain(ROOT_BLOCKS);
      expect(text).not.toMatch(/cannot walk|can't walk/i);
    }
  });
});
