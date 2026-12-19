// Hoisted state and mock factories for the replay viewer DOM tests (split from replay-viewer.dom.test.ts).
// Kept free of any './replay-viewer' import so a vi.mock factory can import it without a cycle.
import type { ArenaLaunch } from '../scenes/launch';

export const h = {
  webgl: true,
  created: [] as Array<{ host: HTMLElement; launch: ArenaLaunch; destroyed: boolean }>,
  validate: undefined as undefined | ((r: unknown) => unknown),
  parse: undefined as undefined | ((t: string) => unknown),
};

export const webglMock = (): { detectWebgl: () => boolean } => ({ detectWebgl: () => h.webgl });

export const phaserConfigMock = (): Record<string, unknown> => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroyed: false,
      destroy() {
        g.destroyed = true;
        queueMicrotask(() => once?.());
      },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h.created.push(g);
    return g;
  },
});

export const lazyIndexMock = (): Record<string, unknown> => ({
  validateReplay: (r: unknown) => (h.validate ? h.validate(r) : { ok: true, value: r }),
  parseReplayChecked: (t: string) => (h.parse ? h.parse(t) : { ok: true, value: JSON.parse(t) as unknown }),
  serializeReplay: (r: unknown) => JSON.stringify(r),
  setupFromHeader: (hd: unknown) => ({ fromHeader: hd }),
});
