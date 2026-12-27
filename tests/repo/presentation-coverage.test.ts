import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EntityKind, SimEventKind } from '@core/index';
import { KIND_CUES } from '../../src/game/audio/arcade-cues';

/**
 * A rule output the running fight never draws or sounds (the assist partner; the super damage area) passes both the rule
 * tests and the view tests. This checks the connection: everything the sim announces or puts on the field must be read by
 * a module the fight scene really loads (its import closure, `import type` left out), or be exempt here with a reason.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const ENTRIES = ['src/game/scenes/Arena.ts', 'src/game/app/arcade-setup.ts', 'src/game/app/online-arena.ts', 'src/game/app/tour-arena.ts'];
/** Screen-reader lines and lesson bookkeeping are no presentation for a sighted player in a fight. */
const NOT_A_PRESENTATION = new Set(['src/game/a11y/announcer.ts', 'src/game/fx/sim-event-bridge.ts']);
const ALIAS: Readonly<Record<string, string>> = { '@core/': 'src/core/', '@game/': 'src/game/', '@ui/': 'src/ui/' };

/** Events no module reads and no cue plays, each with what the player sees instead. A stale row fails. */
const EXEMPT_EVENTS: Readonly<Partial<Record<keyof typeof SimEventKind, string>>> = {
  moved: 'positions are read from state every frame',
  blocked: 'the body not moving says it',
  comboEnded: 'the HUD combo counter reads arcade().comboHits and clears with it',
  meterLevel: 'the HUD meter reads arcade().meter',
  patchHeal: 'fx/heal-fx.ts pulses on any life rise',
  elementalEnded: 'the effect is drawn from state and goes with it',
  hazardHit: 'the hazard warning and strike are drawn and cued, and the life bar drops',
  otEnded: 'the status chip leaves with the status',
  runStarted: 'the HUD Run box (actionBar().run) lights and the hero moves',
  runEnded: 'the HUD Run box starts its cooldown',
  assistCast: 'what the entry cast makes announces itself',
  luminancePhase: 'dark (LUMINANCE_SIM_ON false)',
};

/** Where an `effect` entity is made in core: `RenderView` shows none of them, so each maker needs its own drawing. */
const EFFECT_MAKERS: Readonly<Record<string, { readonly drawnBy: string } | { readonly exempt: string }>> = {
  'src/core/sim/systems/arcade/super.ts': { drawnBy: 'src/game/fx/super-area.ts' },
  'src/core/sim/systems/capture.ts': { exempt: 'Classic only; no player fight runs it' },
  'src/core/sim/systems/melee.ts': { exempt: 'Vines, Classic only (Arcade returns first with its Snag rope)' },
};

/** How the fight reads each entity kind that has a box on the field. */
const ENTITY_READERS: Readonly<Record<keyof typeof EntityKind, RegExp>> = {
  character: /\.forEachCharacter\(this\.draw\.drawCharacter\)/,
  projectile: /\.forEachProjectile\(this\.draw\.drawProjectile\)/,
  melee: /\.forEachProjectile\(this\.draw\.drawMelee, true\)/,
  effect: /createSuperAreas\(view\)/,
};

function sourceFiles(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => `${dir}/${f}`);
}

const code = (file: string): string => readFileSync(join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function resolveImport(from: string, spec: string): string | undefined {
  const alias = Object.keys(ALIAS).find((a) => spec.startsWith(a));
  const base = alias ? `${ALIAS[alias] ?? ''}${spec.slice(alias.length)}` : spec.startsWith('.') ? relative(ROOT, resolve(ROOT, dirname(from), spec)) : undefined;
  if (base === undefined) return undefined;
  return [base, `${base}.ts`, `${base}/index.ts`].find((c) => existsSync(join(ROOT, c)) && statSync(join(ROOT, c)).isFile());
}

/** Every game and UI module the fight entry points load at run time, static or through `import()`. */
function fightModules(): Map<string, string> {
  const seen = new Map<string, string>();
  const queue = [...ENTRIES];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file) || file.startsWith('src/core/') || !file.endsWith('.ts')) continue;
    const text = code(file);
    seen.set(file, text);
    const specs = [
      ...text.matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm),
      ...text.matchAll(/(?<!typeof\s)\bimport\(\s*['"]([^'"]+)['"]\s*\)/g),
    ];
    for (const m of specs) {
      const next = resolveImport(file, m[1] ?? '');
      if (next !== undefined) queue.push(next);
    }
  }
  return seen;
}

const modules = fightModules();
const reads = (re: RegExp): boolean => [...modules].some(([file, text]) => !NOT_A_PRESENTATION.has(file) && re.test(text));

describe('the fight presents what the rules announce and put on the field', () => {
  it('follows the fight scene into its lazy views', () => {
    for (const file of [...ENTRIES, ...NOT_A_PRESENTATION, 'src/game/fx/defence-view.ts', 'src/game/audio/arcade-audio.ts']) expect([...modules.keys()]).toContain(file);
  });

  it('reads, sounds or exempts every sim event', () => {
    const bare = Object.entries(SimEventKind)
      .filter(([name, kind]) => KIND_CUES[kind] === undefined && !reads(new RegExp(`(?:SimEventKind|Kinds|\\bK)(?:\\.|\\[')${name}\\b`)))
      .map(([name]) => name);
    // Both ways: a new event with nothing to show it, and an exemption that is no longer needed.
    expect(bare.sort()).toEqual(Object.keys(EXEMPT_EVENTS).sort());
  });

  it('reads every entity kind', () => {
    expect(Object.keys(ENTITY_READERS).sort()).toEqual(Object.keys(EntityKind).sort());
    for (const [name, re] of Object.entries(ENTITY_READERS)) expect(reads(re), `nothing in the fight reads ${name} entities`).toBe(true);
  });

  it('draws or exempts every effect entity the sim makes', () => {
    const makers = sourceFiles('src/core').filter((f) => /\.kind\[[^\]]+\] = EntityKind\.effect\b/.test(code(f)));
    expect(makers.sort()).toEqual(Object.keys(EFFECT_MAKERS).sort());
    for (const maker of Object.values(EFFECT_MAKERS)) if ('drawnBy' in maker) expect([...modules.keys()]).toContain(maker.drawnBy);
  });

  it('reads every member of the Arcade, character and projectile read-outs', () => {
    const view = code('src/core/sim/view.ts');
    for (const name of ['RenderView', 'RenderArcade', 'RenderCharacter', 'RenderProjectile', 'RenderActionBar', 'RenderAmbientWeather']) {
      const from = view.indexOf(`export interface ${name} {`);
      expect(from, name).toBeGreaterThanOrEqual(0);
      const members = [...view.slice(from, view.indexOf('\n}', from)).matchAll(/^ {2}(?:readonly )?(\w+)\??[(:]/gm)].map((m) => m[1] ?? '');
      expect(members.length, name).toBeGreaterThan(3);
      expect(members.filter((m) => !reads(new RegExp(`\\.${m}\\b`))), `${name} members the fight never reads`).toEqual([]);
    }
  });

  // A view that exists and is tested but that nothing mounts.
  it('has production code call every mount function of the fight folders', () => {
    const production = sourceFiles('src/game').map((file) => ({ file, text: code(file) }));
    const unmounted = production
      .filter(({ file }) => /^src\/game\/(fx|views|hud|scenes)\//.test(file))
      .flatMap(({ text }) => [...text.matchAll(/^export (?:async )?function (mount\w+)/gm)].map((m) => m[1] ?? ''))
      .filter((fn) => !production.some(({ text }) => new RegExp(`(?<!function )\\b${fn}\\(`).test(text)));
    expect(unmounted).toEqual([]);
  });
});
