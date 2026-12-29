import '../styles/team-stack.css';
import '../styles/team-reveal.css';
import { getPrefs } from '../../game/platform/a11y/prefs';
import { assistVariantText, stepAssistVariant } from './assist-label';
import { asWritten } from '../dom';

/** One numbered team stack ("1 Starter / 2 Tag / 3 Tag"), rendered from plain props. No pick-model import. */

interface StackHero {
  id: string;
  name: string;
  /** Element id (fire, water, air, earth); tints the lock-in reveal. */
  element?: string;
  /** Short text such as "Melee, 120 life"; optional. */
  stats?: string;
  /** Ability chips: a short mark plus the full text for the title. */
  abilities?: readonly { mark: string; title: string }[];
  /** Spoken summary, set as the title of the ability group. */
  abilitiesTitle?: string;
  /** Assist type text such as "Assist: Anti-air"; set only while assists are on. */
  assist?: string;
  /** Number of assist variants (alpha/beta/gamma); the picker chip is shown only with `assist` set and 2 or more. */
  assistVariants?: number;
}

type StackRowState = 'mine' | 'suggested' | 'empty';

export interface StackRow {
  state: StackRowState;
  hero?: StackHero;
  /** DOM id of the row button (e.g. roster-partner). */
  id?: string;
  /** True on the one row the next pick fills (aria-current="step" plus a visible "Next" tag). */
  pressed?: boolean;
  /** Hidden and disabled (partner rows in 1v1). */
  hidden?: boolean;
}

export interface TeamStackProps {
  /** Side label shown as text, e.g. "P1". */
  side: string;
  /** Accessible group name; defaults to "<side> heroes". */
  label?: string;
  rows: readonly StackRow[];
  /** This stack is the one the next tile click fills. */
  aimed: boolean;
  ready: boolean;
  /** Form field names for the chosen assist variant per row (e.g. assistLead); a hidden input per name carries it in the form data. */
  assistFields?: readonly string[];
  /** The chosen assist variant per hero id, owned by the caller (it outlives this stack); a cycled chip writes it, then calls `onAssist`. */
  assistChoices?: Map<string, number>;
  onAssist?: () => void;
  onRowClick: (index: number) => void;
  onRowRemove: (index: number) => void;
}

export interface TeamStack {
  el: HTMLElement;
  update(props: TeamStackProps): void;
}

export function slotRole(i: number): string {
  return i === 0 ? 'Starter' : 'Tag';
}

/** Spoken summary of a row, used as its tooltip (the button's name is its visible text). */
export function rowLabel(row: StackRow, i: number): string {
  const role = slotRole(i);
  const name = row.hero?.name ?? '';
  const slot = String(i + 1);
  const abil = (row.hero?.abilities ?? []).map((a) => `${a.mark} ${a.title}`).join(', ');
  if (row.state === 'mine' && name) return `Remove ${name} from slot ${slot} (${role})${abil ? `. ${abil}` : ''}`;
  if (row.state === 'suggested' && name) return `Slot ${slot}, ${role}, suggested ${name}`;
  return `Slot ${slot}, ${role}, empty`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

interface RowView {
  li: HTMLLIElement;
  btn: HTMLButtonElement;
  num: HTMLElement;
  role: HTMLElement;
  detail: HTMLElement;
  next: HTMLElement;
  /** Created on first use so an assist-off screen has no button at all. */
  pick?: HTMLButtonElement;
}

function buildRow(): RowView {
  const li = el('li', 'tsItem');
  li.setAttribute('role', 'listitem');
  const btn = el('button', 'rosterSlot tsRow');
  btn.type = 'button';
  const num = el('span', 'tsNum');
  const role = el('span', 'tsRole');
  const detail = el('span', 'tsDetail');
  const next = el('span', 'tsNext', 'Next');
  next.hidden = true;
  const col = el('span', 'tsCol');
  col.append(role, next);
  btn.append(num, col, detail);
  li.append(btn);
  return { li, btn, num, role, detail, next };
}

function fillDetail(d: HTMLElement, row: StackRow): void {
  d.replaceChildren();
  const hero = row.hero;
  if (row.state === 'empty' || !hero) {
    d.append(el('span', 'tsEmpty', 'Empty'));
    return;
  }
  d.append(asWritten(el('span', 'tsName', hero.name)));
  if (row.state === 'suggested') d.append(el('span', 'tsTag', 'Suggested'));
  if (hero.stats) {
    const stats = el('span', 'tsStats', hero.stats);
    stats.title = hero.stats;
    d.append(stats);
  }
  if (hero.abilities && hero.abilities.length > 0) {
    const abil = el('span', 'vsAbilities');
    if (hero.abilitiesTitle) abil.title = hero.abilitiesTitle;
    for (const a of hero.abilities) {
      const chip = el('span', 'vsAbility', `${a.mark} ${a.title}`);
      chip.title = `${a.mark} ${a.title}`;
      abil.append(chip);
    }
    d.append(abil);
  }
  if (row.state === 'mine') {
    const rm = el('span', 'tsRemove', 'Remove');
    d.append(rm);
  }
}

/** The assist type line: a variant picker chip with 2 or more variants, else plain text; hidden without `assist` (assists off). */
function paintAssist(v: RowView, hero: StackHero | undefined, variant: number): void {
  if (!v.pick) {
    if (!hero?.assist) return;
    // A sibling of the row button (a button inside a button is invalid).
    v.pick = el('button', 'vsAbility tsAssist tsAssistPick');
    v.pick.type = 'button';
    v.li.append(v.pick);
  }
  const pick = v.pick;
  const cycles = !!hero?.assist && (hero.assistVariants ?? 0) > 1;
  const text = hero?.assist ? ((cycles ? assistVariantText(hero.id, variant) : undefined) ?? hero.assist) : undefined;
  pick.hidden = text === undefined;
  if (text === undefined) return;
  pick.textContent = cycles ? `\u25C0 ${text} \u25B6` : text;
  pick.disabled = !cycles;
  if (cycles) pick.setAttribute('aria-label', `${text}. Press left or right arrow to change the assist`);
  else pick.setAttribute('aria-label', text);
}

function paintRow(v: RowView, row: StackRow, i: number, variant = 0): void {
  const { li, btn } = v;
  li.hidden = row.hidden === true;
  btn.disabled = row.hidden === true;
  if (row.id) btn.id = row.id;
  else btn.removeAttribute('id');
  btn.dataset.state = row.state;
  btn.classList.toggle('tsSuggested', row.state === 'suggested');
  btn.classList.toggle('tsMine', row.state === 'mine');
  btn.classList.toggle('heroSlotEmpty', row.state === 'empty');
  if (row.hero) btn.dataset.hero = row.hero.id;
  else delete btn.dataset.hero;
  // The name comes from the visible text (axe label-content-name-mismatch); the fuller wording is the tooltip.
  btn.title = rowLabel(row, i);
  if (row.pressed === true) btn.setAttribute('aria-current', 'step');
  else btn.removeAttribute('aria-current');
  v.next.hidden = row.pressed !== true;
  v.num.textContent = String(i + 1);
  v.role.textContent = slotRole(i);
  fillDetail(v.detail, row);
  paintAssist(v, row.hero, variant);
}

function endReveal(b: HTMLElement): void {
  delete b.dataset['reveal'];
  b.classList.remove('tsReveal');
}

/** Mark a slot as just locked. data-reveal is the still cue (glow); the animation class only when motion is allowed. */
function startReveal(b: HTMLElement, element?: string): void {
  b.dataset['reveal'] = element ?? 'neutral';
  b.classList.remove('tsReveal');
  if (getPrefs().reduceMotion) return;
  b.getBoundingClientRect(); // restart the animation if the class was just removed
  b.classList.add('tsReveal');
  b.addEventListener(
    'animationend',
    () => {
      b.classList.remove('tsReveal');
    },
    { once: true },
  );
}

export function teamStack(initial: TeamStackProps): TeamStack {
  const root = el('div', 'teamStack');
  root.setAttribute('role', 'group');
  const head = el('div', 'tsHead');
  const side = el('span', 'tsSide');
  const aimTag = el('span', 'tsAim', 'Aimed');
  const readyTag = el('span', 'tsReady', 'Ready');
  head.append(side, aimTag, readyTag);
  const list = el('ul', 'tsList');
  list.setAttribute('role', 'list');
  root.append(head, list);

  const views: RowView[] = [];
  let props = initial;
  /** Chosen assist variant per hero id on this stack, unless the caller keeps them. */
  const own = new Map<string, number>();
  const variants = (): Map<string, number> => props.assistChoices ?? own;
  /** Last painted lock per row ("" when not locked); the first update only records, so a fresh render never animates. */
  let locked: string[] | null = null;
  const fields = new Map<string, HTMLInputElement>();
  /** Writes each named row's variant ('0' to '2') to its hidden form input. */
  const syncFields = (): void => {
    (props.assistFields ?? []).forEach((name, i) => {
      let input = fields.get(name);
      if (!input) {
        input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        fields.set(name, input);
        root.append(input);
      }
      const hero = props.rows[i]?.hero;
      input.value = String(hero?.assist ? (variants().get(hero.id) ?? 0) : 0);
    });
  };

  const cycleAssist = (i: number, delta: number): void => {
    const hero = props.rows[i]?.hero;
    if (!hero || !hero.assist) return;
    variants().set(hero.id, stepAssistVariant(hero.id, variants().get(hero.id) ?? 0, delta));
    const v = views[i];
    if (v) paintAssist(v, hero, variants().get(hero.id) ?? 0);
    syncFields();
    props.onAssist?.();
  };
  list.addEventListener('click', (e) => {
    const p = views.findIndex((v) => v.pick?.contains(e.target as Node) === true);
    if (p >= 0) {
      if (views[p]?.pick?.disabled === false) cycleAssist(p, 1);
      return;
    }
    const i = views.findIndex((v) => v.btn.contains(e.target as Node));
    if (i >= 0 && views[i]?.btn.disabled === false) props.onRowClick(i);
  });
  list.addEventListener('keydown', (e) => {
    // Alt+Left and Cmd+Left are Back, Ctrl+Shift+Delete clears browsing data: chords are the browser's.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const p = views.findIndex((v) => v.pick === e.target);
      if (p < 0) return;
      e.preventDefault();
      cycleAssist(p, e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    if (e.repeat) return;
    const i = views.findIndex((v) => v.btn === e.target);
    if (i < 0 || props.rows[i]?.state !== 'mine') return;
    e.preventDefault();
    props.onRowRemove(i);
  });

  function update(next: TeamStackProps): void {
    props = next;
    while (views.length < next.rows.length) {
      const v = buildRow();
      views.push(v);
      list.append(v.li);
    }
    while (views.length > next.rows.length) views.pop()?.li.remove();
    const prev = locked;
    const now = next.rows.map((r) => (r.state === 'mine' && r.hero ? r.hero.id : ''));
    locked = now;
    next.rows.forEach((row, i) => {
      const v = views[i];
      if (!v) return;
      paintRow(v, row, i, variants().get(row.hero?.id ?? '') ?? 0);
      const id = now[i] ?? '';
      if (prev !== null && id !== '' && prev[i] !== id) startReveal(v.btn, row.hero?.element);
      else if (id === '') endReveal(v.btn);
    });
    syncFields();
    side.textContent = next.side;
    aimTag.hidden = !next.aimed;
    readyTag.hidden = !next.ready;
    root.classList.toggle('tsAimed', next.aimed);
    root.classList.toggle('tsIsReady', next.ready);
    if (next.aimed) root.setAttribute('aria-current', 'true');
    else root.removeAttribute('aria-current');
    root.setAttribute(
      'aria-label',
      `${next.label ?? `${next.side} heroes`}${next.aimed ? ', aimed' : ''}${next.ready ? ', ready' : ''}`,
    );
  }

  update(initial);
  return { el: root, update };
}
