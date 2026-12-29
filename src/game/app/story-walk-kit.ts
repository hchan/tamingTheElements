// The player of the seeded random story walk (story-walk.dom.test.ts) and what the story should hold. Not a test file.
// It picks heroes, fights, loses, Snags, leaves and begins chapters through the real screens; the fight itself is faked.
import { levelFromXp, type MatchSetup, type SaveV2 } from '@core/menu-index';
import { titleForChapter } from '@ui/screens/titles';
import { buttonSaying, click, fightNow, goTo, pressNow, rest, type Database } from './career-walk-kit';
import { openModals, visible } from './menu-walk-kit';

export interface Hero { readonly id: string; readonly name: string; readonly xp: number }
export interface Story { readonly chapter: number; readonly heroes: readonly Hero[]; readonly done: boolean }

/** What one won fight should add. */
interface Won {
  readonly hero: string | undefined;
  readonly chapter: number;
  readonly snagged: readonly { readonly name: string; readonly xp: number }[];
  readonly beatBoss: boolean;
}

export interface Walker {
  story: Story;
  db: Database;
  /** Won fights the database would not take: owed by "Retry saving", or by the next fight, until the page goes. */
  owed: Won[];
  /** The last decided fight, for the results screen. */
  last?: { readonly won: boolean; readonly snagged: readonly string[] } | undefined;
  /** The last export, and the story it holds. */
  file?: { readonly text: string; readonly story: Story } | undefined;
  fights: number;
  best: number;
  ending: boolean;
  readonly faults: string[];
}

export const newWalker = (): Walker => ({ story: { chapter: 0, heroes: [], done: false }, db: 'works', owed: [], fights: 0, best: 0, ending: false, faults: [] });

const CAPS: Readonly<Record<number, number>> = { 1: 5, 2: 20, 3: 50, 4: 100 };
const capOf = (chapter: number): number => CAPS[chapter] ?? Number.MAX_SAFE_INTEGER;
const atLevel = (s: Story, level: number): number => s.heroes.filter((h) => levelFromXp(h.xp) === level).length;

/** The chapter's objective as a player reads it, kept apart from the rules under test. */
export function met(s: Story): boolean {
  if (s.chapter === 1) return s.heroes[0] !== undefined && levelFromXp(s.heroes[0].xp) === 5;
  if (s.chapter === 2) return atLevel(s, 10) >= 3;
  if (s.chapter === 3) return atLevel(s, 15) >= 3;
  return s.chapter === 4 && s.done;
}

export async function stored(): Promise<Story | undefined> {
  const { createSaveStore } = await import('../platform/storage/create-save-store');
  const r = await createSaveStore(() => Date.now()).load();
  if (!r.ok) return undefined;
  return storyOf(r.value);
}
const storyOf = (v: SaveV2): Story => ({
  chapter: v.chapter,
  heroes: v.garrison.map((g) => ({ id: g.id, name: g.characterName, xp: g.experience })),
  done: (v as { completeTime?: number | null }).completeTime != null,
});

/** Two heroes of one name and XP look alike to this player: the one of them that gained is the one that fought. */
function twinThatGrew(from: Story, to: Story, id: string): string {
  const me = from.heroes.find((h) => h.id === id);
  const grew = (h: Hero): boolean => (to.heroes.find((x) => x.id === h.id)?.xp ?? h.xp) > h.xp;
  if (!me || grew(me)) return id;
  return from.heroes.find((h) => h.name === me.name && h.xp === me.xp && grew(h))?.id ?? id;
}

/** `to` is `from` after `wins`: each hero's XP within what those fights can give, and each Snagged hero there once. */
function added(from: Story, wins: readonly Won[], to: Story): string[] {
  const lo = new Map(from.heroes.map((h) => [h.id, h.xp]));
  const hi = new Map(lo);
  const snagged: string[] = [];
  let done = from.done;
  for (const w of wins) {
    if (w.beatBoss) done = true;
    snagged.push(...w.snagged.map((h) => `${h.name} ${String(h.xp)}`));
    const h = w.hero === undefined ? undefined : twinThatGrew(from, to, w.hero);
    if (h === undefined || w.chapter === 5) continue;
    lo.set(h, Math.min(capOf(w.chapter), (lo.get(h) ?? 0) + 1));
    hi.set(h, Math.min(capOf(w.chapter), (hi.get(h) ?? 0) + (w.chapter === 1 ? 1 : w.chapter)));
  }
  const out: string[] = [];
  if (to.chapter !== from.chapter) out.push(`a fight moved the chapter ${String(from.chapter)} to ${String(to.chapter)}`);
  if (to.done !== done) out.push(`story done is ${String(to.done)}, played ${String(done)}`);
  for (const h of from.heroes) {
    const now = to.heroes.find((x) => x.id === h.id);
    if (!now) out.push(`${h.name} left the Garrison`);
    else if (now.xp < (lo.get(h.id) ?? 0) || now.xp > (hi.get(h.id) ?? 0)) out.push(`${h.name} has ${String(now.xp)} XP, expected ${String(lo.get(h.id))} to ${String(hi.get(h.id))}`);
  }
  const fresh = to.heroes.filter((h) => !from.heroes.some((x) => x.id === h.id)).map((h) => `${h.name} ${String(h.xp)}`);
  if (fresh.sort().join() !== snagged.sort().join()) out.push(`new heroes [${fresh.join(', ')}], Snagged [${snagged.join(', ')}]`);
  if (new Set(to.heroes.map((h) => h.id)).size !== to.heroes.length) out.push('two heroes share one id');
  return out;
}

const words = (s: Story | undefined): string => (s ? JSON.stringify(s) : 'unreadable');

/** After any step that is not a saved fight or chapter: what is stored is what was played. */
export async function sameAsPlayed(w: Walker): Promise<void> {
  const now = await stored();
  if (words(now) !== words(w.story)) w.faults.push(`stored ${words(now)}\n    played ${words(w.story)}`);
}

/** The save went in: every fight owed is in it. */
async function settleOwed(w: Walker, wins: readonly Won[]): Promise<void> {
  const now = await stored();
  if (!now) { w.faults.push('the save cannot be read after a fight'); return; }
  w.faults.push(...added(w.story, wins, now));
  w.story = now;
  w.owed = [];
}

const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('#garrisonTable > .garrisonRow')];
const at = <T>(list: readonly T[], f: number): T | undefined => list[Math.floor(f * list.length)];
const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

const TARGET: Readonly<Record<number, number>> = { 1: 5, 2: 20, 3: 50 };
/** Those still short of the chapter's level first, the nearest to it ahead: a player finishes what they started. */
const byNeed = (s: Story): Hero[] => {
  const want = TARGET[s.chapter] ?? 0;
  return [...s.heroes].sort((a, b) => Number(a.xp >= want) - Number(b.xp >= want) || b.xp - a.xp);
};

async function garrisonStep(w: Walker, r: () => number): Promise<string> {
  const s = w.story;
  const size = s.chapter <= 2 ? 1 : 3;
  if (r() < 0.12) {
    const any = at(rows(), r());
    if (any) pressNow(any);
  }
  for (const h of byNeed(s).slice(0, size)) {
    if (rows().filter((x) => x.getAttribute('aria-pressed') === 'true').length >= size && size > 1) break;
    const row = document.getElementById(h.id);
    if (row && row.getAttribute('aria-pressed') !== 'true') pressNow(row);
  }
  const mode = r();
  const to = mode < 0.06 ? '#enterPracticeContainer' : s.chapter >= 4 && mode < 0.8 ? '#enterPortalContainer' : '#enterBattlegroundContainer';
  const picked = [...document.querySelectorAll('.teamSlots li span')].map((x) => x.textContent);
  await click(to);
  if (openModals().length > 0) {
    await click('dialog[open] button');
    return `garrison: ${to} not ready with ${picked.join(', ')}`;
  }
  return `garrison: ${to} with ${picked.join(', ')}`;
}

/** The fight on screen must be the one the Garrison asked for, with the heroes as stored. */
function setupFaults(w: Walker, setup: MatchSetup): string[] {
  const out: string[] = [];
  if (setup.chapter !== w.story.chapter) out.push(`fight of chapter ${String(setup.chapter)} in chapter ${String(w.story.chapter)}`);
  const free = [...w.story.heroes];
  for (const m of setup.p1) {
    const i = free.findIndex((h) => h.name.toLowerCase().replace(/ /g, '-') === m.character && h.xp === m.xp);
    if (i < 0) out.push(`fighter ${m.character} at ${String(m.xp)} XP is not in the Garrison`);
    else free.splice(i, 1);
  }
  return out;
}

function heroOf(w: Walker, setup: MatchSetup, slot: number): Hero | undefined {
  const m = setup.p1[slot];
  return m && w.story.heroes.find((h) => h.name.toLowerCase().replace(/ /g, '-') === m.character && h.xp === m.xp);
}

async function fightStep(w: Walker, r: () => number): Promise<string> {
  const f = fightNow();
  const launch = f?.launch;
  if (!launch) return 'no fight';
  const setup = launch.setup as MatchSetup | undefined;
  if (!setup) {
    // The story cinematic.
    if (r() < 0.15) { await goTo('#main'); return 'leave the story'; }
    (launch as unknown as { onEnd: () => void }).onEnd();
    await rest();
    return 'watch the story to the end';
  }
  w.faults.push(...setupFaults(w, setup));
  const how = r();
  if (how < 0.04) { await goTo('#main'); return 'leave the fight'; }
  const winner = how < 0.84 ? 0 : how < 0.92 ? 1 : -1;
  const lowest = byNeed(w.story).map((h) => setup.p1.findIndex((_, i) => heroOf(w, setup, i)?.id === h.id)).find((i) => i >= 0) ?? 0;
  const slot = r() < 0.85 ? lowest : Math.floor(r() * setup.p1.length);
  const practice = setup.p2[0]?.character === 'dummy';
  const want = w.story.heroes.length < 3 ? 0.6 : 0.1;
  const capturedIndices = w.story.chapter < 2 ? [] : setup.p2.flatMap((m, i) => (m.character !== 'eternal-void' && r() < want ? [i] : []));
  const end = { activeSlot: slot, capturedIndices, winner, rounds: [winner === 0 ? 2 : 0, winner === 1 ? 2 : 0] as [number, number] };
  const { CHARACTER_TEXT } = await import('@core/menu-index');
  const nameOf = (id: string): string => [...CHARACTER_TEXT.entries()].find(([k]) => k === id)?.[1].name ?? id;
  const won = winner === 0;
  const win: Won | undefined = won
    ? {
        hero: practice ? undefined : heroOf(w, setup, slot)?.id,
        chapter: w.story.chapter,
        snagged: capturedIndices.map((i) => ({ name: nameOf(setup.p2[i]?.character ?? ''), xp: setup.p2[i]?.xp ?? 0 })),
        beatBoss: setup.p2.some((m) => m.character === 'eternal-void'),
      }
    : undefined;
  w.last = { won, snagged: win?.snagged.map((h) => h.name) ?? [] };
  w.fights++;
  window.dispatchEvent(new Event('tte:fight-over'));
  launch.onDecided?.(end);
  await rest();
  const wins = win ? [...w.owed, win] : w.owed;
  if (w.db === 'failsWrites') w.owed = wins;
  else await settleOwed(w, wins);
  const said = `${practice ? 'practice' : 'fight'}: ${won ? 'won' : 'lost'}${capturedIndices.length > 0 ? `, Snag shot landed on ${String(capturedIndices.length)}` : ''}`;
  if (how > 0.96) { await goTo('#main'); return `${said}, left before the results`; }
  launch.onEnd?.(end);
  await rest();
  w.faults.push(...resultFaults(w));
  return said;
}

/** The results screen just after a fight. */
function resultFaults(w: Walker): string[] {
  const last = w.last;
  const h1 = text('#menu .careerResult h1');
  if (!last) return [];
  const out: string[] = [];
  if (h1 !== (last.won ? 'Victory!' : 'Defeat')) out.push(`results say "${h1}" after a ${last.won ? 'win' : 'loss'}`);
  const lines = [...document.querySelectorAll('#menu .careerResult p')].map((p) => p.textContent);
  const said = lines.flatMap((l) => /^Snagged (.*)!$/.exec(l)?.[1] ?? []);
  if (said.join() !== last.snagged.join()) out.push(`results say Snagged [${said.join()}], played [${last.snagged.join()}]`);
  const failed = document.querySelector('#retrySave') !== null;
  if (failed !== (w.db === 'failsWrites')) out.push(`"Retry saving" is ${failed ? '' : 'not '}shown with the database ${w.db}`);
  // Unsaved, the note is of the fight as it would be saved, which this model does not hold.
  if (!failed) {
    const note = document.querySelector('#objectivesMet') !== null;
    if (note !== (last.won && met(w.story))) out.push(`results ${note ? 'say' : 'do not say'} the objectives are met: ${words(w.story)}`);
  }
  return out;
}

async function advance(w: Walker, button: HTMLButtonElement, twice: boolean): Promise<string> {
  const before = w.story;
  pressNow(button);
  if (twice) pressNow(button);
  await rest();
  if (w.db === 'failsWrites') return 'begin next chapter, refused';
  w.story = { ...before, chapter: before.done ? 5 : before.chapter + 1 };
  await sameAsPlayed(w);
  return `begin chapter ${String(w.story.chapter)}`;
}

/** One thing a player does where they are, mostly the thing that moves the story on. */
export async function playStep(w: Walker, r: () => number): Promise<string> {
  if (fightNow()) return fightStep(w, r);
  const route = window.location.hash;
  if (route === '#garrison' && rows().length > 0) return garrisonStep(w, r);
  if (route === '#victory') {
    const retry = document.querySelector<HTMLButtonElement>('#retrySave');
    if (retry && r() < 0.6) {
      const owed = w.owed;
      pressNow(retry);
      await rest();
      if (w.db !== 'failsWrites' && owed.length > 0) await settleOwed(w, owed);
      return 'retry saving';
    }
    const to = document.querySelector('#objectivesMet') && r() < 0.9 ? '#currentObjectives' : (at(['#garrison', '#garrison', '#garrison', '#currentObjectives', '#main'], r()) ?? '#garrison');
    await click(`#menu a[href="${to}"]`);
    return `results: ${to}`;
  }
  if (route === '#currentObjectives') {
    const begin = buttonSaying('Begin next chapter');
    if (begin && !begin.disabled) return advance(w, begin, r() < 0.3);
    if (await click('#continueToGarrison')) return 'continue to the Garrison';
  }
  await goTo(met(w.story) && r() < 0.8 ? '#currentObjectives' : '#garrison');
  return `go to ${window.location.hash}`;
}

/** A screen that shows the story says what is stored. */
export function screenFaults(w: Walker): string[] {
  const s = w.story;
  const out: string[] = [];
  const route = window.location.hash;
  const menu = document.getElementById('menu');
  if (!menu || fightNow() || document.querySelector('#game')) return out;
  const ways = [...document.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')].filter(visible);
  if (ways.length === 0) out.push(`no way on or back at ${route}: ${menu.innerHTML.slice(0, 200)}`);
  if (route === '#garrison' && document.getElementById('garrisonTable')) {
    const shown = rows().map((x) => `${x.id} ${x.querySelector('.garrisonInfoDiv')?.textContent ?? ''}`).sort();
    const want = s.heroes.map((h) => `${h.id} ${h.name}Level ${String(levelFromXp(h.xp))}XP ${String(h.xp)}`).sort();
    if (shown.length !== want.length || want.some((x, i) => !shown[i]?.startsWith(x))) out.push(`Garrison shows ${shown.join(' / ')}, stored ${want.join(' / ')}`);
    const slots = document.querySelectorAll('.teamSlots li').length;
    if (slots !== (s.chapter <= 2 ? 1 : 3)) out.push(`${String(slots)} team slots in chapter ${String(s.chapter)}`);
    if ((document.querySelector('#enterPortalContainer') !== null) !== s.chapter >= 4) out.push(`Portal wrong in chapter ${String(s.chapter)}`);
  }
  if (route === '#currentObjectives' && menu.querySelector('[aria-busy="false"]') && s.chapter > 0) {
    const page = menu.textContent;
    const has = (x: string): void => { if (!page.includes(x)) out.push(`Objectives do not say "${x}": ${page.slice(0, 300)}`); };
    has(`Chapter ${String(s.chapter)} Objectives`);
    has(`Title: ${titleForChapter(s.chapter) ?? ''}`);
    const begin = buttonSaying('Begin next chapter') !== undefined;
    if (begin !== met(s)) out.push(`"Begin next chapter" is ${begin ? '' : 'not '}offered: ${words(s)}`);
    if (s.chapter === 1 && s.heroes[0]) has(`in your Garrison : ${String(levelFromXp(s.heroes[0].xp))}`);
    if (s.chapter === 2) has(`Garrison size: ${String(s.heroes.length)}`);
    if (s.chapter === 2) has(`Level 10 Characters: ${String(atLevel(s, 10))}`);
    if (s.chapter === 3) has(`Level 15 Characters: ${String(atLevel(s, 15))}`);
    if (s.chapter === 5 && s.done) {
      has('You completed the game!');
      has('Title: Elemental Master');
      w.ending = true;
    }
  }
  if (route.startsWith('#character_')) {
    const h = s.heroes.find((x) => route === `#character_${x.id}`);
    const stats = text('.characterStats');
    if (h && stats && !stats.startsWith(`Level ${String(levelFromXp(h.xp))}XP ${String(h.xp)}`)) out.push(`hero page says "${stats.slice(0, 40)}" for ${h.name} at ${String(h.xp)} XP`);
  }
  return out;
}
