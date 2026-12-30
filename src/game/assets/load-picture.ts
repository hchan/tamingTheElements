/**
 * Every picture the game asks Phaser for goes through `loadPicture`, so a request that never answers cannot hold a loading
 * bar, and the fight, for ever. The limit is on silence, not on the whole download: the big sheets take far longer than that
 * on a slow line, and Phaser's own `timeout` would cut them off. Sounds are small and use that one (scenes/Preload.ts).
 */
import type Phaser from 'phaser';

/** A try ends when the loader has heard nothing for this long. Phaser makes three, then gives the picture up. */
const PICTURE_SILENCE_MS = 15_000;

/** `Phaser.Loader.FILE_LOADING`: asked for and not yet fully downloaded. */
const FILE_LOADING = 11;

/** `Phaser.Loader.Events` that show the network is still delivering. */
const SIGNS_OF_LIFE = ['fileprogress', 'load'];

const watches = new WeakMap<Phaser.Loader.LoaderPlugin, () => void>();

function endHung(load: Phaser.Loader.LoaderPlugin): void {
  for (const file of [...load.inflight]) {
    const request = file.xhrLoader;
    if (file.type !== 'image' || file.state !== FILE_LOADING || !request) continue;
    file.resetXHR(); // first, so the aborted request reports nothing
    request.ontimeout = null;
    request.abort();
    (file.onError as () => void).call(file); // Phaser's own path: the next try, or the file is given up
  }
}

function watch(load: Phaser.Loader.LoaderPlugin): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // A destroyed game nulls the loader's queues; there is nothing left to watch.
      if (!(load.inflight as unknown)) { timer = undefined; return; }
      endHung(load);
      // Stops by itself once nothing is wanted (also after a scene shutdown, which empties both sets).
      if (load.inflight.size > 0 || load.list.size > 0) arm();
      else timer = undefined;
    }, PICTURE_SILENCE_MS);
  };
  for (const event of SIGNS_OF_LIFE) load.on(event, () => { if (timer !== undefined) arm(); });
  return arm;
}

/** `load.image` with the time limit above. */
export function loadPicture(load: Phaser.Loader.LoaderPlugin, key: string, url: string): void {
  load.image(key, url);
  // Test stubs of the loader have no queues to watch.
  if (!(load.inflight as unknown)) return;
  let arm = watches.get(load);
  if (!arm) {
    arm = watch(load);
    watches.set(load, arm);
  }
  arm();
}
