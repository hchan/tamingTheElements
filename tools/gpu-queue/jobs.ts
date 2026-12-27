/**
 * Client for the shared GPU job server on the PC (tools/gpu-queue/ctl.py). One CLI, `pnpm gpu:<verb>`:
 *   gpu:submit <queue.json> [--with <path>]... [--now] [--wait]   upload and queue (--now is admin only)
 *   gpu:status | gpu:ram-summary [--last N] | gpu:list [--all] [--newest N] | gpu:cancel <id> [--force] | gpu:log <id> [--follow] | gpu:wait <id>
 *   gpu:remove <id> [--yes]       delete ONE final job of this owner; dry run unless --yes; refuses a job named by the nightly status, pc:gate, known-red, the red inbox or the last 14 days of the pc-run ledger (exit 78, also from the server)
 *   gpu:fetch <id> <dest-dir>      results (out/, meta.jsonl, progress.log)
 *   gpu:setup [--rotate]           upload ctl.py + gpu-queue.py, create tokens (the admin token is printed once, never stored)
 *   gpu:admin pause|resume|reorder <id> --before <id>     needs TTE_JOBS_ADMIN_TOKEN (coordinator session only)
 * Add --json for the raw reply. The PC alias comes from TTE_REMOTE or `git config tte.remote` (never printed: output is redacted).
 * Owner id: TTE_JOBS_OWNER, else `<worktree name>-<8 hex of sha256(toplevel)>`. User token: TTE_JOBS_TOKEN or
 * `<config dir>/token` (config dir: TTE_JOBS_CONFIG_DIR, default ~/.config/tte-jobs).
 * Exit codes: 0 ok, 1 job failed, 2 usage (also a remove of a non-final or shared job), 78 job still referenced, 6 invalid queue, 77 not yours / admin needed, 93 lost, 94 PC unreachable, 97 not set up / disk low.
 */
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { writeAtomic, type AtomicFs } from '../assets/write-atomic';
import { redact, remoteAlias } from '../ci/redact';
import { EXIT, type Remote } from '../ci/pc-remote';
import { loadRefSources, referencesOf } from './remove-refs';
import { callerOf, cancelDirOf, recordCancel } from './cancel-attribution';
import { pausedLaneNotes, POLL_MS_FLOOR } from './client-pure';
import { ask, call, callRemote, configDir, CtlError, CTL, FINAL, finalExit, ID_RE, nextOffset, UNKNOWN_STATE_POLLS, unknownStateMessage, unknownStreak, ownerId, parseReply, tokenLine, UsageError, userToken, type Ctx, type Env, type Raw, type Reply } from './client';

export { CtlError, ID_RE, ownerId, UsageError, userToken, type Ctx, type Env, type Reply };
const HERE = dirname(new URL(import.meta.url).pathname);

type Flags = { pos: string[]; json: boolean; now: boolean; wait: boolean; all: boolean; force: boolean; yes: boolean; follow: boolean; rotate: boolean; with: string[]; given: string[]; before?: string; last?: string; newest?: string };
export function parseArgs(argv: string[]): Flags {
  const f: Flags = { pos: [], json: false, now: false, wait: false, all: false, force: false, yes: false, follow: false, rotate: false, with: [], given: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a.startsWith('--')) f.given.push(a);
    if (a === '--json') f.json = true;
    else if (a === '--now') f.now = true;
    else if (a === '--wait') f.wait = true;
    else if (a === '--all') f.all = true;
    else if (a === '--force') f.force = true;
    else if (a === '--yes') f.yes = true;
    else if (a === '--follow') f.follow = true;
    else if (a === '--rotate') f.rotate = true;
    else if (a === '--with' || a === '--before' || a === '--last' || a === '--newest') {
      const v = argv[++i];
      if (!v) throw new UsageError(`${a} needs a value`);
      if (a === '--with') f.with.push(v);
      else if (a === '--last') f.last = v;
      else if (a === '--newest') f.newest = v;
      else f.before = v;
    } else if (a.startsWith('--')) throw new UsageError(`unknown flag ${a}`);
    else f.pos.push(a);
  }
  return f;
}

/** Per verb: max positionals and the flags it reads (`--json` is always fine). */
const VERB_ARGS: Record<string, { pos: number; flags: string[] }> = {
  submit: { pos: 1, flags: ['--with', '--now', '--wait'] },
  status: { pos: 0, flags: [] },
  'ram-summary': { pos: 0, flags: ['--last'] },
  list: { pos: 0, flags: ['--all', '--newest'] },
  cancel: { pos: 1, flags: ['--force'] },
  remove: { pos: 1, flags: ['--yes'] },
  log: { pos: 1, flags: ['--follow'] },
  fetch: { pos: 2, flags: [] },
  wait: { pos: 1, flags: [] },
  setup: { pos: 0, flags: ['--rotate'] },
  admin: { pos: 2, flags: ['--before'] },
};

/** Rejects extra positionals and flags the verb ignores (UsageError, exit 2), before any side effect. */
export function checkVerbArgs(verb: string, f: Flags): void {
  const spec = VERB_ARGS[verb];
  if (!spec) return;
  if (f.pos.length > spec.pos) throw new UsageError(`unexpected argument "${f.pos[spec.pos] as string}" for gpu:${verb}`);
  const bad = f.given.find((g) => g !== '--json' && !spec.flags.includes(g));
  if (bad) throw new UsageError(`flag ${bad} does not apply to gpu:${verb}`);
}

const need = (f: Flags, n: number, usage: string): void => {
  if (f.pos.length < n) throw new UsageError(`usage: ${usage}`);
};
const needId = (id: string | undefined): string => {
  if (!id || !ID_RE.test(id)) throw new UsageError(`bad job id "${id ?? ''}"`);
  return id;
};

function tarOf(dir: string, names: string[]): Buffer {
  const r = spawnSync('tar', ['-cf', '-', '-C', dir, ...names], { maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new UsageError(`tar failed: ${String(r.stderr)}`);
  return r.stdout;
}

const print = (c: Ctx, f: Flags, r: Reply, human: string): void => void c.out.write(f.json ? `${JSON.stringify(r)}\n` : `${human}\n`);

async function submit(c: Ctx, f: Flags): Promise<number> {
  need(f, 1, 'gpu:submit <queue.json> [--with <path>]... [--now] [--wait]');
  const queue = resolve(c.cwd, f.pos[0] as string);
  if (!existsSync(queue)) throw new UsageError(`no such file ${f.pos[0] as string}`);
  mkdirSync(join(c.cwd, '.scratch'), { recursive: true });
  const stage = mkdtempSync(join(c.cwd, '.scratch', 'gpu-submit-'));
  let body: Buffer;
  try {
    cpSync(queue, join(stage, 'queue.json'));
    const names = ['queue.json'];
    for (const w of f.with) {
      const src = resolve(c.cwd, w);
      const rel = relative(c.cwd, src);
      if (rel.startsWith('..') || resolve(rel) === rel) throw new UsageError(`--with ${w} must be inside the working directory`);
      mkdirSync(dirname(join(stage, rel)), { recursive: true });
      cpSync(src, join(stage, rel), { recursive: true });
      names.push(rel);
    }
    body = tarOf(stage, names);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  const r = await ask(c, ['submit', '--owner', c.owner, ...(f.now ? ['--now'] : [])], { body, admin: f.now });
  const id = String(r['id']);
  print(c, f, r, `queued ${id}: place ${String(r['place'])} (${String(r['ahead'])} ahead), start ${String(r['start'])}, ${String(r['eta'] ?? '')}`.trim());
  return f.wait ? await wait(c, { ...f, pos: [id] }) : 0;
}

/** The server lists jobs oldest first; `--newest N` keeps the last N, newest first. */
export function newestJobs<T>(rows: T[], n: number): T[] {
  return rows.slice(-n).reverse();
}

/** Milliseconds from an env string: digits only, else the default (NaN would spin the poll or never end the outage budget). */
function digitsMs(raw: string | undefined, dflt: number): number {
  return raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : dflt;
}

async function wait(c: Ctx, f: Flags): Promise<number> {
  const id = needId(f.pos[0]);
  const poll = Math.max(POLL_MS_FLOOR, digitsMs(c.env['TTE_JOBS_POLL_MS'], 5000)); // below the floor would busy-loop ssh against the PC
  let offset = 0;
  const budget = digitsMs(c.env['TTE_JOBS_UNREACHABLE_MS'], 15 * 60_000); // outage budget: covers a Mac wake and a PC reboot
  let downSince = 0;
  let unknown = 0;
  for (;;) {
    let r: Reply;
    try {
      r = await ask(c, ['log', id, '--offset', String(offset)]);
      downSince = 0;
    } catch (e) {
      if (!(e instanceof CtlError) || e.code !== EXIT.unreachable) throw e;
      downSince ||= Date.now();
      if (Date.now() - downSince > budget) throw e;
      await new Promise((res) => setTimeout(res, poll));
      continue;
    }
    const text = String(r['text'] ?? '');
    if (text) c.out.write(redact(text));
    offset = nextOffset(r['offset'], offset);
    const state = String(r['state']);
    if (FINAL.has(state)) {
      const rc = r['rc'];
      c.err.write(`job ${id}: ${state}${typeof rc === 'number' ? ` (rc ${String(rc)})` : ''}\n`);
      return waitExit(state, rc);
    }
    unknown = unknownStreak(state, unknown);
    if (unknown >= UNKNOWN_STATE_POLLS) throw new CtlError(unknownStateMessage(id, state), EXIT.lost);
    await new Promise((res) => setTimeout(res, poll));
  }
}

/** Exit code of `gpu:wait`: done is 0; a failed job with no numeric rc is lost (93), with one it is that rc (never 0). */
export function waitExit(state: string, rc: unknown): number {
  if (state === 'done') return 0;
  const code = finalExit(state, rc);
  return state === 'failed' && code === 0 ? 1 : code;
}

async function fetchJob(c: Ctx, f: Flags): Promise<number> {
  need(f, 2, 'gpu:fetch <id> <dest-dir>');
  const id = needId(f.pos[0]);
  const dest = resolve(c.cwd, f.pos[1] as string);
  mkdirSync(dest, { recursive: true });
  const tar = spawn('tar', ['-xf', '-', '-C', dest], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise<number>((res) => tar.on('close', (code) => res(code ?? 1)));
  const raw = await call(c, ['fetch', id], tokenLine(c), undefined, tar.stdin);
  const tcode = await done;
  if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
  if (raw.code !== 0) throw new CtlError(`ctl exited ${String(raw.code)}`, raw.code);
  if (tcode !== 0) throw new CtlError('could not unpack the results', 1);
  c.err.write(`fetched ${id} into ${f.pos[1] as string}\n`);
  return 0;
}

/** Crash-safe client token write: temp file (0600) in the same dir, then rename onto `token`. */
export function saveToken(dir: string, token: string, fs?: AtomicFs): void {
  writeAtomic(join(dir, 'token'), `${token}\n`, fs, { mode: 0o600 });
}

async function setup(c: Ctx, f: Flags): Promise<number> {
  const root = resolve(HERE, '..', '..');
  const files = [join(HERE, 'ctl.py'), join(root, 'tools', 'assets', 'roster24-art', 'gpu-queue.py')];
  for (const p of files) if (!existsSync(p)) throw new UsageError(`missing ${relative(root, p)}`);
  const step = async (cmd: string[], body?: Buffer): Promise<Raw> => {
    const r = await callRemote(c, cmd, undefined, body);
    if (r.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
    if (r.code !== 0) throw new CtlError(`setup step "${cmd[0] as string}" exited ${String(r.code)}`, 97);
    return r;
  };
  await step(['mkdir', '-p', 'tte-jobs/bin']);
  await step(['tar', '-xf', '-', '-C', 'tte-jobs/bin'], tarOf(dirname(files[0] as string), [basename(files[0] as string)]));
  await step(['tar', '-xf', '-', '-C', 'tte-jobs/bin'], tarOf(dirname(files[1] as string), [basename(files[1] as string)]));
  const init = parseReply(await step(['python3', CTL, 'init', ...(f.rotate ? ['--rotate'] : [])]));
  if (init['initialized']) {
    const dir = configDir(c.env);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    saveToken(dir, String(init['token']));
    c.token = String(init['token']);
    c.out.write(`token saved to ${join(dir, 'token')}\nADMIN TOKEN (shown once, not stored; coordinator session only): ${String(init['admin'])}\nexport it as TTE_JOBS_ADMIN_TOKEN\n`);
  } else if (!userToken(c.env)) {
    c.err.write('server already has tokens but this machine has none: set TTE_JOBS_TOKEN, or rerun with --rotate (invalidates everyone else)\n');
    return 77;
  }
  const t = await call(c, ['selftest'], tokenLine(c));
  const rep = t.stdout.toString('utf8').split('\n').filter((l) => l.startsWith('{')).pop();
  c.out.write(`selftest: ${t.code === 0 ? 'ok' : `failed (exit ${String(t.code)}) ${rep ?? ''}`}\n`);
  return t.code === 0 ? 0 : 97;
}

export async function run(argv: string[], env: Env, cwd: string, out: NodeJS.WritableStream, err: NodeJS.WritableStream): Promise<number> {
  const verb = argv[0];
  if (!verb) throw new UsageError('usage: gpu:<submit|status|ram-summary|list|cancel|remove|log|fetch|wait|setup|admin> ...');
  const f = parseArgs(argv.slice(1));
  checkVerbArgs(verb, f);
  const alias = remoteAlias(env, cwd);
  if (!alias) throw new UsageError('no PC configured (git config tte.remote <ssh alias> or TTE_REMOTE)');
  const remote: Remote = { alias, distro: env['TTE_REMOTE_DISTRO'] || 'Ubuntu', ssh: env['TTE_SSH'] || 'ssh' };
  const token = userToken(env);
  const c: Ctx = { remote, owner: ownerId(env, cwd), token: token ?? '', admin: env['TTE_JOBS_ADMIN_TOKEN']?.trim() || undefined, env, cwd, out, err };
  if (verb === 'setup') return await setup(c, f);
  if (!token) throw new UsageError('no job token: run pnpm gpu:setup once, or set TTE_JOBS_TOKEN');
  switch (verb) {
    case 'submit':
      return await submit(c, f);
    case 'wait':
      return await wait(c, f);
    case 'fetch':
      return await fetchJob(c, f);
    case 'log': {
      if (f.follow) return await wait(c, f);
      const r = await ask(c, ['log', needId(f.pos[0])]);
      c.out.write(String(r['text'] ?? ''));
      return 0;
    }
    case 'cancel': {
      need(f, 1, 'gpu:cancel <id> [--force]');
      const dir = cancelDirOf(c.cwd);
      if (dir) recordCancel(dir, { at: new Date().toISOString(), caller: callerOf(c.env, process.argv[1], c.owner, process.pid), reason: `gpu:cancel${f.force ? ' --force' : ''}`, rawId: needId(f.pos[0]) });
      const r = await ask(c, ['cancel', '--owner', c.owner, ...(f.force ? ['--force'] : []), needId(f.pos[0])], { admin: f.force });
      print(c, f, r, `${String(r['id'])}: ${String(r['state'])}`);
      return 0;
    }
    case 'remove': {
      need(f, 1, 'gpu:remove <id> [--yes]');
      const id = needId(f.pos[0]);
      const refs = referencesOf(id, loadRefSources(c.cwd, c.env));
      if (refs.length) throw new CtlError(`job ${id} is still referenced by: ${refs.join(', ')}; keeping it`, 78);
      const r = await ask(c, ['remove', '--owner', c.owner, `--referenced=${refs.length ? id : ''}`, ...(f.yes ? ['--yes'] : []), id]);
      print(c, f, r, r['removed'] ? `${id}: removed` : `${id}: dry run, would remove ${String(r['would_remove'])}; rerun with --yes to delete`);
      return 0;
    }
    case 'list': {
      if (f.newest !== undefined && !/^[1-9][0-9]{0,3}$/.test(f.newest)) throw new UsageError('usage: gpu:list [--all] [--newest N]');
      const r = await ask(c, ['list', '--owner', c.owner, ...(f.all ? ['--all'] : [])]);
      const all = (r['jobs'] as Record<string, unknown>[]) ?? [];
      const rows = f.newest ? newestJobs(all, Number(f.newest)) : all;
      if (f.newest) r['jobs'] = rows;
      print(c, f, r, rows.length ? rows.map((j) => `${String(j['id'])}  ${String(j['owner'])}  ${String(j['state'])}${j['place'] ? `  place ${String(j['place'])}` : ''}`).join('\n') : 'no jobs');
      return 0;
    }
    case 'status': {
      const r = await ask(c, ['status']);
      const g = r['gpu'] as Record<string, number | null>;
      const lanes = r['lanes'] as Record<string, { running: unknown[]; queued: unknown[] }>;
      const laneText = Object.entries(lanes).map(([k, v]) => `${k} ${String(v.running.length)} running ${String(v.queued.length)} queued`).join(', ');
      print(c, f, r, `gpu ${String(g['temp'])} C util ${String(g['util'])}%, load ${JSON.stringify(r['load'])}, disk ${String(r['disk_free_gb'])} GB free, art window ${r['window_open'] ? 'open' : 'closed'}, ${[laneText, ...pausedLaneNotes(lanes)].join(', ')}`);
      return 0;
    }
    case 'ram-summary': {
      if (f.last !== undefined && !/^[1-9][0-9]{0,3}$/.test(f.last)) throw new UsageError('usage: gpu:ram-summary [--last N]');
      const r = await ask(c, ['ram-summary', ...(f.last ? ['--last', f.last] : [])]);
      const lanes = (r['lanes'] as Record<string, { n: number; p50_mb: number; max_mb: number }>) ?? {};
      const rows = Object.entries(lanes).map(([k, v]) => `${k}  n ${String(v.n)}  p50 ${String(v.p50_mb)} MB  max ${String(v.max_mb)} MB`);
      print(c, f, r, rows.length ? rows.join('\n') : 'no recorded peaks');
      return 0;
    }
    case 'admin': {
      const sub = f.pos[0];
      if (!c.admin) throw new CtlError('admin verbs need TTE_JOBS_ADMIN_TOKEN (coordinator session only)', 77);
      if (sub === 'pause' || sub === 'resume') print(c, f, await ask(c, [sub], { admin: true }), `gpu lane ${sub}d`);
      else if (sub === 'reorder' && f.pos[1] && f.before) print(c, f, await ask(c, ['reorder', needId(f.pos[1]), '--before', needId(f.before)], { admin: true }), 'reordered');
      else if (sub === 'cancel' && f.pos[1]) {
        const dir = cancelDirOf(c.cwd);
        if (dir) recordCancel(dir, { at: new Date().toISOString(), caller: callerOf(c.env, process.argv[1], c.owner, process.pid), reason: 'gpu:admin cancel', rawId: needId(f.pos[1]) });
        const r = await ask(c, ['cancel', '--owner', c.owner, '--force', needId(f.pos[1])], { admin: true });
        print(c, f, r, `${String(r['id'])}: ${String(r['state'])}`);
      } else throw new UsageError('usage: gpu:admin pause|resume|reorder <id> --before <id>|cancel <id>');
      return 0;
    }
    default:
      throw new UsageError(`unknown verb ${verb}`);
  }
}

export async function main(argv: string[]): Promise<number> {
  try {
    return await run(argv, process.env, process.cwd(), process.stdout, process.stderr);
  } catch (e) {
    process.stderr.write(`${redact((e as Error).message)}\n`);
    return e instanceof CtlError ? e.code : 2;
  }
}

if (process.argv[1]?.endsWith('jobs.ts')) void main(process.argv.slice(2)).then((c) => process.exit(c));
