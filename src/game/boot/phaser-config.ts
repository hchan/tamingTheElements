import { labelCanvas } from '../a11y/canvas-label';
import Phaser from 'phaser';
import { Boot } from '../scenes/Boot';
import { Arena, ARENA_SCENE } from '../scenes/Arena';
import { Board } from '../scenes/Board';
import type { BoardRun } from './../app/board-run';
import { Cinematic, CINEMATIC_SCENE, type CinematicLaunch } from '../scenes/Cinematic';
import { Hud } from '../scenes/Hud';
import type { ArenaLaunch } from '../scenes/launch';
import { Preload, PRELOAD_READY } from '../scenes/Preload';
import { notify } from '../platform/storage/notices';
import { guardGame } from './game-guard';
import { FIGHTER_TEXT, FIGHTER_TITLE, PICTURES_TEXT, lacksFighter } from './missing-art';
import { installPresentation } from './presentation';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, pickResolution } from './viewport';

export { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './viewport';

/**
 * Phaser 4 config: WebGL only, no physics, no template telemetry. The backing store is the logical
 * 1280x720 times an integer resolution (device pixel ratio, capped; see viewport.ts) and scenes zoom
 * their camera to match, so the canvas is sharp on high-DPI screens while the sim stays 1280x720.
 *
 * Scale.FIT, not ENVELOP: FIT letterboxes, so the whole arena, HUD and action bar are always visible
 * with the 16:9 aspect preserved; ENVELOP would crop the edges (action bar, HUD) on any non-16:9 window.
 * The panning Arcade fight widens the game to a wider-than-16:9 screen instead (viewport.ts `enableWideView`).
 */
export function createGameConfig(parent: string | HTMLElement, resolution: number = pickResolution(window.devicePixelRatio, window.innerWidth, window.innerHeight)): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.WEBGL,
    width: LOGICAL_WIDTH * resolution,
    height: LOGICAL_HEIGHT * resolution,
    parent,
    roundPixels: false, // art is not pixel art (ADR-0006)
    disableContextMenu: true,
    banner: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [Boot, Preload, Arena, Hud, Cinematic, Board],
  };
}

/**
 * Jumps from Preload into the Arena. `arena` is launch data from the app flow (a real match), or `true`
 * for the flag-gated bot-vs-bot demo; `false` stays on Preload.
 */
export function createGame(
  parent: string | HTMLElement,
  arena: ArenaLaunch | boolean = false,
  cinematic: CinematicLaunch | boolean = false,
  board: BoardRun | false = false,
): Phaser.Game {
  const game = new Phaser.Game(createGameConfig(parent));
  const host = typeof parent === 'string' ? document.getElementById(parent) : parent;
  if (host) installPresentation(game, host);
  const waits = arena !== false || !!cinematic || !!board;
  const guard = host ? guardGame(game, host, { online: typeof arena === 'object' && arena.net !== undefined, loading: waits }) : undefined;
  labelCanvas(game.canvas);
  game.events.once('ready', () => {
    labelCanvas(game.canvas);
  });
  if (waits) {
    game.events.once(PRELOAD_READY, (missing: readonly string[] = []) => {
      const start = (): void => {
        game.scene.stop('Preload');
        if (board) game.scene.start('Board', board);
        else if (cinematic) game.scene.start(CINEMATIC_SCENE, cinematic === true ? undefined : cinematic);
        else game.scene.start(ARENA_SCENE, arena === true || arena === false ? undefined : arena);
      };
      guard?.loaded();
      // A fight without a fighter's picture is not shown; anything else goes on (scenes/Preload.ts stand-ins) and says so.
      if (guard && lacksFighter(missing, arena, board !== false)) {
        guard.end(FIGHTER_TITLE, FIGHTER_TEXT);
        return;
      }
      if (missing.length > 0) notify(PICTURES_TEXT);
      if (guard) guard.run(start);
      else start();
    });
  }
  return game;
}
