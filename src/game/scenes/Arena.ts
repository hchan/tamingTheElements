import { loadArenaPan } from './arena-pan-load';
import { GEMS_REGISTRY_KEY } from '../hud/gem-buff-chip';
import { LOCAL_SIDE_KEY, clearSeats, publishSeats } from '../platform/local-side';
import { CONFIRMED_FIGHT_KEY, publishConfirmedFight } from '../hud/result-count';
import { mountShakeScroll } from '../fx/camera-shake';
import type { LowLifeVignette } from '../fx/low-life-vignette';
import { lingerSession } from '../net/linger';
import type { PlayOnce } from '../net/play-once';
import { rollbackPlayOnce } from '../net/withdrawn';
import Phaser from 'phaser';
import {
  applyArenaCheat,
  applyTickCheats,
  RandomBot,
  TeamField,
  capturedRosterIndices,
  LockstepSession,
  CatchUp,
  FramePacer,
  assistView,
  collectCommands,
  createMatch,
  createRenderView,
  step,
  type Agent,
  type ArenaCheat,
  type RenderView,
  type SimEvent,
  type SimWorld,
  ROLLBACK_WINDOW,
} from '@core/index';
import type { ArenaAudio } from '../audio/arena-audio';
import type { EventFx } from '../fx/event-fx';
import type { KeyboardAgent } from '../input/keyboard-agent';
import { driverLimits } from '../net/online-tuning';
import { FixedStepDriver, battleSpeed, pauseOnHidden } from '../loop/fixed-step-driver';
import { counted } from '../platform/test-hook';
import { getUiFlags } from '../platform/flags';
import { CcDrTracker } from '../hud/cc-dr-tracker';
import { BenchSupportFeed } from '../hud/bench-support-feed';
import { ArcadeHudModel } from '../hud/arcade-hud'; import { foeChips } from '../hud/foe-tray';
import { getPrefs } from '../platform/a11y/prefs';
import { fitScene } from '../boot/viewport';
import{ type Announcer, LowHealthWatch } from '../a11y/announcer';
import { pauseOnBlur, togglePause } from './arena-pause';
import type { PauseDialog } from '../a11y/pause-dialog';
import { SwapFeedback } from './swap-feedback';
import { mountArenaInput } from './arena-input';
import type { ActionBarView } from '../hud/action-bar-view';
import type { Backdrop } from '../views/backdrop';
import type { StageAmbient } from '../fx/stage-ambient-view';
import { assistStageView, assistsStillOut } from '../views/assist-stage';
import { CLASSIC_SPRITE_SCALE, CharacterView, setBrightFloor, setFloorElement } from '../views/character-view';
import { EntityViewPool } from '../views/entity-view-pool';
import { ProjectileView } from '../views/projectile-view';
import type { MotionSmoother } from '../fx/ability-motion-view';
import { ReplayCursor } from '../replay/cursor';
import { detectMatchEnd, scheduleMatchEnd } from './arena-match-end';
import { DEMO_SETUP, buildMatchEnd, firstBackdropElement, demoMatch, effectsHeld, hasVoidFighter, syncArcadeBg, syncSuperHold } from './arena-logic';
import { HUD_SCENE, type HudData } from './Hud';
import { guardFrameListeners, runCleanups } from './arena-faults';
import { destroyArenaParts, removeProbeHook } from './arena-teardown';
import { stepOnline } from './arena-online-step';
import { installArenaProbe } from './arena-probe';
import { mountLazyViews } from './arena-lazy-views';
import { createArenaFx } from './arena-fx';
import type { StageMusic } from '../audio/stage-music-hook';
import { cameraArenaView, createSceneAudio, limitTextureBatch, mountStage, mountStageMusic } from './arena-setup';
import { announceEarlyTags, pollLowHealth } from './arena-feeds';
import { LIVE_TICK, TickPipeline } from './arena-tick-pipeline';
import { ArenaPlayback } from './arena-playback';
import { muteOnCtrlM } from './replay-mute';
import { ArenaDraw } from './arena-draw';
import type { ArenaLaunch } from './launch';
import { playSceneWipe, playStageFadeIn, playStageFadeOut } from './scene-wipe';

export const ARENA_SCENE = 'Arena';

/** Frames between low-health checks. */
const LOW_HEALTH_POLL_FRAMES = 10;

/**
 * Thin arena view: the sim steps at a fixed 50 Hz inside `update`, and every render reads the
 * RenderView facade and interpolates prev -> cur by the driver's alpha. No gameplay logic here.
 * Launched by the app flow with a `KeyboardAgent` vs the enemy agent; without launch data (`?ff=arenaDemo`)
 * it is random bot vs random bot.
 */
export class Arena extends Phaser.Scene {
  private launch: ArenaLaunch | undefined;
  private world: SimWorld | undefined;
  private view: RenderView | undefined;
  private stageView: RenderView | undefined;
  private driver: FixedStepDriver | undefined;
  private pool: EntityViewPool<CharacterView> | undefined;
  private projPool: EntityViewPool<ProjectileView> | undefined;
  private fx: EventFx | undefined;
  private arcadeHud: ArcadeHudModel | undefined;
  /**
   * Arcade only: the round announcer and timer HUD, with the defence view (two lazy chunks), fed the events of every tick
   * once they have loaded.
   */
  private rounds: ((events: readonly SimEvent[]) => void) | undefined;
  private terrain: ((events: readonly SimEvent[]) => void) | undefined;
  private poses: ((events: readonly SimEvent[]) => void) | undefined;
  /** Arcade: DR levels folded from the cc events, read by the HUD's status chips. */
  private ccDr: CcDrTracker | undefined;
  /** Arcade: bench support events from the sim, read by the Hud's bench chips. */
  private benchFeed: BenchSupportFeed | undefined;
  private ccFeed: ((events: readonly SimEvent[]) => void) | undefined;
  /** Throw/pull motion smoother (lazy chunk; undefined until it loads). Fed each sim step, read each frame. */
  private motion: MotionSmoother | undefined;
  private cleanseFx: ((events: readonly SimEvent[]) => void) | undefined;
  private gemFx: ((events: readonly SimEvent[]) => void) | undefined;
  private trapFx: ((events: readonly SimEvent[]) => void) | undefined;
  private agents: readonly [Agent | undefined, Agent | undefined] = [new RandomBot('p1'), new RandomBot('p2')];
  private actionBar: ActionBarView | undefined;
  /** Local two-player: Player 2's small mirrored readout (view only). */
  private actionBar2: ActionBarView | undefined;
  private backdrop: Backdrop | undefined; private arcadeBg: Phaser.GameObjects.Image | undefined;
  /** Per-stage ambient particles behind the fighters (view only; none under reduced motion). */
  private ambient: StageAmbient | undefined;
  private clicks: number[] = [];
  /** Arcade: the line shown when a swap press is refused (swap-feedback.ts); view only. */
  private swapNotice: SwapFeedback | undefined;
  private pauseText: Phaser.GameObjects.Text | undefined;
  private playbackCtl: ArenaPlayback | undefined;
  private keyboard: KeyboardAgent | undefined;
  private second: KeyboardAgent | undefined;
  /** Online matches only: the lockstep session that owns stepping (docs/NETCODE.md). */
  private session: LockstepSession | undefined;
  private readonly pacer = new FramePacer();
  private pacing = false;
  private readonly catchUp = new CatchUp(); // rollback only: repays stalled ticks
  private lastStepped = false;
  /** Rollback only: shows each event id once, so a corrected payload does not replay a sound or effect. */
  private playOnce: PlayOnce | undefined;
  /** The battle's sound; public so the Arcade audio layers (`audio/arcade-audio.ts`, a lazy chunk) can find it. */
  audio: ArenaAudio | undefined;
  private pauseDialog: PauseDialog | undefined;
  private announcer: Announcer | undefined;
  private readonly lowHealth = new LowHealthWatch();
  private lowLife: LowLifeVignette | undefined;
  private frames = 0;
  private cleanups: (() => void)[] = [];
  private ended = false;

  constructor() {
    super(ARENA_SCENE);
  }

  init(data?: ArenaLaunch): void {
    this.launch = data;
    this.ended = false;
  }

  /** One reduced-motion decision (the resolved pref: Settings choice, else the OS) for every scene wipe and stage fade. */
  private wipeIsReduced(): boolean {
    return getPrefs().reduceMotion;
  }

  create(): void {
    guardFrameListeners(this.pipeline.faults, this, this.scene.get(HUD_SCENE)); // before any view listens (arena-faults.ts)
    fitScene(this); limitTextureBatch(this);
    if (this.launch?.stageFade) playStageFadeIn(this.cameras.main, this.wipeIsReduced());
    else playSceneWipe(this.cameras.main, this.wipeIsReduced());
    const playback = this.launch?.playback;
    const cursor = playback ? new ReplayCursor(playback.replay) : undefined;
    // `?ff=` flags exist only in dev and test builds; the static test drops this branch from production bundles.
    const ff = (import.meta.env.DEV || import.meta.env.MODE === 'test') && getUiFlags(window.location.search).arcade;
    const dev = import.meta.env.DEV || import.meta.env.MODE === 'test';
    // `?p1=<character slug>` (dev/test only) swaps the demo hero, so visual captures can render any character's abilities.
    // `?hero=` and `?foe=` (flags.ts) pick both sides of a demo fight, so QA can test any hero.
    const uf = dev ? getUiFlags(window.location.search) : undefined;
    const hero = dev ? (uf?.hero ?? new URLSearchParams(window.location.search).get('p1')) : null;
    const plain = demoMatch(DEMO_SETUP, hero, ff, uf?.foe ?? null, uf?.cc === true);
    // `?ff=arenaDemo,arcade,summons` plants the Ember Moth in the dev demo only (a headless run can then show it).
    const demo = ff && uf?.summons ? { ...plain, flags: { ...plain.flags, withSummons: true } } : plain;
    const setup = this.launch?.setup ?? demo;
    const world = cursor?.world ?? createMatch(setup);
    this.world = world;
    const view = createRenderView(world);
    this.view = view;
    const stageView = assistStageView(view, () => assistView(world.state)); // the fighter bodies also show a called partner
    this.stageView = stageView;
    this.draw.holdLerp.reset();
    const net = this.launch?.net;
    const rollbackWindow = getUiFlags(window.location.search).lockstep ? 0 : ROLLBACK_WINDOW;
    if (rollbackWindow > 0) this.playOnce = rollbackPlayOnce(this, () => this.fx);
    this.pacing = rollbackWindow === 0;
    this.session = net && !playback ? new LockstepSession({ world, side: net.side, transport: net.input, match: net.match, rollbackWindow, ...(net.tickLimit === undefined ? {} : { tickLimit: net.tickLimit }), ...(net.timeoutTicks === undefined ? {} : { timeoutTicks: net.timeoutTicks }), ...(net.inputDelay === undefined ? {} : { inputDelay: net.inputDelay }), ...(net.batchEvery === undefined ? {} : { batchEvery: net.batchEvery }) }) : undefined;
    this.driver = new FixedStepDriver({ tick: () => {
      this.advance([undefined, undefined]);
      if (this.session && !this.pacing) this.catchUp.repay(this.lastStepped, () => { this.advance([undefined, undefined]); return this.lastStepped; });
    }, now: () => performance.now(), speed: battleSpeed({ online: net !== undefined, replay: playback !== undefined }), ...driverLimits(net !== undefined && !playback) });
    const driver = this.driver;
    const arcadeMatch = this.view.arcade() !== undefined;
    this.draw.arcadeMatch = arcadeMatch;
    this.pool = new EntityViewPool(() => new CharacterView(this, arcadeMatch ? 1 : CLASSIC_SPRITE_SCALE, arcadeMatch), (v) => { v.hide(); });
    const projPool = new EntityViewPool(() => new ProjectileView(this), (v) => { v.hide(); });
    this.projPool = projPool;
    const pool = this.pool;
    // Agents keep their own memory and random streams, so every match (scene start) gets fresh ones.
    this.agents = [new RandomBot('p1'), new RandomBot('p2')];
    const arcade = view.arcade() !== undefined;
    const hud = arcade ? new ArcadeHudModel() : undefined;
    this.arcadeHud = hud;
    this.fx = createArenaFx({ scene: this, world, view, pool, hud, arcade, held: () => effectsHeld(driver.isPaused, this.fxAges || !!this.playbackCtl?.stepped, this.ended) });

    this.mountInputAndAudio(world, view, arcade, driver, playback !== undefined);

    const stage = mountStage(this, view, arcade);
    this.backdrop = stage.backdrop;
    this.arcadeBg = stage.arcadeBg;
    this.ambient = stage.ambient;

    if (playback && cursor) {
      this.playbackCtl = new ArenaPlayback(cursor, driver, playback, this.pipeline, () => { this.ended = true; this.pipeline.faults.run('the end of the music', () => { this.music?.dispose(); }); });
      this.playbackCtl.attach();
    }
    this.installProbe(world, driver);
    this.ccDr = hud ? new CcDrTracker() : undefined;
    this.benchFeed = hud ? new BenchSupportFeed() : undefined;
    const hudData: HudData = { view: this.view, part: this.pipeline.faults.run, ...(hud ? { arcade: hud, ...(this.ccDr ? { ccDr: this.ccDr } : {}), ...(this.benchFeed ? { benchSupport: this.benchFeed } : {}), arenaView: () => cameraArenaView(this) } : {}) };
    if (hud) this.registry.set(GEMS_REGISTRY_KEY, () => this.world?.state.gems);
    this.registry.set(LOCAL_SIDE_KEY, this.localSide()); // HUD and fx modules word and tint from this side
    publishSeats(this.registry, this.launch);
    publishConfirmedFight(this.registry, setup, this.session, rollbackWindow);
    this.scene.launch(HUD_SCENE, hudData);
    mountLazyViews({
      scene: this, view, stageView, hud, pool, projPool, seed: setup.seed,
      viewCurrent: () => this.view === view,
      hudCurrent: () => this.arcadeHud === hud,
      say: (a) => { this.announcer?.say(a); },
      frameAlpha: () => this.draw.frameAlpha,
      framePos: () => this.draw.framePos,
      simPositionOf: (id) => this.draw.simPositionOf(view, id),
      setRounds: (f) => { this.rounds = f; },
      setTerrain: (f) => { this.terrain = f; },
      setPoses: (f) => { this.poses = f; },
      setCcFeed: (f) => { this.ccFeed = f; },
      setCleanseFx: (f) => { this.cleanseFx = f; },
      setGemFx: (f) => { this.gemFx = f; },
      setTrapFx: (f) => { this.trapFx = f; },
      gems: () => this.world?.state.gems,
      setMotion: (m) => { this.motion = m; },
    });
    mountShakeScroll(this);
    this.launch?.arcadeView?.(this, view, () => this.draw.framePos);
    // The `?ff=arenaDemo,arcade` hook has no `arcadeView` (Phaser hands the scene `{}` as launch data): mount the pan camera so it shows the real view.
    if (!this.launch?.arcadeView && arcade) {
      loadArenaPan((m) => {
        if (this.view === view) m.mountArenaPan(this, view, () => this.draw.frameAlpha, () => getPrefs().reduceMotion, () => this.draw.framePos);
      });
    }

    // Game destroy (exit-to-menu) emits DESTROY rather than SHUTDOWN on a running scene; handle both once.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdownHandler);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.shutdownHandler);
  }

  private localSide(): 0 | 1 { return this.session?.side === 1 || this.launch?.net?.side === 1 ? 1 : 0; } // the lockstep side online, else 0

  /** Mounts keyboard/pause input, visibility handling, audio and the swap notice (the part of `create` that depends on how the match was launched). */
  private mountInputAndAudio(world: SimWorld, view: RenderView, arcade: boolean, driver: FixedStepDriver, isPlayback: boolean): void {
    if (this.launch && !isPlayback) {
      const input = mountArenaInput({
        scene: this, launch: this.launch, world, view, arcade,
        online: this.session !== undefined || this.launch.net !== undefined,
        side: this.localSide(),
        swapNotice: () => this.swapNotice,
        audio: () => this.audio,
        togglePause: () => { this.togglePause(); },
        cheat: (c) => { this.arenaCheat(c); },
        clicks: this.clicks,
        cleanups: this.cleanups,
      });
      this.keyboard = input.keyboard;
      this.second = input.second;
      this.pauseDialog = input.pauseDialog;
      this.announcer = input.announcer;
      this.agents = [this.launch.net?.agent ?? input.keyboard, input.second ?? this.launch.enemy ?? (this.session ? undefined : new RandomBot('p2'))];
      this.actionBar = input.actionBar;
      this.actionBar2 = input.actionBar2;
      input.checkPads(); // only now does the toggle reach the pause dialog
    }
    if (this.session) {
      const session = this.session;
      const onVis = (): void => { session.setHidden(document.hidden); };
      document.addEventListener('visibilitychange', onVis);
      this.cleanups.push(() => { document.removeEventListener('visibilitychange', onVis); });
    } else this.cleanups.push(pauseOnHidden(counted(document), driver), pauseOnBlur(counted(window), driver, this.pauseDialog, () => { this.togglePause(); }));
    const audio = createSceneAudio(this);
    this.audio = audio;
    if (isPlayback) this.cleanups.push(muteOnCtrlM(counted(window), () => this.audio));
    if (audio) this.cleanups.push(() => { audio.dispose(); this.audio = undefined; });
    this.music = mountStageMusic(audio, view, this.cleanups);
    if (arcade && this.launch && !isPlayback) {
      const notice = new SwapFeedback({
        scene: this,
        view: () => this.view,
        audio: () => this.audio,
        announcer: () => this.announcer,
        inputDelay: () => this.session?.inputDelay ?? 0,
        side: () => this.localSide(),
        bothPlayers: () => !!this.launch?.local2,
      });
      this.swapNotice = notice;
      this.cleanups.push(() => { notice.destroy(); this.swapNotice = undefined; });
    }
  }

  /** Test-build-only hook (statically removed from production builds; see installArenaProbe). */
  private installProbe(world: SimWorld, driver: FixedStepDriver): void {
    const view = this.view;
    if (!view) return;
    installArenaProbe(ARENA_SCENE, {
      scene: this, world, view, driver,
      launch: () => this.launch,
      session: () => this.session,
      actionBar: () => this.actionBar,
      actionBar2: () => this.actionBar2,
      swapNotice: () => this.swapNotice,
      arcadeHud: () => this.arcadeHud,
      pool: () => this.pool,
      ambient: () => this.ambient,
      audio: () => this.audio,
      keyboard: () => this.keyboard,
      rounds: () => this.rounds,
      clicks: () => this.clicks,
      advance: (cmds) => { this.advance(cmds); },
      drawFrame: (alpha) => { this.draw.drawSweepFrame(this.stageView ?? view, alpha); },
      setFxAges: (on) => { this.fxAges = on; },
      cheat: (c) => { this.arenaCheat(c); },
    });
  }

  /** The per-tick event fan-out (arena-tick-pipeline.ts). */
  private readonly pipeline = new TickPipeline({
    view: () => this.view, world: () => this.world, fx: () => this.fx, cleanseFx: () => this.cleanseFx, swapNotice: () => this.swapNotice,
    audio: () => this.audio, announcer: () => this.announcer, rounds: () => this.rounds, terrain: () => this.terrain, poses: () => this.poses,
    ccFeed: () => this.ccFeed, gemFx: () => this.gemFx, trapFx: () => this.trapFx, ccDr: () => this.ccDr, motion: () => this.motion, benchSupport: () => this.benchFeed,
    side: () => this.localSide(),
    localTwo: () => !!this.launch?.local2,
  });
  /** Per-frame sampling and draw callbacks (arena-draw.ts). */
  private readonly draw = new ArenaDraw({
    session: () => this.session, view: () => this.view, pool: () => this.pool, projPool: () => this.projPool, motion: () => this.motion, arcadeHud: () => this.arcadeHud,
  });

  /** One sim tick: agents (or the given commands) in, events out to the effects and the end check. */
  private advance(cmds: readonly [number | undefined, number | undefined]): void {
    const world = this.world;
    if (!world || this.ended) return;
    if (this.playbackCtl) {
      this.playbackCtl.advance();
      return;
    }
    let events: readonly SimEvent[];
    if (this.session) {
      const r = stepOnline({ faults: this.pipeline.faults, world, view: this.view, announcer: this.announcer, session: this.session, agent: this.agents[0], pacer: this.pacer, pacing: this.pacing, playOnce: this.playOnce, launch: this.launch, pause: (why) => { this.driver?.pause(why); } });
      if (r.stepped !== undefined) this.lastStepped = r.stepped;
      if (!r.events) return;
      events = r.events;
    } else {
      // Agents are consulted only when a side has no forced command. Consulting them never changes the sim
      // state (step alone mutates it), so forced and live ticks with the same commands hash the same.
      const [f0, f1] = cmds;
      const c = f0 === undefined || f1 === undefined ? collectCommands(world, this.agents) : [0, 0];
      const final: [number, number] = [f0 ?? c[0] ?? 0, f1 ?? c[1] ?? 0];
      this.launch?.recorder?.record(world, final);
      this.launch?.onCommands?.(final);
      const side = this.localSide();
      this.pipeline.faults.run('the spoken lines', () => { announceEarlyTags(this.announcer, this.view, final, side, !!this.launch?.local2); });
      const tester = this.launch?.tester?.session;
      const cheats = tester ? tester.tickCheats() : this.launch?.tickCheats?.();
      if (cheats) applyTickCheats(world, cheats);
      events = step(world, final);
    }
    this.pipeline.consume(events, LIVE_TICK);
    this.pipeline.faults.run('the super hold', () => { this.swapNotice?.checkSuperHold(); });
    const outcome = detectMatchEnd(events, this.session);
    if (!outcome) return;
    this.ended = true;
    this.pipeline.faults.run('the end of the music', () => { this.music?.dispose(); });
    this.driver?.pause('ended');
    if (this.session) this.cleanups.push(lingerSession(this.session, this.launch?.net?.batchEvery));
    const s = world.state;
    const end = buildMatchEnd(outcome.over, this.session?.winner, s.teams[TeamField.activeSlot] ?? 0, capturedRosterIndices(s, 1));
    const cam = this.cameras.main;
    const fadeOut = (): void => { playStageFadeOut(cam, this.wipeIsReduced()); };
    this.launch?.onDecided?.(end);
    scheduleMatchEnd({ setTimeout, clearTimeout, onEnd: () => { this.pipeline.faults.orStop('the results could not open', () => { this.launch?.onEnd?.(end); }); }, fadeOut, stageFade: !!this.launch?.stageFade, cleanups: this.cleanups });
  }

  /** Tester mode only: a one-shot cheat on the running match (a state edit outside `step`; the replay is flagged `cheats`). */
  private arenaCheat(cheat: ArenaCheat): void {
    const world = this.world;
    if (!world || this.ended || !this.launch?.tester) return;
    applyArenaCheat(world, cheat);
  }

  private togglePause(): void {
    // A shared online match cannot be paused by one side.
    togglePause({ driver: this.driver, ended: this.ended, online: !!this.session, keyboard: this.keyboard, second: this.second, dialog: this.pauseDialog });
  }

  override update(): void {
    const { driver, view, pool, projPool } = this;
    if (!driver || !view || !pool || !projPool) return;
    this.pipeline.faults.check();
    const part = this.pipeline.faults.run; // for what the fight can do without (arena-faults.ts); the sim and the drawing are not
    this.keyboard?.pollPad();
    this.second?.pollPad();
    if (this.pauseDialog?.isOpen !== true) part('the spoken lines', () => { this.announcer?.flush(); }); // the pause dialog is not talked over (a fight stepped by hand is held with no dialog, and still speaks)
    if (++this.frames % LOW_HEALTH_POLL_FRAMES === 0) part('the low health warning', () => { this.lowLife = pollLowHealth(this, this.announcer, view, this.lowHealth, this.lowLife, this.localSide()); });
    // Phaser's rAF timestamp for this frame (loop.now, the performance.now clock; `update`'s own argument is game time, not that)
    // rather than a second wall-clock read per frame; the driver then snaps its jitter to the display period.
    const raf = this.game.loop.now;
    const real = raf > 0 ? driver.frame(raf) : driver.frame(), alpha = this.playbackCtl?.alpha(real) ?? real;
    const tick = view.tick;
    this.draw.samplePos(view, alpha);
    // Effects hold their frame while the sim is paused (and so in e2e manual stepping, where captures need them), unless the
    // test hook's ageFx lets them age; the fx sink's pause check above uses the same rule.
    const live = !effectsHeld(driver.isPaused, this.fxAges || !!this.playbackCtl?.stepped, this.ended);
    const arcade = this.arcadeHud && view.arcade();
    if (arcade) part('the fight meters', () => { this.arcadeHud?.update(live ? this.game.loop.delta : 0, arcade.comboHits, arcade.comboDamage, arcade.meter, foeChips(view.actionBar(1 - this.localSide()), arcade, 1 - this.localSide())); });
    if (arcade && this.arcadeHud) syncSuperHold(this.arcadeHud.meters, arcade, this.localSide(), !!this.launch?.local2);
    if (arcade && this.arcadeHud && this.world) this.arcadeHud.assist = assistsStillOut(view, assistView(this.world.state));
    // Who each combo's victim is this frame (indexed by the victim's team), so drawCharacter can feed the anchor.
    for (let t = 0; t < 2; t++) {
      const combo = arcade ? this.arcadeHud?.combos[t] : undefined;
      this.draw.comboActive[1 - t] = arcade && combo?.live ? arcade.active(1 - t) : -1;
    }
    part('the swap hold', () => { this.swapNotice?.syncHold(driver.isPaused, this.actionBar, this.actionBar2); });
    part('the ability bar', () => { this.actionBar?.update(); });
    part('the second ability bar', () => { this.actionBar2?.update(); });
    part('the swap notice', () => { this.swapNotice?.checkBusySwap(view.arcade()?.gameTick); this.swapNotice?.update(live ? this.game.loop.delta : 0); });
    part('the music', () => { this.music?.tick(); });
    part('the sound levels', () => { this.audio?.audio.updateDuck(); }); // a duck or a KO cut ends in real time, also while the game is paused
    part('the background', () => { this.backdrop?.update(live ? this.game.loop.delta : 0, getPrefs().reduceMotion); });
    part('the weather', () => { this.ambient?.update(getPrefs().reduceMotion); if (this.arcadeBg && arcade) syncArcadeBg(this.arcadeBg, arcade.stage, hasVoidFighter(view) ? 'void' : view.heroElement(), this.textures); });
    part('the replay controls', () => { this.playbackCtl?.report(); });
    this.draw.frameTick = tick; this.draw.frameAlpha = alpha; this.draw.frameLive = live;
    if (this.session) this.draw.smooth.begin(this.session.stats.rollbacks, this.session.simTick, this.game.loop.delta);
    setBrightFloor(arcade ? arcade.stage === 4 : false);
    setFloorElement(arcade && arcade.stage > 0 ? firstBackdropElement(arcade.stage, view.heroElement(), hasVoidFighter(view)) : undefined);
    part('the move animation', () => { this.motion?.advance(view.tick); });
    pool.begin();
    (this.stageView ?? view).forEachCharacter(this.draw.drawCharacter);
    pool.end();
    projPool.begin();
    view.forEachProjectile(this.draw.drawProjectile);
    // Melee boxes (Ice Shock, Ground Shock, ...) were never drawn: show their sprite over the hit box (Classic and Arcade).
    view.forEachProjectile(this.draw.drawMelee, true);
    projPool.end();
  }

  /** Test hook: let frame-timed view effects (hit flash, HUD numbers, white pops, rings, sparks, streaks, KO wash) age on real frames while the sim stays paused. */
  private fxAges = false;
  private music: StageMusic | undefined;

  private readonly shutdownHandler = (): void => {
    this.onShutdown();
  };

  private onShutdown(): void {
    runCleanups(this.cleanups.splice(0));
    this.pipeline.faults.clear();
    this.draw.reset();
    removeProbeHook();
    // Remove only our own handler: removeAllListeners would also drop Phaser's internal scene hooks.
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.shutdownHandler);
    this.events.off(Phaser.Scenes.Events.DESTROY, this.shutdownHandler);
    destroyArenaParts({ actionBars: [this.actionBar, this.actionBar2], backdrop: this.backdrop, ambient: this.ambient, pool: this.pool, projPool: this.projPool, motion: this.motion });
    this.actionBar = this.actionBar2 = undefined;
    this.lowLife = this.backdrop = this.ambient = this.pool = this.projPool = undefined;
    this.motion = this.fx = undefined;
    this.arcadeHud = undefined;
    this.rounds = undefined;
    this.terrain = undefined;
    this.poses = undefined;
    this.ccFeed = undefined;
    this.gemFx = this.trapFx = undefined;
    this.registry.remove(GEMS_REGISTRY_KEY);
    this.registry.remove(LOCAL_SIDE_KEY);
    clearSeats(this.registry);
    this.registry.remove(CONFIRMED_FIGHT_KEY);
    this.ccDr = undefined;
    this.benchFeed = undefined;
    this.playbackCtl = undefined;
    this.driver = undefined;
    this.keyboard = undefined;
    this.second = undefined;
    this.pauseDialog = undefined;
    this.announcer = undefined;
    this.view = undefined;
    this.stageView = undefined;
    this.world = undefined;
  }
}
