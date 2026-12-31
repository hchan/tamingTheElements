import {
  ALL_ABILITIES,
  ABILITY_NAMES,
  BEATS,
  CAPTURE_HEALTH_FRACTION,
  CHARACTERS,
  CHARACTER_TEXT,
  DEFAULT_DIFFICULTY,
  ELEMENTS,
  SNAG_NAME,
  abilitiesFor,
  combatantStats,
  describeAbility,
  renderAbilityDescription,
} from '@core/menu-index';
import { followSave, focusAgain } from './follow-save';
import type { AbilityDef, AbilityDefB, ChapterNumber, CombatantStats, Element, GarrisonEntry, SaveV2 } from '@core/menu-index';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { announceLater, el, statusEl } from '../dom';
import { focusHeading } from '../keyboard';
import { FIREBALL_START, abilityNote, fireballDamageWords } from './ability-words';
import { avatarCss } from './garrison';
import type { LoadFailure } from './garrison';
import type { Screen, ScreenFactory } from './screen';

export interface AbilityView {
  readonly id: string;
  readonly name: string;
  /** One plain-text line per stat, from describe.ts. */
  readonly lines: readonly string[];
}

interface CharacterDetailsView {
  readonly name: string;
  readonly description: string;
  readonly level: number;
  readonly xp: number;
  readonly element: Element;
  readonly alignment: string;
  readonly maxHealth: number;
  readonly speed: number;
  readonly abilities: readonly AbilityView[];
  /** Elements this character's element beats / loses to. */
  readonly strongAgainst: readonly Element[];
  readonly weakAgainst: readonly Element[];
}

const ABILITY_DEFS: ReadonlyMap<string, AbilityDef | AbilityDefB> = new Map(
  ALL_ABILITIES.map((a) => [a.id as string, a]),
);

/** What one hero's battle multiplies an ability's damage and heal by (`combatantStats`: level, then difficulty). */
type Scale = Pick<CombatantStats, 'damageMultiplier' | 'healMultiplier'>;

/** The garrison's Snag (core id `capture`): the legacy string names neither the health rule nor the victory rule. */
const SNAG_LINE = `Fire it when the enemy is at ${String(CAPTURE_HEALTH_FRACTION * 100)}% health or less: if the shot hits and you win the fight, that enemy joins your garrison. The Eternal Void cannot be snagged.`;

/**
 * Steal Health heals the damage done times the caster's heal multiplier (`meleeSystem`, `computeHeal`), which the legacy string
 * leaves out. Kept as it is when the multiplier rounds to 1.
 */
function stealHealthWords(healMultiplier: number): { additional?: string } {
  const times = Math.round(healMultiplier * 10) / 10;
  return times === 1 ? {} : { additional: `Will heal you for ${String(times)} times the damage done` };
}

/** Plain-text lines from the legacy HTML-ish description (no markup reaches the DOM). `scale`: the battle's multipliers. */
export function descriptionLines(def: AbilityDef | AbilityDefB, level: number, scale?: Scale): string[] {
  if (def.kind === 'capture') return [SNAG_LINE, `Cooldown : ${String(def.cooldownMs)}ms`];
  const note = abilityNote(def.id);
  const d = { ...describeAbility(def, level), ...(note !== undefined && { additional: note }) };
  const scaled =
    scale === undefined
      ? d
      : {
          ...d,
          ...(d.damage !== undefined && { damage: Math.floor((def.damage ?? 0) * scale.damageMultiplier) }),
          ...(d.heal !== undefined && { heal: Math.floor((def.heal ?? 0) * scale.healMultiplier) }),
          ...((def.id as string) === 'steal-health' && stealHealthWords(scale.healMultiplier)),
        };
  return renderAbilityDescription(scaled)
    .split('<br/>')
    .map((s) => s.trim().replace(/^Addtional info/, 'Additional info')) // describe.ts keeps the legacy label, pinned by parity
    .filter((s) => s !== '')
    .map((s) => ((def.id as string) === 'fireball' && s.startsWith('Damage :') ? fireballLine(def, scale) : s));
}

/** Fireball's data damage is what it reaches in flight, not what it hits for: say the figure it starts from. */
function fireballLine(def: AbilityDef | AbilityDefB, scale?: Scale): string {
  const upClose = (def.damage ?? 0) * FIREBALL_START * (scale?.damageMultiplier ?? 1);
  return `Damage : ${fireballDamageWords(String(Math.round(upClose)))}`;
}

export function elementRelations(element: Element): {
  strongAgainst: Element[];
  weakAgainst: Element[];
} {
  const beaten = BEATS[element];
  return {
    strongAgainst: beaten === undefined ? [] : [beaten],
    weakAgainst: ELEMENTS.filter((e) => BEATS[e] === element),
  };
}

type Member = Pick<GarrisonEntry, 'id' | 'characterName' | 'experience'>;

function spriteOf(entry: Member | undefined): string {
  const slug = (entry?.characterName ?? '').toLowerCase().replace(/ /g, '-');
  return CHARACTERS.find((c) => c.id === slug)?.sprite ?? 'dummyTarget';
}

export function findGarrisonEntry(
  save: { readonly garrison: readonly Member[] },
  id: string | null,
): Member | undefined {
  return id === null ? undefined : save.garrison.find((g) => g.id === id);
}

/**
 * Pure view-model; undefined when the character name is not in the data tables. Health, damage and heal are what the hero
 * brings into a garrison battle, so they take the save's difficulty like `createMatch` does for the player side.
 */
export function characterDetails(
  entry: Member,
  chapter: ChapterNumber,
  difficulty: number = DEFAULT_DIFFICULTY,
): CharacterDetailsView | undefined {
  const slug = entry.characterName.toLowerCase().replace(/ /g, '-');
  const def = CHARACTERS.find((c) => c.id === slug);
  if (def === undefined) return undefined;
  const stats = combatantStats(def, entry.experience, 'player', difficulty);
  const { level } = stats;
  const abilities: AbilityView[] = [];
  for (const id of abilitiesFor(def, chapter, 'player')) {
    const a = ABILITY_DEFS.get(id);
    if (a === undefined) continue;
    const name = a.kind === 'capture' ? SNAG_NAME : (ABILITY_NAMES.get(id) ?? id);
    abilities.push({ id, name, lines: descriptionLines(a, level, stats) });
  }
  return {
    name: CHARACTER_TEXT.get(def.id)?.name ?? entry.characterName,
    description: CHARACTER_TEXT.get(def.id)?.description ?? '',
    level,
    xp: entry.experience,
    element: def.element,
    alignment: def.alignment,
    // Rounded as the battle's "Life" readout rounds it.
    maxHealth: Math.round(stats.maxHealth),
    speed: def.speed,
    abilities,
    ...elementRelations(def.element),
  };
}

interface CharacterDetailsDeps {
  /** Reads the real save (the IndexedDB store, not the local-storage mirror); null when absent, a LoadFailure (or a rejection) when unreadable. */
  readonly load: () => Promise<SaveV2 | LoadFailure | null>;
}

const FAILED: LoadFailure = { loadFailed: true };

function browserDeps(): CharacterDetailsDeps {
  const store = createSaveStore(() => Date.now());
  return {
    load: () =>
      store.load().then(
        (r): SaveV2 | LoadFailure | null => (r.ok ? r.value : FAILED),
        (): LoadFailure => FAILED,
      ),
  };
}

export function characterDetailsScreen(deps?: CharacterDetailsDeps): ScreenFactory {
  return (param): Screen => {
    let node: HTMLElement | null = null;
    let unfollow: (() => void) | null = null;
    return {
      mount(container) {
        const page = el('div', 'menuPage');
        node = page;
        container.append(page);
        const backLink = (): HTMLElement => {
          const back = el('a', 'menuLink', 'Back');
          back.setAttribute('href', '#garrison');
          return back;
        };
        /** The parts of a save this page draws. */
        const drawnKey = (save: SaveV2 | null): string => JSON.stringify(save === null ? null : [save.chapter, save.difficulty, findGarrisonEntry(save, param)]);
        let shown: string | null = null;
        const draw = (save: SaveV2 | LoadFailure | null): void => {
          if (node !== page) return;
          if (save !== null && 'loadFailed' in save) {
            const status = statusEl('div');
            announceLater(status, 'Could not load your heroes. Try again.');
            const retry = el('button', undefined, 'Retry');
            retry.type = 'button';
            retry.addEventListener('click', () => {
              page.replaceChildren();
              start();
            });
            page.append(status, retry, backLink());
            if (document.activeElement === document.body) retry.focus(); // the pressed Retry went away with the old page
            return;
          }
          shown = drawnKey(save);
          const entry = save === null ? undefined : findGarrisonEntry(save, param);
          const v = save === null || entry === undefined ? undefined : characterDetails(entry, save.chapter as ChapterNumber, save.difficulty);
          if (v === undefined) {
            page.append(el('h1', 'heading', 'Unknown character'));
          } else {
            page.append(el('h1', 'heading', v.name));
            const portrait = el('div', 'garrisonAvatar detailAvatar');
            portrait.style.backgroundImage = avatarCss(spriteOf(entry));
            portrait.setAttribute('aria-hidden', 'true');
            page.append(portrait);
            if (v.description !== '') page.append(el('p', 'raceDescription', v.description));
            const stats = el('div', 'characterStats');
            stats.append(
              el('div', undefined, `Level ${String(v.level)}`),
              el('div', undefined, `XP ${String(v.xp)}`),
              el('div', `element-${v.element}`, `Element: ${v.element}`),
              el('div', undefined, `Alignment: ${v.alignment}`),
              el('div', undefined, `Health: ${String(v.maxHealth)}`),
              el('div', undefined, `Speed: ${String(v.speed)}`),
            );
            page.append(stats);
            const rel = el('div', 'characterRelations');
            rel.append(
              el('div', undefined, `Strong against: ${v.strongAgainst.join(', ') || 'none'}`),
              el('div', undefined, `Weak against: ${v.weakAgainst.join(', ') || 'none'}`),
            );
            page.append(rel);
            for (const a of v.abilities) {
              const box = el('div', 'characterAbility');
              box.append(el('h2', 'heading', a.name));
              for (const line of a.lines) box.append(el('div', undefined, line));
              page.append(box);
            }
          }
          page.append(backLink());
          // The router looked for a heading before this one existed, and a retry removed the focused button.
          if (document.activeElement === document.body) focusHeading(page);
        };
        const d = deps ?? browserDeps();
        const start = (): void => {
          void d.load().then(draw, () => { draw(FAILED); });
        };
        start();
        unfollow = followSave(d.load, (save) => {
          if (node !== page || shown === null || (save !== null && 'loadFailed' in save) || drawnKey(save) === shown) return;
          focusAgain(page, () => {
            page.replaceChildren();
            draw(save);
          });
        });
      },
      unmount() {
        unfollow?.();
        node?.remove();
        node = null;
      },
    };
  };
}
