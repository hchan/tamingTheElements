/** Shared ssh 255 retry policy: the result fetch and the job launch both retry 3 times, 2000 ms apart. */
export const SSH_RETRIES = 3;
export const SSH_RETRY_DELAY_MS = 2000;

/** True for ssh stderr of a handshake-level reset: the remote command never ran, so a retry cannot start a job twice. */
export const isHandshakeReset = (stderr: string): boolean => /kex_exchange_identification|Connection reset by peer|Connection closed by remote host/i.test(stderr);

export interface LaunchRetry {
  retries?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (n: number, retries: number) => void;
}
export type Ran = { code: number; stdout: string; stderr: string };

/** Run the launch ssh; retry only on exit 255 with handshake stderr. Anything else returns at once (today's behaviour). */
export async function launchWithRetry(launch: () => Promise<Ran>, o: LaunchRetry = {}): Promise<Ran> {
  const { retries = SSH_RETRIES, delayMs = SSH_RETRY_DELAY_MS, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = o;
  for (let n = 0; ; n++) {
    const res = await launch();
    if (res.code !== 255 || n >= retries || !isHandshakeReset(res.stderr)) return res;
    o.onRetry?.(n + 1, retries);
    await sleep(delayMs);
  }
}
