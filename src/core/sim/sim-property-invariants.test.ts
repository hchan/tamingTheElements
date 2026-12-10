import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { collectCommands, type Agent } from '../agents/agent';
import { RandomBot } from '../agents/random-bot';
import { Cmd, inputMaskFor } from './commands';
import { createMatch, type MatchSetup } from './match';
import {
  ARCADE_E,
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ARCADE_WORLD_BASE,
  ArcadeE,
  ArcadeT,
  ArcadeW,
  EntityFlag,
  EntityKind,
  MAX_ENTITIES,
  TEAM_COUNT,
  World,
} from './state';
import { ABILITY_DEFS } from './systems/projectile';
import { hasEnded } from './systems/end';
import { step } from './step';
import { SwapBlock, swapAllowed } from './systems/swap';
import { isFrozen, now } from './clock';
import { aabbOverlap } from '../math/aabb';
import { chargeTick, dashTick } from './systems/arcade/stun';
import { controlledId } from './systems/movement';
import {
  KO_ENTRANCE_INVULN_TICKS,
  METER_MAX,
  RoundPhase,
  TAG_COOLDOWN_TICKS,
  TAG_INVULN_TICKS,
} from '../data/arcade';
import { chargedWeather, skipIntro } from './systems/arcade/round-testkit';
import { sizeOfDef, sizeWidthPx } from '../data/size';
import { SimEventKind } from './events';
import type { SimWorld } from './world';
import {
  RUNS,
  MAX_TICKS,
  FC,
  setupArb,
  cmdArb,
  cmdsArb,
  stickyArb,
  inputsArb,
  bufferedCasts,
  runInputs,
} from './sim-property-kit';
import { checkInvariants } from './sim-property-checks';
describe('sim properties: invariants', () => {
  it('hold under arbitrary command streams', () => {
    fc.assert(
      fc.property(setupArb, inputsArb, (setup, inputs) => {
        runInputs(setup, inputs);
      }),
      FC,
    );
  });

  it('hold under random bots, and the match end is emitted at most once', () => {
    fc.assert(
      fc.property(setupArb, (setup) => {
        const world = createMatch(setup);
        const bots: readonly [Agent, Agent] = [new RandomBot('r0'), new RandomBot('r1')];
        let ended = 0;
        for (let t = 0; t < MAX_TICKS; t++) {
          const tick = world.state.world[World.tick] ?? 0;
          const wasFrozen = isFrozen(world.state);
          const ev = step(world, collectCommands(world, bots));
          checkInvariants(world, tick, ev, wasFrozen);
          ended += ev.filter((e) => e.kind === 30).length;
        }
        expect(ended).toBe(hasEnded(world.state) ? 1 : 0);
      }),
      FC,
    );
  });

  it('Arcade fighters never stay overlapped for long (push-apart, dash and charge excluded)', () => {
    const LIMIT = 120;
    fc.assert(
      fc.property(setupArb, (setup) => {
        const world = createMatch({ ...setup, flags: { ...setup.flags, rulesetArcade: true } });
        const bots: readonly [Agent, Agent] = [new RandomBot('r0'), new RandomBot('r1')];
        let run = 0;
        for (let t = 0; t < MAX_TICKS; t++) {
          step(world, collectCommands(world, bots));
          const s = world.state;
          const a = controlledId(world, 0);
          const b = controlledId(world, 1);
          const box = (id: number) => ({ x: s.x[id] ?? 0, y: s.y[id] ?? 0, w: s.w[id] ?? 0, h: s.h[id] ?? 0 });
          const busy = a < 0 || b < 0 || [a, b].some((id) => dashTick(s, id) > 0 || chargeTick(s, id) > 0);
          run = !busy && aabbOverlap(box(a), box(b)) ? run + 1 : 0;
          expect(run).toBeLessThan(LIMIT);
        }
      }),
      FC,
    );
  });

  it('never gets stuck: after the match ends, stepping stays finite and silent', () => {
    fc.assert(
      fc.property(setupArb, stickyArb, (setup, inputs) => {
        const { world } = runInputs(setup, inputs);
        if (!hasEnded(world.state)) return;
        for (let i = 0; i < 10; i++) {
          const tick = world.state.world[World.tick] ?? 0;
          const wasFrozen = isFrozen(world.state);
          const ev = step(world, [0, 0]);
          checkInvariants(world, tick, ev, wasFrozen);
          expect(ev.some((e) => e.kind === 30)).toBe(false);
        }
      }),
      FC,
    );
  });

  it('hold in Arcade with full hyper meters: supers start, freeze, run and end exactly once each', () => {
    let supers = 0;
    const full = (w: SimWorld): void => {
      for (let t = 0; t < TEAM_COUNT; t++)
        w.state.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.meter] = METER_MAX;
    };
    fc.assert(
      fc.property(setupArb, inputsArb, (setup, inputs) => {
        const arcade = { ...setup, flags: { ...setup.flags, rulesetArcade: true } };
        const { world, events } = runInputs(arcade, inputs, true, full);
        const all = events.flat();
        const started = all.filter((e) => e.kind === SimEventKind.superStarted).length;
        const live = [0, 1].filter(
          (t) =>
            (world.state.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.superState] ?? 0) !== 0,
        );
        expect(all.filter((e) => e.kind === SimEventKind.superEnded).length).toBe(
          started - live.length,
        );
        supers += started;
      }),
      FC,
    );
    expect(supers).toBeGreaterThan(0);
  });

  it('hold in Arcade with weather presses: weathers start, and each ends at most once per start', () => {
    let casts = 0;
    fc.assert(
      fc.property(setupArb, inputsArb, (setup, inputs) => {
        const arcade = { ...setup, flags: { ...setup.flags, rulesetArcade: true } };
        // Into the fight at once, so the intro does not eat short input streams.
        const { events } = runInputs(arcade, inputs, true, (w) => chargedWeather(skipIntro(w)));
        const all = events.flat();
        const started = all.filter(
          (e) => e.kind === SimEventKind.weatherChanged && e['prev'] === 0,
        ).length;
        expect(all.filter((e) => e.kind === SimEventKind.weatherEnded).length).toBeLessThanOrEqual(
          started,
        );
        casts += started;
      }),
      FC,
    );
    expect(casts).toBeGreaterThan(0);
  });

  it('hold in Arcade tag teams: each tag enters at the outgoing spot, invulnerable, and manual tags are 150 apart', () => {
    let tags = 0;
    let blocked = 0;
    const VISIBLE =
      SwapBlock.wait |
      SwapBlock.cooldown |
      SwapBlock.noActive |
      SwapBlock.frozen |
      SwapBlock.stun |
      SwapBlock.noTarget;
    const duo = (r: MatchSetup['p1']): MatchSetup['p1'] => (r.length > 1 ? r : [...r, ...r]);
    fc.assert(
      fc.property(setupArb, inputsArb, (setup, inputs) => {
        const arcade = {
          ...setup,
          flags: { ...setup.flags, rulesetArcade: true },
          p1: duo(setup.p1),
          p2: duo(setup.p2),
        };
        const w = skipIntro(createMatch(arcade));
        const s = w.state;
        const last = [-TAG_COOLDOWN_TICKS, -TAG_COOLDOWN_TICKS];
        for (const [a, b] of inputs) {
          const tick = s.world[World.tick] ?? 0;
          const wasFrozen = isFrozen(s);
          const g = now(s);
          const pre = [a, b].map((c, team) => {
            const m = c & ~(Cmd.elemental | Cmd.cleanse);
            const slot = (m & Cmd.swap1) !== 0 ? 0 : (m & Cmd.swap2) !== 0 ? 1 : -1;
            return slot < 0 ? 0 : swapAllowed(w, team, slot) & VISIBLE;
          });
          const ev = step(w, [a, b]);
          checkInvariants(w, tick, ev, wasFrozen);
          const fail = (m: string): never => {
            throw new Error(`tick ${String(tick)}: ${m}`);
          };
          for (const e of ev) {
            if (e.kind !== SimEventKind.swapped) continue;
            const from = e['from'] ?? -1;
            const team = e['team'] ?? -1;
            // The KO auto-swap also emits `swapped`; its outgoing hero is dead.
            if ((pre[team] ?? 0) !== 0 && ((s.flags[from] ?? 0) & EntityFlag.dead) === 0)
              fail(`manual tag despite SwapBlock bits ${String(pre[team])}`);
          }
          if (pre.some((p) => p !== 0)) blocked++;
          if (ev.some((e) => e.kind === SimEventKind.roundStarted)) last.fill(-TAG_COOLDOWN_TICKS);
          for (const e of ev) {
            if (e.kind !== SimEventKind.tagIn) continue;
            tags++;
            const [from, to, team] = [e['from'] ?? -1, e['to'] ?? -1, e['team'] ?? -1];
            const ko = ((s.flags[from] ?? 0) & EntityFlag.dead) !== 0;
            const cx = (i: number, px: number): number =>
              px + sizeWidthPx(sizeOfDef(s.defId[i] ?? 0)) / 2;
            if (
              cx(to, s.px[to] ?? 0) !== cx(from, s.x[from] ?? 0) &&
              sizeOfDef(s.defId[to] ?? 0) === sizeOfDef(s.defId[from] ?? 0)
            )
              fail(`tag ${String(to)} not at ${String(from)}'s spot`);
            if (
              (s.arcade[to * ARCADE_E + ArcadeE.invulnUntil] ?? 0) <
              g + (ko ? KO_ENTRANCE_INVULN_TICKS : TAG_INVULN_TICKS)
            )
              fail(`tag ${String(to)} not invulnerable`);
            if (!ko && g - (last[team] ?? 0) < TAG_COOLDOWN_TICKS)
              fail(`tag ${String(g - (last[team] ?? 0))} after the last`);
            if (!ev.some((x) => x.kind === SimEventKind.swapped && x['to'] === to))
              fail('tagIn without swapped');
            last[team] = g;
          }
        }
      }),
      FC,
    );
    expect(tags).toBeGreaterThan(0);
    expect(blocked).toBeGreaterThan(0);
  });

  it('hold in Arcade with diagonal input: shots and melee go along the 8-way aim', () => {
    let diagonal = 0;
    const diag = fc.constantFrom(
      Cmd.up | Cmd.right,
      Cmd.up | Cmd.left,
      Cmd.down | Cmd.left,
      Cmd.down | Cmd.right,
    );
    const fire = fc.constantFrom(0, Cmd.primary, Cmd.secondary);
    const aimed = fc
      .array(fc.tuple(fc.integer({ min: 1, max: 30 }), diag, fire, cmdArb), {
        minLength: 1,
        maxLength: 12,
      })
      .map((runs) =>
        runs.flatMap(([n, d, f, b]) =>
          Array.from({ length: n }, (_, k): [number, number] => [k === 0 ? d : d | f, b]),
        ),
      );
    fc.assert(
      fc.property(setupArb, aimed, (setup, inputs) => {
        const arcade = { ...setup, flags: { ...setup.flags, rulesetArcade: true } };
        // checkAim runs on every step; at the end, count the live aimed (non-omni) diagonal casts for coverage.
        const s = runInputs(arcade, inputs).world.state;
        for (let i = 0; i < MAX_ENTITIES; i++) {
          const k = s.kind[i];
          if (
            (k !== EntityKind.projectile && k !== EntityKind.melee) ||
            ((s.dir[i] ?? 0) & 1) === 0
          )
            continue;
          if (
            ((s.flags[i] ?? 0) & EntityFlag.alive) !== 0 &&
            ABILITY_DEFS[s.defId[i] ?? 0]?.kind !== 'omni'
          )
            diagonal++;
        }
      }),
      FC,
    );
    expect(diagonal).toBeGreaterThan(0);
  });

  it('hold in Arcade across rounds: legal phase order, best of 3, one matchEnded, half-speed KO slow motion', () => {
    const NEXT: Readonly<Record<number, readonly number[]>> = {
      [RoundPhase.intro]: [RoundPhase.fight],
      [RoundPhase.fight]: [RoundPhase.ko, RoundPhase.roundEnd],
      [RoundPhase.ko]: [RoundPhase.roundEnd],
      [RoundPhase.roundEnd]: [RoundPhase.intro, RoundPhase.over],
      [RoundPhase.over]: [],
    };
    let ended = 0;
    // Low HP so KOs come fast; random bots on both sides; long enough for a whole best of 3.
    const frail = fc.integer({ min: 1, max: 30 });
    fc.assert(
      fc.property(setupArb, frail, (setup, hp) => {
        const world = createMatch({ ...setup, flags: { ...setup.flags, rulesetArcade: true } });
        const s = world.state;
        for (let i = 0; i < MAX_ENTITIES; i++)
          if (s.kind[i] === EntityKind.character) s.maxHp[i] = s.hp[i] = s.restCap[i] = hp;
        const bots: readonly [Agent, Agent] = [new RandomBot('r0'), new RandomBot('r1')];
        let phase: number = RoundPhase.intro;
        let matchEnds = 0;
        let gameAtKo = -1;
        for (let t = 0; t < 2500; t++) {
          const tick = s.world[World.tick] ?? 0;
          const wasFrozen = isFrozen(s);
          const game = now(s);
          const ev = step(world, collectCommands(world, bots));
          checkInvariants(world, tick, ev, wasFrozen);
          if (now(s) - game > 1) throw new Error('game clock jumped');
          const next = s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] ?? 0;
          if (next !== phase && !(NEXT[phase] ?? []).includes(next))
            throw new Error(`phase ${String(phase)} -> ${String(next)}`);
          // The KO phase: 30 frozen ticks, 60 at half speed, 60 at full speed (from the KO tick to roundEnded: 150 W.ticks,
          // 90 game ticks). A KO from a super freeze still pending can only stretch the frozen part.
          if (ev.some((e) => e.kind === SimEventKind.ko)) gameAtKo = now(s);
          if (
            ev.some((e) => e.kind === SimEventKind.roundEnded) &&
            phase === RoundPhase.ko &&
            now(s) - gameAtKo !== 90
          )
            throw new Error(`KO phase lasted ${String(now(s) - gameAtKo)} game ticks`);
          phase = next;
          matchEnds += ev.filter((e) => e.kind === SimEventKind.matchEnded).length;
        }
        if (matchEnds !== (hasEnded(s) ? 1 : 0)) throw new Error('matchEnded count');
        ended += matchEnds;
      }),
      // Heavy (2500 ticks with invariants every tick): fewer PR runs so the instrumented coverage job stays inside the timeout.
      { ...FC, numRuns: RUNS > 100 ? RUNS : 12 },
    );
    expect(ended).toBeGreaterThan(0);
    // Explicit generous timeout: same 12 runs x 2500 ticks, stretches 10x+ under load 100+; it only guards against hangs.
  }, 900_000);

  it('hold in Arcade with tapped buttons: a buffered cast uses one fresh press, once; Classic never buffers', () => {
    let buffered = 0;
    const press = fc.constantFrom(
      0,
      Cmd.primary,
      Cmd.secondary,
      Cmd.primary | Cmd.secondary,
      Cmd.super,
    );
    const taps = fc
      .array(fc.tuple(fc.integer({ min: 1, max: 12 }), press, cmdArb), {
        minLength: 1,
        maxLength: 40,
      })
      .map((runs) =>
        runs.flatMap(([n, f, b]) =>
          Array.from({ length: n }, (_, k): [number, number] => [k === 0 ? f : 0, b]),
        ),
      );
    fc.assert(
      fc.property(
        setupArb,
        taps,
        fc.integer({ min: 0, max: METER_MAX }),
        (setup, inputs, meter) => {
          const arcade = { ...setup, flags: { ...setup.flags, rulesetArcade: true } };
          buffered += bufferedCasts(arcade, inputs);
          expect(
            bufferedCasts({ ...setup, flags: { ...setup.flags, rulesetArcade: false } }, inputs),
          ).toBe(0);
          // The invariants hold too, with meter for chords.
          runInputs(arcade, inputs, true, (w) => {
            w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = meter;
          });
        },
      ),
      FC,
    );
    expect(buffered).toBeGreaterThan(0);
  });

  it('ignores command bits outside the ruleset input mask', () => {
    fc.assert(
      fc.property(setupArb, cmdsArb, (setup, inputs) => {
        const m = inputMaskFor(setup.flags);
        const masked = inputs.map(([a, b]): [number, number] => [a & m, b & m]);
        expect(runInputs(setup, inputs, false).hashes).toEqual(
          runInputs(setup, masked, false).hashes,
        );
      }),
      FC,
    );
  });
});
