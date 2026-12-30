import type { MatchSetup, Transport } from '@core/index';
import { el } from '@ui/dom';
import type { ArenaAudio } from '../audio/arena-audio';
import { STOPPED_EVENT } from '../boot/game-guard';
import type { GameHandle } from './game-handle';
import type { ArenaLaunch } from '../scenes/launch';
import { inVisualOrder, isMeleeRace, touchButtons, watchTouch } from './touch-controls';
import { getUiFlags } from '../platform/flags';
import { getPrefs } from '../platform/a11y/prefs';
import { retryLoad } from '../platform/retry-load';
import { mountArenaPan } from '../fx/arena-pan';
import { mountAimIndicator } from '../fx/aim-view';
import { parseMatchTicks } from './online-arena-matchticks';
import { mountBattleSound } from './battle-sound';

/**
 * Starts the arena of an online quick match inside `node` (it began as a copy of the launch block of the retired peer-to-peer screen): dev hooks (`?ff=netbot`, `?netsim=`, `?matchticks=`), touch overlays, the panning view and the
 * session timing the service announced. The caller destroys the game with `destroyGame(game, holder)`.
 */
/** Class the arena host (and the quick screen root) carries while a match is live; online-screen.css and main/22-online-live.css style it by this name. */
export const ONLINE_LIVE_CLASS = 'onlineLive';

/** A module constant (not a function) so the bundler folds it and drops the dev-only branches, and their dynamic imports, from production builds. */
const DEV_HOOKS: boolean = import.meta.env.DEV || import.meta.env.MODE === 'test';

/** `?matchticks=N` (dev and test builds only): end the match as a draw at tick N. */
function matchTicksParam(): number | undefined {
  if (!DEV_HOOKS) return undefined;
  return parseMatchTicks(new URLSearchParams(window.location.search).get('matchticks'));
}

/** `?stallticks=N` (dev and test builds only): the lockstep stall timeout in session ticks, so a test rig under CPU load is not ended by the default 250 (about 5 s). Production keeps the default. */
function stallTicksParam(): number | undefined {
  if (!DEV_HOOKS) return undefined;
  return parseMatchTicks(new URLSearchParams(window.location.search).get('stallticks'));
}

type Net = NonNullable<ArenaLaunch['net']>;

export interface OnlineArenaOptions {
  readonly node: HTMLElement;
  readonly setup: MatchSetup;
  readonly side: 0 | 1;
  readonly match: number;
  readonly input: Transport;
  readonly inputDelay?: number;
  readonly batchEvery?: number;
  readonly onDecided?: NonNullable<ArenaLaunch['onDecided']>;
  readonly onEnd: NonNullable<ArenaLaunch['onEnd']>;
  readonly onStatus: NonNullable<Net['onStatus']>;
  /** The game's own guard closed it and put its error screen in `node` (boot/game-guard.ts). */
  readonly onStopped?: () => void;
}

export interface OnlineArena {
  readonly game: GameHandle;
  readonly holder: HTMLElement;
}

export async function launchOnlineArena(o: OnlineArenaOptions): Promise<OnlineArena> {
  const { setup, side } = o;
  const matchTicks = matchTicksParam();
  const stallTicks = stallTicksParam();
  const sim = DEV_HOOKS && new URLSearchParams(window.location.search).has('netsim') ? import('../net/netsim') : Promise.resolve(undefined);
  const bot = DEV_HOOKS && getUiFlags(window.location.search).netbot ? import('./arcade-setup').then((m) => m.arcadeBot(setup, side)) : Promise.resolve(undefined);
  const [{ createGame }, agent, netsimMod] = await Promise.all([retryLoad(() => import('../boot/phaser-config')), bot, sim]);
  const netsim = netsimMod?.netsimFromSearch(window.location.search, true);
  const holder = el('div');
  holder.id = 'game';
  o.node.append(holder);
  o.node.classList.add(ONLINE_LIVE_CLASS);
  const mine = side === 0 ? setup.p1 : setup.p2;
  const buttons = touchButtons(mine.length >= 3 ? 3 : mine.length === 2 ? 2 : 1, mine.map((m) => isMeleeRace(m.character)));
  let sound: ArenaAudio | undefined;
  const launch: ArenaLaunch = {
    setup,
    arcadeView: (arena, v, alpha) => {
      sound = arena.audio;
      watchTouch(buttons, v, side);
      mountAimIndicator(arena, v, alpha);
      mountArenaPan(arena, v, alpha, () => getPrefs().reduceMotion, alpha);
      mountBattleSound(arena, v); // the synth cues a local fight has
    },
    ...(o.onDecided === undefined ? {} : { onDecided: o.onDecided }),
    onEnd: o.onEnd,
    net: {
      side,
      match: o.match,
      ...(o.inputDelay === undefined ? {} : { inputDelay: o.inputDelay }),
      ...(o.batchEvery === undefined ? {} : { batchEvery: o.batchEvery }),
      ...(matchTicks === undefined ? {} : { tickLimit: matchTicks }),
      ...(stallTicks === undefined ? {} : { timeoutTicks: stallTicks }),
      input: netsim === undefined || netsimMod === undefined ? o.input : new netsimMod.NetsimTransport(o.input, netsim),
      ...(agent === undefined ? {} : { agent }),
      onStatus: (status, session) => {
        // A lost or out-of-step fight never reaches the Arena's match end, which stops the music, and the arena stays up.
        if ((status === 'forfeit' || status === 'desync') && sound) {
          sound.audio.cutUntil = Number.POSITIVE_INFINITY;
          sound.audio.updateDuck();
        }
        o.onStatus(status, session);
      },
    },
  };
  let game: GameHandle;
  try {
    game = createGame(holder, launch);
  } catch (e) {
    // Phaser refused to start: the caller says so, and no empty screen-sized box stays under its words.
    holder.remove();
    o.node.classList.remove(ONLINE_LIVE_CLASS);
    throw e;
  }
  if (o.onStopped !== undefined) game.events.once(STOPPED_EVENT, o.onStopped);
  holder.append(...inVisualOrder(buttons));
  return { game, holder };
}
