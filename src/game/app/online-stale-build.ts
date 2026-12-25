/**
 * Is this tab from before the last deploy? A build publishes its sim version next to index.html (vite.config.ts). The
 * relay pairs only equal versions, so an older tab would wait for an opponent for ever and never be told why.
 */
export const SIM_VERSION_FILE = 'sim-version.json';

/** The sim version the site serves now; undefined when it cannot be read (offline, dev server, odd answer). */
export async function readDeployedSim(fetcher: (url: string, init: RequestInit) => Promise<Response>, base: string): Promise<number | undefined> {
  try {
    const r = await fetcher(`${base}${SIM_VERSION_FILE}`, { cache: 'no-store' });
    if (!r.ok) return undefined;
    const sim = ((await r.json()) as { sim?: unknown } | null)?.sim;
    return typeof sim === 'number' && Number.isInteger(sim) ? sim : undefined;
  } catch {
    return undefined;
  }
}
