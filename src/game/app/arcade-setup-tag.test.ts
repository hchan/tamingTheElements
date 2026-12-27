import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScriptedAI, scriptedProfileFor } from '@core/lazy-index';
import { RandomBot, SimEventKind, characterId, collectCommands, createMatch, createRenderView, step, type Agent } from '@core/index';
import { ARCADE_RACES, parsePick, type ArcadePick } from './arcade-pick';
import { arcadeBot, arcadeEnemy, arcadeSetup, enemyPartner, enemyPartners, heroesOf } from './arcade-setup';

vi.mock('@core/lazy-index', async (orig) => {
  const m = await orig<typeof import('@core/lazy-index')>();
  return { ...m, scriptedProfileFor: vi.fn(m.scriptedProfileFor) };
});

const pick: ArcadePick = { player: characterId('sindarosa'), enemy: characterId('pax'), level: 'normal' };

describe('Arcade 2v2 tag team (WP-arcade-tag-view)', () => {
  const duo: ArcadePick = { ...pick, partner: characterId('fiara'), enemy: characterId('lavax') };

  it('parses the team size and a partner distinct from the lead (1v1 when the size is not 2)', () => {
    const base = { player: 'echo', enemy: 'lavax', level: 'easy' };
    expect(parsePick({ ...base, size: '2', partner: 'pax' })).toEqual({ ...base, partner: 'pax' });
    expect(parsePick({ ...base, size: '1', partner: 'pax' })).toEqual(base);
    expect(parsePick(base)).toEqual(base);
    // Unknown or equal to the lead: Pax, or the first other race when the lead is Pax.
    expect(parsePick({ ...base, size: '2', partner: 'nope' }).partner).toBe('pax');
    expect(parsePick({ ...base, size: '2', partner: 'echo' }).partner).toBe('pax');
    const pax = parsePick({ ...base, player: 'pax', size: '2', partner: 'pax' });
    expect(pax.partner).toBe(ARCADE_RACES.find((r) => r !== 'pax'));
  });

  it('builds two heroes a side; the AI partner comes from the seed and never repeats a picked race', () => {
    const s = arcadeSetup(duo, 7);
    expect(s.p1).toMatchObject([{ character: 'sindarosa', xp: 0 }, { character: 'fiara', xp: 0 }]);
    expect(s.p2[0]).toMatchObject({ character: 'lavax', xp: 0 });
    expect(s.p2[1]).toMatchObject({ character: enemyPartner(duo, 7), xp: 0 });
    const partners = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const p = enemyPartner(duo, seed);
      expect(['sindarosa', 'fiara', 'lavax']).not.toContain(p);
      expect(ARCADE_RACES).toContain(p);
      expect(enemyPartner(duo, seed)).toBe(p);
      partners.add(p);
    }
    expect(partners.size).toBe(ARCADE_RACES.length - 3);
    expect(arcadeSetup(pick, 7).p2).toHaveLength(1);
  });

  it('the AI plays whichever of its heroes is in: a 2v2 match runs to its end, with tags or KO entrances on the way', () => {
    const setup = arcadeSetup(duo, 11);
    const world = createMatch(setup);
    const agents: [Agent, Agent] = [new RandomBot('p1'), arcadeEnemy(duo, setup)];
    const tagIns: number[] = [];
    let after = 0;
    let ended = false;
    for (let t = 0; t < 40_000 && !ended; t++) {
      const c = collectCommands(world, agents);
      if (tagIns.includes(1) && c[1] !== 0) after++;
      for (const e of step(world, c)) {
        if (e.kind === SimEventKind.tagIn) tagIns.push(e['team'] ?? -1);
        if (e.kind === SimEventKind.matchEnded) ended = true;
      }
    }
    expect(ended).toBe(true);
    expect(tagIns.length).toBeGreaterThan(0);
    expect(tagIns.every((t) => t === 0 || t === 1)).toBe(true);
    if (tagIns.includes(1)) expect(after).toBeGreaterThan(0);
  });

  it("saves and loads both heroes' AI memory (the team agent round-trips)", () => {
    const setup = arcadeSetup(duo, 3);
    const a = arcadeEnemy(duo, setup);
    const saved = a.save();
    expect(Array.isArray(saved)).toBe(true);
    const b = arcadeEnemy(duo, setup);
    b.load(saved);
    expect(b.save()).toEqual(saved);
  });

  it("reads every hero's HP per cent (0 when knocked out) off the render view, in roster order", () => {
    const setup = arcadeSetup(duo, 5);
    const world = createMatch(setup);
    const s = world.state;
    const max = s.maxHp[1] ?? 1;
    const hp = Math.round(max * 0.42);
    s.hp[1] = hp;
    s.hp[3] = 0;
    expect(heroesOf(createRenderView(world), setup)).toEqual([
      { team: 0, race: 'sindarosa', pct: 100 },
      { team: 0, race: 'fiara', pct: Math.ceil((hp * 100) / max) },
      { team: 1, race: 'lavax', pct: 100 },
      { team: 1, race: enemyPartner(duo, 5), pct: 0 },
    ]);
  });
});

describe('Arcade 3v3 tag team (WP-arcade-3v3)', () => {
  const trio: ArcadePick = { ...pick, partner: characterId('fiara'), partner2: characterId('curomo'), enemy: characterId('lavax') };

  it('parses size 3 into two partners, distinct from each other and from the lead', () => {
    const base = { player: 'echo', enemy: 'lavax', level: 'easy' };
    expect(parsePick({ ...base, size: '3', partner: 'pax', partner2: 'fiara' })).toEqual({ ...base, partner: 'pax', partner2: 'fiara' });
    expect(parsePick({ ...base, size: '2', partner: 'pax', partner2: 'fiara' })).toEqual({ ...base, partner: 'pax' });
    // Unknown, or already on the team: Curomo, or the first race not yet on it.
    expect(parsePick({ ...base, size: '3', partner: 'pax', partner2: 'nope' }).partner2).toBe('curomo');
    expect(parsePick({ ...base, size: '3', partner: 'pax', partner2: 'pax' }).partner2).toBe('curomo');
    const taken = parsePick({ ...base, player: 'curomo', size: '3', partner: 'pax', partner2: 'curomo' });
    expect(taken.partner2).toBe(ARCADE_RACES.find((r) => r !== 'curomo' && r !== 'pax'));
  });

  it('builds three heroes a side; the AI partners come from the seed, distinct, never a picked race; 2v2 is unchanged', () => {
    const s = arcadeSetup(trio, 7);
    expect(s.p1.map((m) => m.character)).toEqual(['sindarosa', 'fiara', 'curomo']);
    expect(s.p2.map((m) => m.character)).toEqual(['lavax', ...enemyPartners(trio, 7)]);
    const seen = new Set<string>();
    for (let seed = 0; seed < 4000; seed += 37) {
      const [a, b] = enemyPartners(trio, seed);
      expect(a).not.toBe(b);
      for (const r of [a, b]) {
        expect(['sindarosa', 'fiara', 'curomo', 'lavax']).not.toContain(r);
        expect(ARCADE_RACES).toContain(r);
      }
      seen.add(`${String(a)}/${String(b)}`);
    }
    expect(seen.size).toBeGreaterThan(10);
    const duo: ArcadePick = { ...pick, partner: characterId('fiara') };
    expect(enemyPartners(duo, 9)).toEqual([enemyPartner(duo, 9)]);
    expect(enemyPartners(pick, 9)).toEqual([]);
  });

  it('a 3v3 match against the AI runs to its end', () => {
    const setup = arcadeSetup(trio, 11);
    const world = createMatch(setup);
    const agents: [Agent, Agent] = [new RandomBot('p1'), arcadeEnemy(trio, setup)];
    const tagIns: number[] = [];
    let ended = false;
    for (let t = 0; t < 60_000 && !ended; t++) {
      for (const e of step(world, collectCommands(world, agents))) {
        if (e.kind === SimEventKind.tagIn) tagIns.push(e['to'] ?? -1);
        if (e.kind === SimEventKind.matchEnded) ended = true;
      }
    }
    expect(ended).toBe(true);
    expect(tagIns.length).toBeGreaterThan(0);
  });
});


describe('arcadeBot side offset and foe fallback', () => {
  const view = (id: number) => ({ self: { id, y: 0, h: 10 }, opponent: { y: 0, h: 10 } }) as never;
  const hero = (c: string) => ({ character: characterId(c), xp: 0 });
  const base = arcadeSetup(pick, 1);
  const twoVsTwo = { ...base, p1: [hero('sindarosa'), hero('pax')], p2: [hero('pax'), hero('sindarosa')] };
  const foeOf = (call: number): unknown => vi.mocked(scriptedProfileFor).mock.calls[call]?.[1].id;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(scriptedProfileFor).mockClear();
  });

  it('side 1 indexes its heroes from setup.p1.length, side 0 from 0', () => {
    const seen: unknown[] = [];
    vi.spyOn(ScriptedAI.prototype, 'observe').mockImplementation(function (this: unknown) {
      seen.push(this);
      return 0;
    });
    const side1 = arcadeBot(twoVsTwo, 1);
    side1.observe(view(2), 0);
    side1.observe(view(3), 1);
    expect(seen[0]).not.toBe(seen[1]);
    seen.length = 0;
    const side0 = arcadeBot(twoVsTwo, 0);
    side0.observe(view(0), 0);
    side0.observe(view(1), 1);
    expect(seen[0]).not.toBe(seen[1]);
  });

  it('the foe is the other side lead; an empty other team falls back to its own lead', () => {
    arcadeBot(twoVsTwo, 0);
    expect(foeOf(0)).toBe('pax');
    vi.mocked(scriptedProfileFor).mockClear();
    arcadeBot({ ...base, p1: [hero('sindarosa')], p2: [] }, 0);
    expect(foeOf(0)).toBe('sindarosa');
  });

  it('a 1v1 bot is the lone scripted AI, built for its own side against the other lead', () => {
    const bot = arcadeBot({ ...base, p1: [hero('sindarosa')], p2: [hero('pax')] }, 1);
    expect(bot).toBeInstanceOf(ScriptedAI);
    expect(bot.id).toBe('arcade-ai');
    expect(vi.mocked(scriptedProfileFor)).toHaveBeenCalledTimes(1);
    const [mine, foe] = vi.mocked(scriptedProfileFor).mock.calls[0] ?? [];
    expect([mine?.id, foe?.id]).toEqual(['pax', 'sindarosa']);
  });
});
