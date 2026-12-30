import Phaser from 'phaser';
import { arenaPacksOnly, deferUnusedArt, loadAudioFor, manifestToLoadList, soundUrls } from '../assets/load-list';
import { ACTION_SHEET } from '../hud/action-bar';
import { AI_ICON_SLOTS, aiIconKey, aiIconUrl } from '../hud/ability-icon-art';
import { PAINT_TEXTURE, PAINT_URL, STAGE_TEXTURE, STAGE_URL, TILE_TEXTURE, TILE_URL } from './launch';
import { PRELOAD_READY } from './launch';
import { addStandIn } from '../boot/missing-art';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, fitScene } from '../boot/viewport';
import { loadPicture } from '../assets/load-picture';

export { PRELOAD_READY };

/** How long one try at a sound may take. Phaser makes three, then the fight opens without that sound. */
const SOUND_WAIT_MS = 15_000;

/**
 * Loads every manifest asset with a progress bar, then emits PRELOAD_READY on the game events. A picture that failed is asked
 * for once more; the keys still missing go out with the event, and those the game would draw as a green box get a stand-in.
 * Audio unlock is left to Phaser's WebAudio manager (first touch/click/keydown); we never block on it.
 */
export class Preload extends Phaser.Scene {
  /** Key and URL of every picture the game needs (not the loading screen's own key art). */
  private readonly pictures = new Map<string, string>();

  constructor() {
    super('Preload');
  }

  preload(): void {
    fitScene(this);
    const width = LOGICAL_WIDTH;
    const height = LOGICAL_HEIGHT;
    const barW = width / 2;
    const x = (width - barW) / 2;
    const y = height / 2;
    this.add.rectangle(x + barW / 2, y, barW + 4, 24).setStrokeStyle(2, 0xffffff);
    const bar = this.add.rectangle(x, y, 0, 18, 0xffffff).setOrigin(0, 0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => {
      bar.width = barW * p;
    });

    // The key art is queued first and goes up behind the bar as soon as it lands, so the loading screen is never a bare black bar.
    const base = import.meta.env.BASE_URL;
    loadPicture(this.load, 'loadart', `${base}assets/img/menu/keyart-hires-lo.webp`);
    this.load.once(`${Phaser.Loader.Events.FILE_KEY_COMPLETE}image-loadart`, () => {
      const art = this.add.image(width / 2, height / 2, 'loadart').setDepth(-10).setAlpha(0.85);
      art.setScale(Math.max(width / art.width, height / art.height));
    });

    const testBuild = import.meta.env.DEV || import.meta.env.MODE === 'test';
    const search = window.location.search;
    for (const e of manifestToLoadList(import.meta.env.BASE_URL, undefined, loadAudioFor(testBuild, search), arenaPacksOnly(testBuild, search), deferUnusedArt(testBuild, search))) {
      if (e.kind === 'image') this.picture(e.key, e.url);
      // A sound is optional: without a limit, one request that never answers holds the bar, and the fight, for ever.
      else this.load.audio(e.key, soundUrls(e.url), undefined, { responseType: 'arraybuffer', timeout: SOUND_WAIT_MS });
    }
    // The generated action-bar icon sheet (tools/assets/hud-gen/actions.py), outside the manifest.
    this.picture(ACTION_SHEET, `${import.meta.env.BASE_URL}assets/img/hud/actions.png`);
    for (const slot of AI_ICON_SLOTS) this.picture(aiIconKey(slot), `${import.meta.env.BASE_URL}${aiIconUrl(slot)}`);
    // The stage art (skyline and crowd, painted floor, floor details) is loaded here, before the bar ends, so the arena never shows
    // a bare dark floor that the art then pops into; the terrain view finds the textures present and skips its own lazy load.
    for (const [key, url] of [[STAGE_TEXTURE, STAGE_URL], [PAINT_TEXTURE, PAINT_URL], [TILE_TEXTURE, TILE_URL]] as const) this.picture(key, `${import.meta.env.BASE_URL}assets/${url}`);
  }

  private picture(key: string, url: string): void {
    this.pictures.set(key, url);
    loadPicture(this.load, key, url);
  }

  create(): void {
    // Read from the texture cache, not from `loaderror`: a file that arrives but cannot be decoded emits none.
    const failed = this.missing();
    if (failed.length === 0) {
      this.ready();
      return;
    }
    for (const [key, url] of failed) loadPicture(this.load, key, url);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { this.ready(); });
    this.load.start();
  }

  private missing(): [string, string][] {
    return [...this.pictures].filter(([key]) => !this.textures.exists(key));
  }

  private ready(): void {
    const missing = this.missing().map(([key]) => key);
    for (const key of missing) addStandIn(this.textures, key);
    this.game.events.emit(PRELOAD_READY, missing);
  }
}
