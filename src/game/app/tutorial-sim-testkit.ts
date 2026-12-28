import { Cmd, createMatch, createRenderView, METER_BAR, SimEventKind, step as simStep, type CharacterId, type Command, type RenderCharacter, type SimWorld } from '@core/index';
import { EventFx } from '../fx/event-fx';
import { arcadeBarOf, buildSlots, type ActionSlot } from '../hud/action-bar';
import { advanceDrill, heroDrillScene, heroDrillSteps } from './hero-drill-steps';
import { barWatcher, parseSimEvent, SIM_EVENT, slotIndex } from './tutorial';
import { tutorialLaunch } from './tutorial-setup';
import { advance, initialProgress, tutorialSteps, type TutorialEvent, type TutorialProgress, type TutorialStep } from './tutorial-steps';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';

/**
 * A headless player for the lessons and hero drills: the real launch, sim, event bridge, action bar and lesson rule, wired as
 * `tutorial.ts` wires them (restart on a new scene or a finished match, progress kept). The player does only what a card says:
 * walks, faces the foe and presses the named box; no cheats, no placing, no filled meters.
 */

/** Gaps (px between the two boxes) a player tries in turn when nothing happened. */
const GAPS = [160, 40, 300, 0, 500] as const;
/** The screen reads the action bar every 100 ms (`RING_POLL_MS` in tutorial.ts), five ticks, and once after each event. */
const POLL_TICKS = 5;

type View = ReturnType<typeof createRenderView>;

const slotsOf = (view: View): ActionSlot[] => {
  const bar = view.actionBar(0);
  const ar = view.arcade();
  return bar && ar ? buildSlots(bar, undefined, arcadeBarOf(ar, 0, false)) : [];
};

const fighterOf = (view: View, team: number): RenderCharacter => {
  let found: RenderCharacter | undefined;
  view.forEachCharacter((c) => {
    if (c.team === team) found = { ...c };
  });
  if (!found) throw new Error('no fighter');
  return found;
};

/** The stage's terrain patches (on earth, its rocks). */
const patchesOf = (view: View): { x: number; y: number; w: number; h: number }[] => {
  const ar = view.arcade();
  return Array.from({ length: ar?.patchCount ?? 0 }, (_, k) => {
    const [x = 0, y = 0, w = 0, h = 0] = ar?.patches.slice(k * 4, k * 4 + 4) ?? [];
    return { x, y, w, h };
  });
};

export function practice(drill?: CharacterId, seed = 7) {
  const steps: readonly TutorialStep[] = drill ? heroDrillSteps(drill) : tutorialSteps(DEFAULT_BINDINGS);
  const seenOnBar = barWatcher();
  let progress: TutorialProgress = initialProgress();
  let world: SimWorld, view: View, fx: EventFx, launch: ReturnType<typeof tutorialLaunch>;
  let restart = false;
  let ticks = 0;

  const boot = (): void => {
    const scene = drill ? heroDrillScene(drill) : (steps[progress.index]?.scene ?? 'fire');
    launch = tutorialLaunch(seed, scene, { onResult: () => undefined, onWalk: () => { if (!drill && !progress.walked) feed({ kind: 'walk' }); } });
    world = createMatch(launch.setup);
    view = createRenderView(world);
    fx = new EventFx(new Proxy({}, { get: () => () => undefined }) as never, { arcade: true, reducedMotion: () => true });
    restart = false;
  };

  const feed = (ev: TutorialEvent): void => {
    const before = steps[progress.index]?.scene;
    progress = drill ? advanceDrill(progress, drill, steps, ev) : advance(progress, ev);
    const after = steps[progress.index]?.scene;
    if (after !== undefined && after !== before) restart = true;
    else readBar();
  };
  const onSim = (e: Event): void => {
    const ev = parseSimEvent(e);
    if (ev) feed(ev);
  };

  const slots = (): ActionSlot[] => slotsOf(view);

  /** What `tutorial.ts` reads off the action bar. */
  function readBar(): void {
    const s = steps[progress.index];
    const seen = s ? seenOnBar(s, progress.index, slots()) : undefined;
    if (seen) feed(seen);
  }

  const tick = (cmd: Command = 0): void => {
    // The screen has been torn down: whatever the player was doing stops until the new fight is past its intro (settle).
    if (restart) return;
    launch.onCommands?.([cmd, 0]);
    window.addEventListener(SIM_EVENT, onSim);
    const events = simStep(world, [cmd, 0]);
    fx.consume(events);
    window.removeEventListener(SIM_EVENT, onSim);
    if (++ticks % POLL_TICKS === 0) readBar();
    if (events.some((e) => e.kind === SimEventKind.matchEnded) && progress.index < steps.length) restart = true;
  };
  const hold = (cmd: Command, ticks: number): void => {
    for (let t = 0; t < ticks; t++) tick(cmd);
  };

  const fighter = (team: number): RenderCharacter => fighterOf(view, team);

  const cx = (c: RenderCharacter): number => c.x + c.w / 2;
  const cy = (c: RenderCharacter): number => c.y + c.h / 2;

  /** Walks the hero's centre to (x, y), giving up after `limit` ticks. */
  const walkTo = (x: number, y: number, limit = 600): void => {
    for (let t = 0; t < limit; t++) {
      const me = fighter(0);
      const dx = x - cx(me);
      const dy = y - cy(me);
      if (Math.abs(dx) <= 6 && Math.abs(dy) <= 6) return;
      tick((dx > 6 ? Cmd.right : dx < -6 ? Cmd.left : 0) | (dy > 6 ? Cmd.down : dy < -6 ? Cmd.up : 0));
    }
  };

  /** Stands `gap` px from the foe on its row (the side the hero is on), then faces it. */
  const approach = (gap: number): void => {
    const foe = fighter(1);
    const me = fighter(0);
    const side = cx(me) <= cx(foe) ? -1 : 1;
    walkTo(cx(foe) + side * ((foe.w + me.w) / 2 + gap), cy(foe));
    tick(side < 0 ? Cmd.right : Cmd.left);
  };

  /** One key press, then long enough for it to land. */
  const press = (cmd: Command, wait = 120): void => {
    hold(cmd, 4);
    hold(0, wait);
  };

  const ringed = (): ActionSlot | undefined => {
    const target = steps[progress.index]?.target;
    const list = slots();
    return target ? list[slotIndex(list, target)] : undefined;
  };

  const patches = (): ReturnType<typeof patchesOf> => patchesOf(view);
  const patch = (): { x: number; y: number; w: number; h: number } => {
    const first = patches()[0];
    if (!first) throw new Error('no patch');
    return first;
  };
  const walkOntoPatch = (): void => {
    const p = patch();
    walkTo(p.x + p.w / 2, p.y + p.h / 2);
    hold(0, 30);
  };

  boot();
  hold(0, 160); // round intro

  return {
    steps,
    index: () => progress.index,
    step: () => steps[progress.index],
    slots,
    ringed,
    tick,
    /** Moves past a step the player cannot finish, on that next step's own fight. */
    skip: (): void => {
      progress = { ...progress, index: progress.index + 1, hits: 0, onPatch: false, walked: false };
      if (steps[progress.index]) {
        boot();
        hold(0, 160);
      }
    },
    hold,
    press,
    approach,
    walkTo,
    walkOntoPatch,
    patches,
    patch,
    fighter,
    /** A restarted or new battle: past its round intro before the player acts. */
    settle: (): void => {
      if (restart) {
        boot();
        hold(0, 160);
      }
    },
    meterFull: () => (view.arcade()?.meter[0] ?? 0) >= METER_BAR,
    weatherCharge: () => view.arcade()?.weatherCharge[0] ?? 0,
  };
}

export type Practice = ReturnType<typeof practice>;

/** Repeats `attempt` (at each gap in turn) until the current step is done; false when `tries` attempts were not enough. */
function until(p: Practice, attempt: (gap: number) => void, tries: number): boolean {
  const at = p.index();
  for (let n = 0; n < tries && p.index() === at; n++) {
    p.settle();
    attempt(GAPS[Math.floor(n / 4) % GAPS.length] ?? 0);
  }
  const done = p.index() > at;
  p.settle();
  return done;
}

/** Does what the current card says; false when the step did not finish. */
export function followCard(p: Practice): boolean {
  const s = p.step();
  if (!s) return true;
  const at = (cmd: Command) => (gap: number): void => {
    p.approach(gap);
    p.press(cmd);
  };
  const ringCmd = (): Command => p.ringed()?.cmd ?? 0;
  switch (s.id) {
    case 'attack':
      // A hero drill: the box's own tip may want the foe near or far, which the gaps cover. A heal or boost is simply used.
      return until(p, at(ringCmd()), 40);
    case 'ability':
      return until(p, at(s.target?.kind === 'trap' ? Cmd.trap : ringCmd()), 40);
    case 'super': {
      // "Landing hits fill the Super bar": both attack boxes and the trap, then Super once the bar is full enough.
      let n = 0;
      return until(
        p,
        (gap) => {
          n++;
          p.approach(gap);
          p.press(p.meterFull() ? Cmd.super : ([Cmd.primary, Cmd.secondary, Cmd.trap][n % 3] ?? Cmd.primary), 60);
        },
        400,
      );
    }
    case 'element':
      return until(p, at(Cmd.secondary), 40);
    case 'weather': {
      // "Casting attacks fills the Weather bar. When the Weather slot lights up, press it."
      return until(
        p,
        () => {
          p.approach(160);
          p.press(p.weatherCharge() >= 1000 ? Cmd.weather : Cmd.secondary, 32);
        },
        300,
      );
    }
    case 'cleanse':
      return until(p, () => { p.press(Cmd.cleanse); }, 3);
    case 'guard':
      return until(p, () => { p.hold(Cmd.guard, 40); }, 3);
    case 'patchFire':
      return until(
        p,
        () => {
          p.walkOntoPatch();
          p.press(Cmd.secondary);
        },
        12,
      );
    case 'patchWater':
    case 'patchAir':
      return until(p, () => { p.walkOntoPatch(); }, 3);
    case 'patchEarth': {
      // "Fire an attack into a rock": stand beside a rock (another one when the way is blocked), face it and fire.
      let n = 0;
      return until(
        p,
        () => {
          const rocks = p.patches();
          const r = rocks[n % rocks.length];
          const left = n++ % (rocks.length * 2) < rocks.length;
          if (!r) return;
          p.walkTo(left ? r.x - 90 : r.x + r.w + 90, r.y + r.h / 2);
          const dir = left ? Cmd.right : Cmd.left;
          p.hold(dir, 1);
          p.press(dir | Cmd.secondary);
        },
        16,
      );
    }
  }
}
