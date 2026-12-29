/**
 * What the random fights hold against the sim after a drawn frame: every shown object, and the HUD's bars, meters, timer,
 * pips, orbs and assist chips. Used by random-fight-testkit.ts.
 */
import { assistView, type RenderView, type SimWorld } from '@core/index';
import { meterCaption } from '../hud/arcade-hud';
import { collectSide } from '../hud/bars';
import { MAGIC_PER_ORB } from '../hud/magic-orbs';
import { orbsWord } from '../hud/magic-orbs-view';
import { roundState } from '../hud/round-view';
import { timerStyle } from '../hud/round-announcer';
import { ceilSecs } from '../hud/stun-secs';
import { heroName } from '../hud/tag-fx';
import type { Hud } from './Hud';
import type { Obj } from './fake-arena-phaser-testkit';

export type Add = (what: string, detail?: string) => void;

export const BAD_WORDS = /NaN|undefined|Infinity|\[object|\bnull\b/;
/** Which arguments of a graphics call are sizes or radii (never negative), and which an alpha (0 to 1). */
const SIZES: Readonly<Record<string, readonly number[]>> = { fillRect: [2, 3], strokeRect: [2, 3], fillRoundedRect: [2, 3], strokeRoundedRect: [2, 3], fillEllipse: [2, 3], strokeEllipse: [2, 3], fillCircle: [2], strokeCircle: [2], slice: [2], arc: [2], lineStyle: [0] };
const ALPHAS: Readonly<Record<string, number>> = { fillStyle: 1, lineStyle: 2 };

/** Every shown object: sane numbers, sane words. */
export function checkShown(objects: Set<Obj>, add: Add): void {
  for (const o of objects) {
    const n = (k: string): number => o[k] as number;
    if (o.kind === 'graphics') {
      const ops = Array.isArray(o['ops']) ? (o['ops'] as unknown[][]) : [];
      if (ops.length > 6000) add('a graphics grows without a clear', `${String(ops.length)} calls`);
      for (const op of ops) {
        const [name, ...args] = op as [string, ...unknown[]];
        for (const i of SIZES[name] ?? []) if ((args[i] as number | undefined ?? 0) < -1e-9) add(`graphics.${name} given a negative size`, JSON.stringify(args));
        const a = ALPHAS[name] === undefined ? undefined : args[ALPHAS[name]] as number | undefined;
        if (a !== undefined && (a < -1e-9 || a > 1 + 1e-9)) add(`graphics.${name} given an alpha outside 0..1`, JSON.stringify(args));
      }
    }
    if (!o.visible) continue;
    if (!(o.alpha >= -1e-9)) add(`${o.kind} shown with a negative alpha`, `${o.texture.key} ${String(o.alpha)}`);
    if (n('width') < 0 || n('height') < 0) add(`${o.kind} shown with a negative size`, `${o.texture.key} ${String(n('width'))}x${String(n('height'))}`);
    if (o.kind === 'text' && o.alpha > 0) {
      const t = String(o['text']);
      if (BAD_WORDS.test(t)) add('text shows a bad word', t);
      if (/(^|[\s(])-\d+(?![\d%])/.test(t)) add('text shows a negative count', t);
    }
  }
}

export const shownWords = (objects: Set<Obj>): string[] => [...objects].filter((o) => o.kind === 'text' && o.visible && o.alpha > 0 && String(o['text']).trim() !== '').map((o) => String(o['text']));

type Text = { text: string; visible: boolean } | undefined;
interface HudParts {
  lifeRow: { labels: Text[]; meterTexts: Text[] };
  magicOrbs: { texts: Text[] };
  assistIndicator: { texts: Text[] };
}

/** The bars, meters, timer, pips, orbs and assist chips against the sim. */
export function checkHud(hud: Hud, view: RenderView, world: SimWorld, meters: readonly { hold?: boolean }[], add: Add): void {
  const ar = view.arcade();
  if (!ar) return;
  const parts = hud as unknown as HudParts;
  for (const team of [0, 1] as const) {
    const { active } = collectSide(view, team);
    const label = parts.lifeRow.labels[team]?.text ?? '';
    if (active) {
      const life = /(\d+)(?:\/(\d+))?/.exec(label);
      if (Number(life?.[1]) !== Math.max(0, Math.ceil(active.hp)) || (life?.[2] !== undefined && Number(life[2]) !== Math.round(active.maxHp))) add('life line disagrees with the sim', `"${label}" for ${String(active.hp)}/${String(active.maxHp)}`);
      const named = /^([A-Z][A-Z' -]*?)(…)?\s/.exec(label)?.[1];
      if (named && !heroName(active.sprite).toUpperCase().startsWith(named)) add('life line names another hero', `"${label}" for ${heroName(active.sprite)}`);
    } else if (label !== '' && !label.endsWith('K.O.')) add('life line with no hero in play', label);
    const meter = parts.lifeRow.meterTexts[team]?.text;
    const v = ar.meter[team];
    const hold = meters[team]?.hold;
    if (meter !== undefined && meter !== meterCaption(v, false, hold) && meter !== meterCaption(v, true, hold)) add('super meter words disagree with the sim', `"${meter}" for ${String(v)}`);
    const orbs = parts.magicOrbs.texts[team];
    if (orbs?.visible && orbs.text !== orbsWord(Math.min(3, Math.floor(Math.max(0, ar.magic[team]) / MAGIC_PER_ORB)))) add('magic orb count disagrees with the sim', `"${orbs.text}" for ${String(ar.magic[team])}`);
    const chip = parts.assistIndicator.texts[team];
    const secs = /^ASSIST (\d+)s/.exec(chip?.visible ? chip.text : '')?.[1];
    const readyIn = assistView(world.state)[team]?.readyIn ?? 0;
    if (secs !== undefined && Number(secs) !== ceilSecs(readyIn)) add('assist count disagrees with the sim', `${secs}s for ${String(readyIn)} ticks`);
  }
  const round = roundState(hud);
  if (!round) return;
  if (ar.round > 0 && round.timer !== timerStyle(ar.timer, ar.sudden).text) add('round timer disagrees with the sim', `${round.timer} for ${String(ar.timer)}`);
  if (round.won[0] !== ar.roundsWon[0] || round.won[1] !== ar.roundsWon[1]) add('round pips disagree with the sim', `${round.won.join('-')} for ${ar.roundsWon.join('-')}`);
}
