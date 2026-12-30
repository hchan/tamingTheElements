import Phaser from 'phaser';
import { cinematicKeyAction } from '../cinematics/keys';
import { cinematicPad, padCaption } from '../cinematics/pad';
import { TEXT_BACKING } from '../cinematics/text-backing';
import { CinematicRunner, type CinematicScript, type CinematicSink, type Rect, type TweenTarget } from '../cinematics/runner';
import { INTRO_SCRIPT } from '../cinematics/scripts';
import { LAZY_CINEMATIC_SPRITES, spriteEntry } from '../assets/load-list';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, crisp, fitScene, phoneBoost } from '../boot/viewport';
import { counted, teardown } from '../platform/test-hook';
import { getPrefs } from '../platform/a11y/prefs';
import { claimPad } from '../platform/input/pad-owner';
import { noteDevice, onPadUsed, padInHand, type Device } from '../platform/input/pad-used';
import { screenCovered } from '../platform/input/screen-cover';
import { planTween } from '../fx/motion';
import { playSceneWipe } from './scene-wipe';
import { loadPicture } from '../assets/load-picture';

export const CINEMATIC_SCENE = 'Cinematic';

export interface CinematicLaunch {
  readonly script: CinematicScript;
  readonly onEnd?: (skipped: boolean) => void;
}

/** Logical px the DOM fullscreen button (44 css px plus its 4 px inset, top right of the canvas) covers at the current canvas size. */
function fullscreenClearance(scene: Phaser.Scene): number {
  const w = scene.scale.displaySize.width;
  return Math.ceil((52 * LOGICAL_WIDTH) / Math.max(1, w > 0 ? w : LOGICAL_WIDTH)) + 8;
}

const TEXT_STYLE = { fontSize: '32px', align: 'center', color: '#ffffff', wordWrap: { width: 1000 }, ...TEXT_BACKING };

/** New words for a line of the story; its plate shows only while there are words to back. */
const write = (line: Phaser.GameObjects.Text | undefined, words: string): void => { line?.setText(words).setVisible(words !== ''); };

/**
 * Plays a data-driven cinematic script. The runner decides what happens; this scene only draws it with
 * Phaser tweens (cosmetic time, never the sim). Every listener is removed on shutdown or game destroy.
 */
const skipLabel = (): string => (padInHand() ? 'Skip (B)' : 'Skip (Enter)');

export class Cinematic extends Phaser.Scene {
  private launch: CinematicLaunch | undefined;
  private runner: CinematicRunner | undefined;
  private cleanups: (() => void)[] = [];
  private relabel: () => void = () => undefined;
  private sprites = new Map<string, Phaser.GameObjects.Image>();
  private backgrounds: Phaser.GameObjects.Image[] = [];
  private header: Phaser.GameObjects.Text | undefined;
  private caption: Phaser.GameObjects.Text | undefined;
  /** The caption as the script words it. */
  private page = '';
  private finished = false;
  private readPad?: () => 'advance' | 'skip' | 'none';
  private releasePad?: () => void;

  constructor() {
    super(CINEMATIC_SCENE);
  }

  init(data?: CinematicLaunch): void {
    this.launch = data ?? { script: INTRO_SCRIPT };
    this.finished = false;
    this.page = '';
  }

  /** Test builds skip some boot art (`deferUnusedArt`); the cinematic fetches the pieces it draws, so it still shows real art. */
  preload(): void {
    for (const id of LAZY_CINEMATIC_SPRITES) {
      const e = spriteEntry(import.meta.env.BASE_URL, id);
      if (e && !this.textures.exists(e.key)) loadPicture(this.load, e.key, e.url);
    }
  }

  create(): void {
    fitScene(this);
    playSceneWipe(this.cameras.main, getPrefs().reduceMotion);
    const width = LOGICAL_WIDTH;
    const height = LOGICAL_HEIGHT;
    this.header = this.add.text(width / 2, 80, '', crisp(this, { ...TEXT_STYLE, fontSize: '56px' })).setOrigin(0.5).setDepth(10);
    // Hung from the bottom edge, so a short page leaves more of its picture clear.
    this.caption = this.add.text(width / 2, height - 16, '', crisp(this, TEXT_STYLE)).setOrigin(0.5, 1).setDepth(10);
    write(this.header, '');
    write(this.caption, '');
    const skip = this.add
      // Left of the DOM fullscreen button (44 css px, top right of the canvas), never under it; padded to a usable touch target.
      // The page says any key continues, but Enter ends the whole story (keys.ts), so the button says so.
      .text(width - 24 - fullscreenClearance(this), 24, skipLabel(), crisp(this, { fontSize: `${String(Math.round(28 * phoneBoost(this)))}px`, color: '#ffff88', backgroundColor: TEXT_BACKING.backgroundColor, padding: { x: 12, y: 8 } }))
      .setOrigin(1, 0)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });
    // The main button only: a right or middle click must not throw the story away.
    this.relabel = () => { skip.setText(skipLabel()); this.writeCaption(); };
    skip.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => { if (!(p.button > 0)) this.runner?.skip(); });

    // A left click on the page does what any key does. A press on the Skip button is the button's alone.
    const onClick = (p: Phaser.Input.Pointer, over: readonly unknown[]): void => { if (p.button === 0 && over.length === 0) this.runner?.key(); };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, onClick);
    this.cleanups.push(() => { this.input.off(Phaser.Input.Events.POINTER_DOWN, onClick); });
    // The first pad press may come during the story: the words already up then name the pad too.
    this.cleanups.push(onPadUsed(this.relabel));

    const win = counted(window);
    const onKey = (e: KeyboardEvent): void => {
      if (screenCovered()) return; // "The graphics stopped." has the keys
      const action = cinematicKeyAction(e);
      if (action !== 'none') this.played('keys');
      if (action === 'skip') {
        // Escape is the story's Skip while it plays: marked so the menu keys do not also leave the page.
        if (!this.finished) e.preventDefault();
        this.runner?.skip();
      } else if (action === 'advance') this.runner?.key();
    };
    // Capture, so this runs before the menu keys on the document.
    win.addEventListener('keydown', onKey, true);
    this.cleanups.push(() => { win.removeEventListener('keydown', onKey, true); });

    // Game destroy (exit-to-menu) emits DESTROY rather than SHUTDOWN on a running scene; handle both once.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdownHandler);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.shutdownHandler);

    // The story reads the pad itself; without the claim the menus would move focus around behind it.
    this.releasePad = claimPad();
    this.cleanups.push(this.releasePad);
    this.readPad = cinematicPad();

    this.installProbe();
    this.runner = new CinematicRunner(this.launch?.script ?? INTRO_SCRIPT, this.sink());
  }

  override update(_time: number, delta: number): void {
    const action = this.finished ? 'none' : this.readPad?.();
    if (action === 'skip' || action === 'advance') this.played('pad');
    if (action === 'skip') this.runner?.skip();
    else if (action === 'advance') this.runner?.key();
    this.runner?.advance(delta);
  }

  private sink(): CinematicSink {
    return {
      clear: () => {
        this.tweens.killAll();
        for (const img of [...this.sprites.values(), ...this.backgrounds]) img.destroy();
        this.sprites.clear();
        this.backgrounds = [];
        write(this.header, '');
        this.page = '';
        this.writeCaption();
      },
      background: (key) => {
        const width = LOGICAL_WIDTH;
        const height = LOGICAL_HEIGHT;
        if (!this.textures.exists(key)) return;
        this.backgrounds.push(this.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(width, height).setDepth(-1));
      },
      header: (text) => { write(this.header, text); },
      headerDone: () => { write(this.header, ''); },
      caption: (text) => { this.page = text; this.writeCaption(); },
      sprite: (id, key, r, alpha) => {
        if (!this.textures.exists(key)) return;
        const img = this.add.image(r.x + r.w / 2, r.y + r.h / 2, key).setDisplaySize(r.w, r.h).setAlpha(alpha);
        this.sprites.set(id, img);
      },
      tween: (id, to, ms) => { this.tweenSprite(id, to, ms); },
      done: (skipped) => {
        this.finished = true;
        this.releasePad?.();
        this.launch?.onEnd?.(skipped);
        // With no owner callback the demo simply leaves the scene.
        if (!this.launch?.onEnd) this.scene.stop();
      },
    };
  }

  private writeCaption(): void {
    write(this.caption, padInHand() ? padCaption(this.page) : this.page);
  }

  /** Notes what the player just played with, and words the page and Skip for it. */
  private played(device: Device): void {
    noteDevice(device);
    this.relabel();
  }

  /** Reduced motion (Settings or the OS) swaps spins and moves for an instant change plus a short cross-fade. */
  private tweenSprite(id: string, to: TweenTarget, ms: number): void {
    const img = this.sprites.get(id);
    if (!img) return;
    const plan = planTween(to, ms, getPrefs().reduceMotion);
    const apply = (t: TweenTarget, props: Record<string, number>, set: boolean): void => {
      if (t.alpha !== undefined) props['alpha'] = t.alpha;
      if (t.spin !== undefined) props['angle'] = img.angle + t.spin;
      const r: Partial<Rect> = t;
      if (r.w !== undefined) props['displayWidth'] = r.w;
      if (r.h !== undefined) props['displayHeight'] = r.h;
      if (r.x !== undefined) props['x'] = r.x + (r.w ?? img.displayWidth) / 2;
      if (r.y !== undefined) props['y'] = r.y + (r.h ?? img.displayHeight) / 2;
      if (set) Object.assign(img, props);
    };
    apply(plan.instant, {}, true);
    if (plan.animated === null) return;
    const props: Record<string, number> = {};
    apply(plan.animated, props, false);
    this.tweens.add({ targets: img, duration: plan.ms, ...props });
  }

  /** Test-build-only hook (statically removed from production builds). */
  private installProbe(): void {
    if (!(import.meta.env.DEV || import.meta.env.MODE === 'test')) return;
    const hook = window.__TTE__;
    if (!hook) return;
    hook.scene = CINEMATIC_SCENE;
    const isFinished = (): boolean => this.finished;
    hook.cinematic = {
      get finished() {
        return isFinished();
      },
      skip: () => { this.runner?.skip(); },
      destroyGame: () => {
        const game = this.game;
        const done = new Promise<void>((resolve) => {
          game.events.once('destroy', () => { resolve(); });
        });
        teardown.settled = Promise.all([teardown.settled, done]).then(() => undefined);
        game.destroy(true);
      },
    };
  }

  private readonly shutdownHandler = (): void => {
    this.onShutdown();
  };

  private onShutdown(): void {
    for (const off of this.cleanups.splice(0)) off();
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      const hook = window.__TTE__;
      if (hook) {
        delete hook.cinematic;
        delete hook.scene;
      }
    }
    // Remove only our own handler: removeAllListeners would also drop Phaser's internal scene hooks.
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.shutdownHandler);
    this.events.off(Phaser.Scenes.Events.DESTROY, this.shutdownHandler);
    this.tweens.killAll();
    this.sprites.clear();
    this.backgrounds = [];
    this.runner = undefined;
    this.header = undefined;
    this.caption = undefined;
  }
}
