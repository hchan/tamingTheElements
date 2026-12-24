import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// A per-frame Phaser hook (events.on('update' ...)) outlives its scene unless it is removed on shutdown or destroy.
// Every non-test src file outside src/core that registers one must also contain a shutdown/destroy cleanup
// (`.once|.on|.off('shutdown'|'destroy'` or the Phaser.Scenes.Events.SHUTDOWN/DESTROY constants), or be allowlisted with a reason.
import { repoRoot as root } from './helpers/repo-root';
const MIN_SCANNED = 100;
const FRAME_EVENT = '(?:update|postupdate|preupdate|step|prestep|poststep|prerender|postrender)';
const FRAME_CONST = '(?:UPDATE|POST_UPDATE|PRE_UPDATE|STEP|PRE_STEP|POST_STEP|PRE_RENDER|POST_RENDER)';
const HOOK = new RegExp(
  `\\.(?:on|once|addListener)\\(\\s*(?:['"]${FRAME_EVENT}['"]|Phaser\\.(?:Scenes|Core)\\.Events\\.${FRAME_CONST}\\b)`,
);
const CLEANUP = /\.(?:on|once|off|addListener|removeListener)\(\s*(?:['"](?:shutdown|destroy)['"]|Phaser\.(?:Scenes|Core|GameObjects)\.Events\.(?:SHUTDOWN|DESTROY)\b)/;

/** Files known to hook a frame event without a same-file shutdown/destroy cleanup, each with why that is safe. */
const ALLOWLIST: Record<string, string> = {
  'src/game/scenes/board-art.ts': "BoardArt.destroy() .off()s the postupdate hook; Board.ts tears it down once on shutdown or destroy",
  'src/game/fx/super-burst-view.ts': "removes its postupdate hook with .off in its own teardown, called by the owner (no shutdown listener)",
  'src/game/hud/round-result-view.ts': "mountResultView returns destroy(), which .off()s the update hook; the HUD owner calls it",
  'src/game/views/character-view.ts': "CharacterView.destroy() .off()s the prerender hook; the arena owner destroys views",
};

function scannedFiles(listed: string): string[] {
  return listed
    .split('\n')
    .filter((f) => f.startsWith('src/') && !f.startsWith('src/core/'))
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
}

/** True when the source hooks a frame event but has no shutdown/destroy cleanup. */
function lacksCleanup(src: string): boolean {
  return HOOK.test(src) && !CLEANUP.test(src);
}

const files = scannedFiles(execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 60_000 }));

describe('frame hooks are cleaned up on shutdown', () => {
  it('scans a plausible number of src files', () => {
    expect(files.length).toBeGreaterThanOrEqual(MIN_SCANNED);
  });

  it('matcher flags a hook without cleanup and passes one with it', () => {
    expect(lacksCleanup("scene.events.on('update', tick);")).toBe(true);
    expect(lacksCleanup('arena.events.on(Phaser.Scenes.Events.UPDATE, tick);')).toBe(true);
    expect(lacksCleanup("game.events.on('step', tick);")).toBe(true);
    expect(lacksCleanup("scene.events.on('update', tick);\nscene.events.once('shutdown', off);")).toBe(false);
    expect(lacksCleanup("scene.events.on('postupdate', d);\nscene.events.off('postupdate', d);\nx.once('destroy', f);")).toBe(false);
    expect(lacksCleanup("scene.events.on('update', t);\nscene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);")).toBe(false);
    expect(lacksCleanup("scene.events.on('create', t);")).toBe(false);
  });

  it('every file with a frame hook has shutdown or destroy cleanup, or is allowlisted', () => {
    const bad = files.filter((f) => lacksCleanup(readFileSync(resolve(root, f), 'utf8')) && !(f in ALLOWLIST));
    expect(bad, `frame hook without shutdown/destroy cleanup (add cleanup or an ALLOWLIST reason):\n${bad.join('\n')}`).toEqual([]);
  });

  it('allowlist entries are still needed and have a reason', () => {
    for (const [f, why] of Object.entries(ALLOWLIST)) {
      expect(why.length, f).toBeGreaterThan(10);
      expect(lacksCleanup(readFileSync(resolve(root, f), 'utf8')), `${f} no longer needs its allowlist entry`).toBe(true);
    }
  });
});
