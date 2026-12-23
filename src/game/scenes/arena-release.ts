import type Phaser from 'phaser';
import { teardown } from '../platform/test-hook-support';

/** How `releaseGame` frees the GPU: `lose` also drops the WebGL context before Phaser's destroy (experiment knob). */
export type ReleaseMode = 'destroy' | 'lose' | 'lose-only';

/**
 * Test builds only (`__TTE__.release`): stops the loop and frees the game before an e2e leaves the page, so the
 * browser does not drain a SwiftShader frame backlog during unload. Resolves after Phaser's destroy event.
 */
export function releaseGame(game: Phaser.Game, mode: ReleaseMode = 'destroy'): Promise<void> {
  const canvas = game.canvas;
  const lose = (): void => {
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGL2RenderingContext | null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  };
  if (mode === 'lose-only') {
    game.loop.sleep();
    lose();
    return Promise.resolve();
  }
  const done = new Promise<void>((resolve) => {
    game.events.once('destroy', () => { resolve(); });
  });
  teardown.settled = Promise.all([teardown.settled, done]).then(() => undefined);
  game.loop.sleep();
  if (mode === 'lose') lose();
  game.destroy(true);
  return done;
}
