import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = 'tools/assets/hero-sd';
const GEN_ROOT = 'imgWorkArea/hero-sd';

interface Model {
  repo: string;
  revision: string;
  license: string;
}
interface Lock {
  allowedLicenses: string[];
  models: Record<string, Model>;
}

const lock = JSON.parse(readFileSync(join(DIR, 'models.lock.json'), 'utf8')) as Lock;

/** The licence gate for the hero art redo: shipped art may only come from commercially usable weights. */
export function modelProblems(l: Lock): string[] {
  const out: string[] = [];
  for (const [key, m] of Object.entries(l.models)) {
    if (!l.allowedLicenses.includes(m.license)) out.push(`${key}: licence ${m.license} not allowed`);
    if (/turbo|flux|civitai/i.test(m.repo)) out.push(`${key}: ${m.repo} is on the deny list`);
    if (!/^[0-9a-f]{40}$/.test(m.revision)) out.push(`${key}: revision is not a pinned commit`);
  }
  return out;
}

interface GenFile {
  hero: string;
  gen: { models: Record<string, Model> };
}

export function readGens(root: string): GenFile[] {
  const out: GenFile[] = [];
  for (const hero of readdirSync(root)) {
    const f = join(root, hero, 'gen.json');
    if (existsSync(f)) out.push({ hero, gen: JSON.parse(readFileSync(f, 'utf8')) as GenFile['gen'] });
  }
  return out;
}

/** Every model a gen.json used must be one of the locked repo@revision pairs. Returns how many it inspected. */
export function genProblems(l: Lock, gens: GenFile[]): { checked: number; problems: string[] } {
  const locked = new Set(Object.values(l.models).map((m) => `${m.repo}@${m.revision}`));
  const problems: string[] = [];
  let checked = 0;
  for (const { hero, gen } of gens) {
    for (const m of Object.values(gen.models)) {
      checked++;
      if (!locked.has(`${m.repo}@${m.revision}`)) problems.push(`${hero}: ${m.repo}@${m.revision} is not locked`);
    }
  }
  return { checked, problems };
}

describe('hero-sd model lock', () => {
  it('allows only Open RAIL++-M, Apache-2.0 and MIT', () => {
    expect([...lock.allowedLicenses].sort()).toEqual(['apache-2.0', 'mit', 'openrail++']);
  });

  it('every pinned model is commercially licensed and pinned to a commit', () => {
    expect(modelProblems(lock)).toEqual([]);
    for (const key of ['sdxl-base', 'sdxl-refiner', 'sdxl-inpaint', 'controlnet-union', 'vae']) {
      expect(lock.models[key]?.revision, key).toMatch(/^[0-9a-f]{40}$/);
    }
  });

  it('rejects SDXL-Turbo and non-commercial licences', () => {
    const bad: Lock = {
      allowedLicenses: lock.allowedLicenses,
      models: { t: { repo: 'stabilityai/sdxl-turbo', revision: 'a'.repeat(40), license: 'other' } },
    };
    const problems = modelProblems(bad);
    expect(problems.some((p) => p.includes('licence'))).toBe(true);
    expect(problems.some((p) => p.includes('deny list'))).toBe(true);
  });

  // Skipped visibly (not a silent pass) while nothing is committed; the helper is proven on fixtures below.
  it.skipIf(!existsSync(GEN_ROOT))('every committed gen.json names only locked models', () => {
    const root = GEN_ROOT;
    const gens = readGens(root);
    const { checked, problems } = genProblems(lock, gens);
    expect(problems).toEqual([]);
    expect(checked).toBe(gens.reduce((n, g) => n + Object.keys(g.gen.models).length, 0));
  });

  it('genProblems inspects its input: a good gen passes with a non-empty checked set, a bad one fails', () => {
    const [key, m] = Object.entries(lock.models)[0] as [string, Model];
    const good = genProblems(lock, [{ hero: 'h', gen: { models: { [key]: m } } }]);
    expect(good.checked).toBeGreaterThan(0);
    expect(good.problems).toEqual([]);
    const bad = genProblems(lock, [{ hero: 'h', gen: { models: { x: { ...m, revision: 'b'.repeat(40) } } } }]);
    expect(bad.problems.length).toBeGreaterThan(0);
  });

  it('readGens reads gen.json files from disk', () => {
    const root = mkdtempSync(join('.scratch', 'hero-sd-'));
    try {
      mkdirSync(join(root, 'h1'));
      writeFileSync(join(root, 'h1', 'gen.json'), JSON.stringify({ models: { a: { repo: 'r', revision: 'c'.repeat(40), license: 'mit' } } }));
      mkdirSync(join(root, 'h2'));
      const gens = readGens(root);
      expect(gens.map((g) => g.hero)).toEqual(['h1']);
      expect(genProblems(lock, gens).checked).toBe(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
