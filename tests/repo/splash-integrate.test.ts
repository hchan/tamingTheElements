import { describe, expect, it } from 'vitest';
import { mergeIndex, planJobs } from '../../tools/assets/splash-gen/integrate';

const ok = { approved: 'bd_plate_fire_r2_45153_1536x640.png', reviewer: 'art-director', date: '2026-11-19', beats_shipped: true };
const yes = () => true;

describe('splash integrate', () => {
  it('plans a job per approval with slot, element, url and size', () => {
    const [j] = planJobs({ bd_plate_fire: ok }, '/x', yes);
    expect(j).toMatchObject({ slot: 'plate', element: 'fire', url: 'img/splash/plate-fire.webp', width: 1536, height: 640 });
    expect(j?.src).toBe('/x/bd_plate_fire_r2_45153_1536x640.png');
  });
  it('accepts image-to-image filenames (i2i prefix, _d<strength> suffix)', () => {
    for (const name of ['bd_help_earth_i2i2_45803_1536x640.png', 'bd_lose_fire_i2i_48500_d0.45_1536x640.png', 'bd_win_air_i2i3_48420_d0.4_1536x640.png']) {
      const key = name.replace(/_(?:i2i\d*)_.*$/, '');
      const [j] = planJobs({ [key]: { ...ok, approved: name } }, '/x', yes);
      expect(j).toMatchObject({ key, width: 1536, height: 640 });
      expect(j?.src).toBe(`/x/${name}`);
    }
    expect(() => planJobs({ bd_plate_fire: { ...ok, approved: 'bd_plate_fire_i2ix_45153_1536x640.png' } }, '/x', yes)).toThrow(/naming/);
  });
  it('accepts text-to-image names, i2i72 tags and carries darken/heal options', () => {
    for (const name of ['bd_lose_air_t2i_48632_1344x768.png', 'bd_win_fire_i2i72_48501_d0.72_1344x768.png']) {
      const key = name.replace(/_(?:t2i|i2i72)_.*$/, '');
      expect(planJobs({ [key]: { ...ok, approved: name } }, '/x', yes)[0]).toMatchObject({ key, width: 1344, height: 768 });
    }
    const [j] = planJobs({ bd_plate_air: { ...ok, approved: 'bd_plate_air_t2i_48620_1536x640.png', darken: 0.12 } }, '/x', yes);
    expect(j?.options).toEqual({ darken: 0.12 });
  });
  it('plans the vs slot from a t2i name and adds a vs group', () => {
    const [j] = planJobs({ bd_vs_air: { ...ok, approved: 'bd_vs_air_t2i_68022_1536x640.png' } }, '/x', yes);
    expect(j).toMatchObject({ slot: 'vs', element: 'air', url: 'img/splash/vs-air.webp', width: 1536, height: 640 });
    expect(mergeIndex({ plate: { air: 'a' } }, j ? [j] : [])).toEqual({ plate: { air: 'a' }, vs: { air: 'img/splash/vs-air.webp' } });
  });
  it('plans the vs earth i2i name with a strength suffix', () => {
    const [j] = planJobs({ bd_vs_earth: { ...ok, approved: 'bd_vs_earth_i2i_68053_d0.45_1536x640.png' } }, '/x', yes);
    expect(j).toMatchObject({ slot: 'vs', element: 'earth', url: 'img/splash/vs-earth.webp', width: 1536, height: 640 });
  });
  it('refuses empty, unapproved, mismatched or missing input', () => {
    expect(() => planJobs({}, '/x', yes)).toThrow(/no entries/);
    expect(() => planJobs({ bd_plate_fire: { ...ok, reviewer: 'me' } }, '/x', yes)).toThrow(/art-director/);
    expect(() => planJobs({ bd_plate_fire: { ...ok, beats_shipped: false } }, '/x', yes)).toThrow(/beats_shipped/);
    expect(() => planJobs({ bd_plate_water: ok }, '/x', yes)).toThrow(/naming/);
    expect(() => planJobs({ team: { elements_ok: {} } }, '/x', yes)).toThrow(/unsupported/);
    expect(() => planJobs({ bd_plate_fire: ok }, '/x', () => false)).toThrow(/not found/);
  });
  it('merges sorted and keeps earlier batches', () => {
    const jobs = planJobs({ bd_plate_fire: ok }, '/x', yes);
    const merged = mergeIndex({ win: { earth: 'img/splash/win-earth.webp' }, plate: { air: 'img/splash/plate-air.webp' } }, jobs);
    expect(JSON.stringify(merged)).toBe('{"plate":{"air":"img/splash/plate-air.webp","fire":"img/splash/plate-fire.webp"},"win":{"earth":"img/splash/win-earth.webp"}}');
  });
});

describe('splash index on disk', () => {
  it('lists exactly the webp files present and each exists', async () => {
    const { readdirSync, readFileSync, existsSync } = await import('node:fs');
    const dir = 'public/assets/img/splash';
    const idx = JSON.parse(readFileSync(`${dir}/splash.json`, 'utf8')) as Record<string, Record<string, string>>;
    const listed = Object.values(idx).flatMap((m) => Object.values(m)).sort();
    for (const u of listed) expect(existsSync(`public/assets/${u}`), u).toBe(true);
    const onDisk = readdirSync(dir).filter((f) => f.endsWith('.webp')).map((f) => `img/splash/${f}`).sort();
    expect(listed).toEqual(onDisk);
  });
  it('every vs cell has an approval record', async () => {
    const { readFileSync } = await import('node:fs');
    const idx = JSON.parse(readFileSync('public/assets/img/splash/splash.json', 'utf8')) as Record<string, Record<string, string>>;
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, unknown>;
    expect(Object.keys(idx['vs'] ?? {}).sort()).toEqual(expect.arrayContaining(['air', 'earth', 'fire', 'water']));
    for (const el of Object.keys(idx['vs'] ?? {})) expect(a[`bd_vs_${el}`], el).toBeDefined();
  });
  it('intro and online groups carry all four elements, each with an approval record', async () => {
    const { readFileSync } = await import('node:fs');
    const idx = JSON.parse(readFileSync('public/assets/img/splash/splash.json', 'utf8')) as Record<string, Record<string, string>>;
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, unknown>;
    for (const g of ['intro', 'online']) {
      expect(Object.keys(idx[g] ?? {}).sort(), g).toEqual(['air', 'earth', 'fire', 'water']);
      for (const el of Object.keys(idx[g] ?? {})) {
        expect(idx[g]?.[el], `${g} ${el}`).toBe(`img/splash/${g}-${el}.webp`);
        expect(a[`bd_${g}_${el}`], `${g} ${el}`).toBeDefined();
      }
    }
  });
  it('hero group carries all four elements, each approved by its real staged filename', async () => {
    const { readFileSync, existsSync } = await import('node:fs');
    const idx = JSON.parse(readFileSync('public/assets/img/splash/splash.json', 'utf8')) as Record<string, Record<string, string>>;
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, { approved: string }>;
    expect(Object.keys(idx['hero'] ?? {}).sort()).toEqual(['air', 'earth', 'fire', 'water']);
    for (const el of ['air', 'earth', 'fire', 'water']) {
      expect(idx['hero']?.[el]).toBe(`img/splash/hero-${el}.webp`);
      expect(existsSync(`public/assets/${idx['hero']?.[el] ?? ''}`), el).toBe(true);
      expect(a[`bd_hero_${el}`]?.approved, el).toMatch(new RegExp(`^splash_hero_${el}_\\d+_1536x640\\.png$`));
    }
  });
  it('settings group carries all four elements, approved under the real staged splash_pause_ filenames', async () => {
    const { readFileSync, existsSync } = await import('node:fs');
    const idx = JSON.parse(readFileSync('public/assets/img/splash/splash.json', 'utf8')) as Record<string, Record<string, string>>;
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, { approved: string }>;
    expect(Object.keys(idx['settings'] ?? {}).sort()).toEqual(['air', 'earth', 'fire', 'water']);
    for (const el of ['air', 'earth', 'fire', 'water']) {
      expect(idx['settings']?.[el]).toBe(`img/splash/settings-${el}.webp`);
      expect(existsSync(`public/assets/${idx['settings']?.[el] ?? ''}`), el).toBe(true);
      expect(a[`bd_settings_${el}`]?.approved, el).toMatch(new RegExp(`^splash_pause_${el}(_b)?_\\d+_1536x640\\.png$`));
    }
  });
  it('plans the settings slot from a staged splash_pause_ filename (with a _b variant tag)', () => {
    const [s] = planJobs({ bd_settings_earth: { ...ok, approved: 'splash_pause_earth_b_72033_1536x640.png' } }, '/x', yes);
    expect(s).toMatchObject({ slot: 'settings', element: 'earth', url: 'img/splash/settings-earth.webp', width: 1536, height: 640 });
  });
  it('credits group carries all four elements, approved under the real staged splash_credits_ filenames', async () => {
    const { readFileSync, existsSync } = await import('node:fs');
    const idx = JSON.parse(readFileSync('public/assets/img/splash/splash.json', 'utf8')) as Record<string, Record<string, string>>;
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, { approved: string }>;
    expect(Object.keys(idx['credits'] ?? {}).sort()).toEqual(['air', 'earth', 'fire', 'water']);
    for (const el of ['air', 'earth', 'fire', 'water']) {
      expect(idx['credits']?.[el]).toBe(`img/splash/credits-${el}.webp`);
      expect(existsSync(`public/assets/${idx['credits']?.[el] ?? ''}`), el).toBe(true);
      expect(a[`bd_credits_${el}`]?.approved, el).toMatch(new RegExp(`^splash_credits_${el}(_b)?_\\d+_1536x640\\.png$`));
    }
  });
  it('plans the credits slot from a staged splash_credits_ filename (with a _b variant tag)', () => {
    const [c] = planJobs({ bd_credits_air: { ...ok, approved: 'splash_credits_air_b_73023_1536x640.png' } }, '/x', yes);
    expect(c).toMatchObject({ slot: 'credits', element: 'air', url: 'img/splash/credits-air.webp', width: 1536, height: 640 });
  });
  it('loading group carries all four elements, approved under the real staged splash_loading_ filenames', async () => {
    const { readFileSync, existsSync } = await import('node:fs');
    const idx = JSON.parse(readFileSync('public/assets/img/splash/splash.json', 'utf8')) as Record<string, Record<string, string>>;
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, { approved: string }>;
    expect(Object.keys(idx['loading'] ?? {}).sort()).toEqual(['air', 'earth', 'fire', 'water']);
    for (const el of ['air', 'earth', 'fire', 'water']) {
      expect(idx['loading']?.[el]).toBe(`img/splash/loading-${el}.webp`);
      expect(existsSync(`public/assets/${idx['loading']?.[el] ?? ''}`), el).toBe(true);
      expect(a[`bd_loading_${el}`]?.approved, el).toMatch(new RegExp(`^splash_loading_${el}(_b)?_\\d+_1536x640\\.png$`));
    }
  });
  it('plans the loading slot from a staged splash_loading_ filename (with a _b variant tag)', () => {
    const [l] = planJobs({ bd_loading_fire: { ...ok, approved: 'splash_loading_fire_b_74004_1536x640.png' } }, '/x', yes);
    expect(l).toMatchObject({ slot: 'loading', element: 'fire', url: 'img/splash/loading-fire.webp', width: 1536, height: 640 });
  });
  it('plans the hero slot from a staged splash_ filename', () => {
    const [h] = planJobs({ bd_hero_fire: { ...ok, approved: 'splash_hero_fire_71002_1536x640.png' } }, '/x', yes);
    expect(h).toMatchObject({ slot: 'hero', element: 'fire', url: 'img/splash/hero-fire.webp', width: 1536, height: 640 });
    expect(() => planJobs({ bd_hero_fire: { ...ok, approved: 'splash_hero_water_71011_1536x640.png' } }, '/x', yes)).toThrow(/naming scheme/);
  });
  it('plans the intro and online slots', () => {
    const [i] = planJobs({ bd_intro_fire: { ...ok, approved: 'bd_intro_fire_t2i_70001_1536x640.png' } }, '/x', yes);
    expect(i).toMatchObject({ slot: 'intro', element: 'fire', url: 'img/splash/intro-fire.webp' });
    const [o] = planJobs({ bd_online_water: { ...ok, approved: 'bd_online_water_t2i_69112_1536x640.png' } }, '/x', yes);
    expect(o).toMatchObject({ slot: 'online', element: 'water', url: 'img/splash/online-water.webp' });
  });
  it('ships its approval record', async () => {
    const { readFileSync } = await import('node:fs');
    const a = JSON.parse(readFileSync('tools/assets/splash-gen/provenance/approval.json', 'utf8')) as Record<string, { reviewer: string }>;
    for (const v of Object.values(a)) expect(v.reviewer).toBe('art-director');
  });
});
