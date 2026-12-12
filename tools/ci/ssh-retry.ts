/** Shared ssh 255 retry policy: the result fetch and the job launch both retry 3 times, 2000 ms apart. */
import { sleep as realSleep } from '../sleep';

export const SSH_RETRIES = 3;
export const SSH_RETRY_DELAY_MS = 2000;

/** True for ssh stderr of a handshake-level reset: the remote command never ran, so a retry cannot start a job twice. */
export const isHandshakeReset = (stderr: string): boolean => /kex_exchange_identification|Connection reset by peer|Connection closed by remote host/i.test(stderr);

/** Connect-phase retry (caps check): a single ssh connect timeout or drop is not proof the PC is down (pc:probe retries too). 3 tries, ~56 s worst case with ConnectTimeout=15. */
export const CONNECT_BACKOFF_MS: readonly number[] = [0, 3000, 8000];

/** True for ssh stderr of a transient connect failure (timeout, reset, closed, banner, kex drop) or none at all (killed). Refused, denied, resolve and the like are final. */
export const isTransientConnect = (stderr: string): boolean => {
  if (!stderr.trim()) return true;
  return /timed out|timeout|reset by peer|connection reset|connection closed|banner|kex_exchange_identification/i.test(stderr);
};

export type ConnectTry = { code: number; stderr?: string };
export interface ConnectRetry {
  backoffMs?: readonly number[];
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (n: number, tries: number) => void;
}

/** Run `attempt` up to backoff.length times while it ends in ssh failure (`sshCode`) with transient stderr; the last result is returned. */
export async function retryConnect<T extends ConnectTry>(attempt: () => Promise<T>, sshCode: number, o: ConnectRetry = {}): Promise<T> {
  const { backoffMs = CONNECT_BACKOFF_MS, sleep = realSleep } = o;
  for (let n = 0; ; n++) {
    if (backoffMs[n]) await sleep(backoffMs[n] as number);
    const res = await attempt();
    if (res.code !== sshCode || n + 1 >= backoffMs.length || !isTransientConnect(res.stderr ?? '')) return res;
    o.onRetry?.(n + 1, backoffMs.length);
  }
}

export interface LaunchRetry {
  retries?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (n: number, retries: number) => void;
}
export type Ran = { code: number; stdout: string; stderr: string };

/** Run the launch ssh; retry only on exit 255 with handshake stderr. Anything else returns at once (today's behaviour). */
export async function launchWithRetry(launch: () => Promise<Ran>, o: LaunchRetry = {}): Promise<Ran> {
  const { retries = SSH_RETRIES, delayMs = SSH_RETRY_DELAY_MS, sleep = realSleep } = o;
  for (let n = 0; ; n++) {
    const res = await launch();
    if (res.code !== 255 || n >= retries || !isHandshakeReset(res.stderr)) return res;
    o.onRetry?.(n + 1, retries);
    await sleep(delayMs);
  }
}
