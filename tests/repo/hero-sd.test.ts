import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = 'tools/assets/hero-sd';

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

  it('every committed gen.json names only locked models', () => {
    const root = 'imgWorkArea/hero-sd';
    if (!existsSync(root)) return;
    const locked = new Set(Object.values(lock.models).map((m) => `${m.repo}@${m.revision}`));
    for (const hero of readdirSync(root)) {
      const f = join(root, hero, 'gen.json');
      if (!existsSync(f)) continue;
      const gen = JSON.parse(readFileSync(f, 'utf8')) as { models: Record<string, Model> };
      for (const m of Object.values(gen.models)) expect(locked.has(`${m.repo}@${m.revision}`), `${hero}: ${m.repo}`).toBe(true);
    }
  });
});
