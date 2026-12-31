import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { SIM_VERSION } from './src/core/version';
import { SIM_VERSION_FILE } from './src/game/app/online-stale-build';

const src = (dir: string): string => fileURLToPath(new URL(dir, import.meta.url));

/** Short git sha of HEAD; GITHUB_SHA when git metadata is absent; `unknown` otherwise. */
function shortSha(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: src('.'),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return process.env.GITHUB_SHA?.slice(0, 7) ?? 'unknown';
  }
}

/**
 * The deterministic sim, agents, replay code and the match recorder form their own `sim` chunk: the main menu is
 * Phaser-free and needs none of it, so it is loaded by dynamic import when a match or replay starts (and prefetched
 * once the menu is idle). See docs/PERFORMANCE.md.
 */
const SIM_CHUNK = /\/src\/(core\/(sim|agents|replay|net)\/|game\/replay\/playtest-recorder)/;

/** Data, rules, save and rng: needed by the menu and by the sim, so they get a stable shared chunk (not a content-named one). */
const CORE_CHUNK = /\/src\/core\/(data|rules|save|rng|math|flags|version|tester\/save-edits)/;

const pkg =JSON.parse(readFileSync(src('./package.json'), 'utf8')) as { version: string };

/** Publishes this build's sim version, so a tab from before the deploy can tell (online-stale-build.ts). */
export function simVersionFile(): Plugin {
  return {
    name: 'tte-sim-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: SIM_VERSION_FILE, source: JSON.stringify({ sim: SIM_VERSION }) });
    },
  };
}

/** Vite's licence file lists our direct dependencies only; Phaser's ESM build also inlines its dependency eventemitter3. */
export function embeddedLicensesFile(): Plugin {
  return {
    name: 'tte-embedded-licenses-file',
    apply: 'build',
    generateBundle() {
      // Beside Phaser's real directory, so both pnpm's store and a hoisted node_modules resolve to the copy Phaser uses.
      const dir = `${realpathSync(src('./node_modules/phaser'))}/../eventemitter3`;
      const { version } = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')) as { version: string };
      const source = [
        '# Licenses of code bundled inside dependencies',
        `## eventemitter3 - ${version} (MIT), inside Phaser`,
        readFileSync(`${dir}/LICENSE`, 'utf8'),
      ].join('\n\n');
      this.emitFile({ type: 'asset', fileName: 'third-party-licenses-embedded.md', source });
    },
  };
}

export default defineConfig({
  plugins: [simVersionFile(), embeddedLicensesFile()],
  // Pages serves under /tamingTheElements/ (set VITE_BASE there); everything else is served from the root.
  base: process.env.VITE_BASE ?? '/',
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
    'import.meta.env.VITE_APP_COMMIT': JSON.stringify(shortSha()),
  },
  resolve: {
    alias: {
      '@core': src('./src/core'),
      '@game': src('./src/game'),
      '@ui': src('./src/ui'),
      '@testing': src('./src/testing'),
      '@fixtures': src('./tests/fixtures'),
    },
  },
  build: {
    target: 'es2022',
    // The bundled dependencies' MIT and ISC licences require their notices to ship with the build.
    license: { fileName: 'third-party-licenses.md' },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'phaser', test: /node_modules[\\/]phaser/ },
            { name: 'core', test: CORE_CHUNK },
            { name: 'sim', test: SIM_CHUNK },
            // The Arcade defence view: the lazy round-view chunk imports it statically, but it stays its own chunk (and
            // budget); its own imports stay where they are (the shared colours and viewport in the phaser-config chunk).
            { name: 'defence-view', test: /\/src\/game\/fx\/defence-/, includeDependenciesRecursively: false },
            // The Arcade weather view, the same way (WP-arcade-weather-view).
            { name: 'weather-view', test: /\/src\/game\/fx\/weather-/, includeDependenciesRecursively: false },
            // The Arcade terrain view (WP-arcade-terrain-view), mounted by the Arena in every Arcade match.
            { name: 'terrain-view', test: /\/src\/game\/fx\/terrain-/, includeDependenciesRecursively: false },
            // The procedural pose layer, mounted by the Arena once the match scene is up (WP-arcade-pose-layer), with the
            // sprite sheet lookup and manifest only it reads (WP-sheet-view), so it stays one chunk.
            { name: 'pose-layer', test: /\/src\/game\/(views\/pose-|assets\/sheet)/, includeDependenciesRecursively: false },
            // The Arcade clash burst, mounted by the defence view (WP-arcade-clash).
            { name: 'clash-view', test: /\/src\/game\/fx\/clash-/, includeDependenciesRecursively: false },
            // The Arcade tag-team view, mounted by the weather view (WP-arcade-tag-view).
            { name: 'tag-view', test: /\/src\/game\/hud\/tag-/, includeDependenciesRecursively: false },
          ],
        },
      },
    },
  },
});
