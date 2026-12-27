#!/usr/bin/env python3
"""Job server wrapper for the shared GPU PC (runs in WSL, stdlib only, python 3.10+).

The ONLY pueue client. pueue (pinned release, private config under TTE_JOBS_HOME) queues; this file adds policy:
ownership by owner id, load view (CPU + GPU), thermal/RAM watchdog, the 23:00-07:00 art window, retention.
Client: tools/gpu-queue/jobs.ts (`pnpm gpu:*`). Idea: ideas/in-progress/gpu-job-server.md.

Call shape (over ssh): python3 ctl.py VERB [--owner ID] [args]   stdin line 1: "<token> [<admin token>]" (never argv).
Replies: one JSON object on stdout (with "proto"), human text on stderr.
Exit codes: 0 ok, 1 job/tool failure, 2 usage, 6 invalid queue, 77 not yours / admin needed / bad token,
97 server not set up, disk low or version mismatch.

Environment (all optional; tests set them):
  TTE_JOBS_HOME  default ~/tte-jobs          TTE_JOBS_PUEUE / TTE_JOBS_PUEUED  binaries (default $HOME/bin or PATH)
  TTE_JOBS_NOW   ISO local time for the clock TTE_JOBS_NVSMI  nvidia-smi    TTE_JOBS_PROC  default /proc
  TTE_JOBS_PY    python for gpu-queue.py (default ~/tte-gpu/venv/bin/python)
  TTE_JOBS_FAKE_TEMP  override GPU temp      TTE_JOBS_FAKE_FREE_GB  override free disk
  TTE_OFFLOAD_HOME  raw-job dir root (default ~/tte-offload; tests only)   TTE_JOBS_RAW_GRACE  TERM to KILL for raw jobs (default 20)
  TTE_JOBS_GRACE seconds between SIGTERM and kill on cancel (default 30)   TTE_JOBS_NO_WATCHDOG=1  do not auto-start it
  TTE_JOBS_TICK_S watchdog tick seconds (default 15; tests)
"""
import argparse, contextlib, fcntl, hmac, json, os, re, secrets, shutil, signal, subprocess, sys, tarfile, time
from datetime import datetime, timedelta

PROTO = 1
LANES = {"gpu": 1, "cpu-short": 1, "cpu-full": 1, "cpu-unit": 1}
CPU_GROUPS = ("cpu-short", "cpu-full", "cpu-unit")  # cpu-unit: builder gate:fast jobs, own lane so they never queue behind e2e or pc-gate
TEMP_HOLD_CPU = 80  # C: above this no new cpu-lane job starts
ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,48}$")
MIN_FREE_GB = 10
RETENTION_DAYS = 14
TEMP_ABORT, TEMP_RESUME = 83, 75
RAM_FLOOR_MB = int(os.environ.get("TTE_JOBS_RAM_FLOOR_MB") or 4096)  # GPU etiquette floor; cpu lanes start nothing below it (env override)
RAM_LOW_KB, RAM_OK_KB, RAM_LOW_SECS = RAM_FLOOR_MB * 1024, max(6 * 1024 * 1024, RAM_FLOOR_MB * 1536), 30
# Admission by reservation (2026-12-01: three lanes each started while RAM was fine, then grew together past the floor and a
# full e2e job was lost at 189 MB free). Expected peak RAM per cpu lane in MB: ESTIMATES (no measured peaks are recorded in the repo;
# full e2e = Chromium + dev server + vitest on one worker, short e2e a smaller browser set, unit = vitest/tsc/eslint). Env-overridable.
LANE_RESERVE_MB = {"cpu-full": int(os.environ.get("TTE_JOBS_RESERVE_FULL_MB") or 8192),
                   "cpu-short": int(os.environ.get("TTE_JOBS_RESERVE_SHORT_MB") or 5120),
                   "cpu-unit": int(os.environ.get("TTE_JOBS_RESERVE_UNIT_MB") or 3072)}
RESERVE_SECS = int(os.environ.get("TTE_JOBS_RESERVE_SECS") or 300)  # a running job still counts its reservation until it ran this long (it has allocated by then)
RETRY_SHORT_RC = (3, 4, 5, 7)
MAX_RETRIES = 6
UPLOAD_CAP = 200 * 1024 * 1024
RAW_CAP = 1024 * 1024 * 1024
AGE_CAP_S = 1800  # a normal job queued this long is never jumped by a high-priority (retry) job
FETCH_ZIP_DROP = 500 * 1024 * 1024
FINAL = ("done", "failed", "cancelled", "lost")
# Dedupe, reaper, top admission (owner 2026-12-01, "remove duplicates"; caps raw-dedupe and raw-reap)
REUSE_H = float(os.environ.get("TTE_JOBS_REUSE_H") or 12)  # a job with the same key that exited 0 this recently is returned instead of a new run
STALE_QUEUED_H = float(os.environ.get("TTE_JOBS_STALE_QUEUED_H") or 3)  # a non-top job queued longer is cancelled by the watchdog
FOLLOWER_IDLE_S = 15 * 60  # non-top deduped job whose followers all stopped polling this long ago is cancelled
TOP_ADMIT_S = 60  # a queued top-priority job older than this is force-started past the cpu_ram/load hold (thermal and the RAM floor still hold it)
PRIO_RANK = {"normal": 0, "high": 1, "top": 2}
KEY_RE = re.compile(r"^#\s*tte-key:\s*([0-9A-Fa-f]+)\s*$")


class Exit(Exception):
    def __init__(self, code, msg=""):
        super().__init__(msg)
        self.code, self.msg = code, msg


def home():
    return os.environ.get("TTE_JOBS_HOME") or os.path.expanduser("~/tte-jobs")


def jobs_dir():
    return os.path.join(home(), "jobs")


def now():
    v = os.environ.get("TTE_JOBS_NOW")
    return datetime.fromisoformat(v) if v else datetime.now()


def window_open(dt):
    """Bulk art window, local time: 23:00-07:00."""
    return dt.hour >= 23 or dt.hour < 7


def next_window_start(dt):
    if window_open(dt):
        return dt
    return dt.replace(hour=23, minute=0, second=0, microsecond=0)


def fmt_dt(dt):
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def emit(obj):
    obj = dict(obj, proto=PROTO)
    sys.stdout.write(json.dumps(obj) + "\n")


def say(msg):
    sys.stderr.write(msg + "\n")


# ---------- auth ----------
def read_secret(name):
    try:
        with open(os.path.join(home(), name)) as f:
            return f.read().strip()
    except OSError:
        return ""


def authenticate(line, need_admin=False):
    """`line` is the first stdin line. Returns is_admin. 97 if the server has no token, 77 on mismatch."""
    tok, adm = read_secret("token"), read_secret("admin.token")
    if not tok:
        raise Exit(97, "server not set up (no token)")
    parts = line.split()
    given = parts[0] if parts else ""
    if not hmac.compare_digest(given.encode(), tok.encode()):
        raise Exit(77, "bad token")
    is_admin = bool(adm) and len(parts) > 1 and hmac.compare_digest(parts[1].encode(), adm.encode())
    if need_admin and not is_admin:
        raise Exit(77, "admin token needed")
    return is_admin


# ---------- pueue ----------
def pueue_bin():
    return os.environ.get("TTE_JOBS_PUEUE") or os.path.join(home(), "bin", "pueue")


def pueued_bin():
    return os.environ.get("TTE_JOBS_PUEUED") or os.path.join(home(), "bin", "pueued")


def pq(*args, check=True):
    """Run pueue with the private config. Returns CompletedProcess (text)."""
    cmd = [pueue_bin(), "--config", os.path.join(home(), "pueue.yml"), *map(str, args)]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    except OSError as e:
        raise Exit(97, f"pueue not runnable: {e}")
    if check and r.returncode != 0:
        raise Exit(1, f"pueue {' '.join(map(str, args))} failed: {r.stderr.strip()}")
    return r


def kind_of(status):
    if isinstance(status, str):
        return status
    if isinstance(status, dict) and status:
        return next(iter(status))
    return "Unknown"


def pq_state():
    """{'tasks': {tid(int): {kind, group, label}}, 'groups': {name: info}} from `pueue status --json`."""
    r = pq("status", "--json", check=False)
    if r.returncode != 0:
        return None
    try:
        d = json.loads(r.stdout)
    except ValueError:
        return None
    tasks = {}
    for k, t in (d.get("tasks") or {}).items():
        tasks[int(k)] = {"kind": kind_of(t.get("status")), "group": t.get("group", "default"), "label": t.get("label")}
    return {"tasks": tasks, "groups": d.get("groups") or {}}


def ensure():
    """Idempotent: daemon alive, lanes exist."""
    st = pq_state()
    if st is None:
        try:
            subprocess.run([pueued_bin(), "--config", os.path.join(home(), "pueue.yml"), "-d"], capture_output=True)
        except OSError as e:
            raise Exit(97, f"pueued not runnable: {e}")
        for _ in range(20):
            st = pq_state()
            if st is not None:
                break
            time.sleep(0.25)
        if st is None:
            raise Exit(97, "pueued did not start")
    for lane, n in LANES.items():
        if lane not in st["groups"]:
            pq("group", "add", lane)
            pq("parallel", "--group", lane, n)
    if os.environ.get("TTE_JOBS_NO_WATCHDOG") != "1":
        start_watchdog()


def start_watchdog():
    lock = os.path.join(home(), "watchdog.lock")
    try:
        fd = os.open(lock, os.O_CREAT | os.O_RDWR, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            return  # running
        fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)
        subprocess.Popen(["setsid", "-f", sys.executable, os.path.abspath(__file__), "watchdog"],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL)
    except OSError:
        pass


# ---------- registry ----------
def jdir(jid):
    if not ID_RE.match(jid or ""):
        raise Exit(2, f"bad job id {jid!r}")
    return os.path.join(jobs_dir(), jid)


def read_meta(jid):
    try:
        with open(os.path.join(jdir(jid), "meta.json")) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def atomic_json(path, obj):
    """Write JSON via a per-writer unique tmp name, then os.replace. A fixed tmp name let two concurrent writers race: the
    second os.replace found the tmp already moved and raised, killing the runner (jobs lost with rc 93, 2026-12-11)."""
    tmp = f"{path}.{os.getpid()}.{secrets.token_hex(4)}.tmp"
    try:
        with open(tmp, "w") as f:
            json.dump(obj, f)
        os.replace(tmp, path)
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(tmp)
        raise


def atomic_text(path, text, mode=0o644):
    """Write text via a unique tmp name in the same dir (created with `mode`), then os.replace: a crash or full disk
    leaves the old file intact, and a reader never sees a truncated one."""
    tmp = f"{path}.{os.getpid()}.{secrets.token_hex(4)}.tmp"
    try:
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode)
        with os.fdopen(fd, "w") as f:
            f.write(text)
        os.replace(tmp, path)
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(tmp)
        raise


@contextlib.contextmanager
def meta_lock(d):
    """Per-job flock so a recheck-then-write (reconcile) cannot interleave with the runner's write."""
    os.makedirs(d, exist_ok=True)
    fd = os.open(os.path.join(d, "meta.lock"), os.O_CREAT | os.O_RDWR, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        os.close(fd)  # closing releases the flock


def write_meta(meta):
    d = jdir(meta["id"])
    with meta_lock(d):
        atomic_json(os.path.join(d, "meta.json"), meta)


@contextlib.contextmanager
def sigterm_deferred():
    """Hold SIGTERM pending while the main thread is inside write_meta. The run-raw handler also calls write_meta; run
    inside the main path's write_meta it would flock a second open file description of the same meta.lock and block on
    itself forever (gate hang, 2026-12-19/20). Unmasking delivers the pending signal once the lock is released."""
    old = signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGTERM})
    try:
        yield
    finally:
        signal.pthread_sigmask(signal.SIG_SETMASK, old)


def write_meta_main(meta):
    """write_meta for run-raw's main path (the SIGTERM handler uses plain write_meta, outside any held lock)."""
    with sigterm_deferred():
        write_meta(meta)


def write_meta_if_unchanged(snap, meta):
    """Compare-and-swap for reconcile: write only when the record on disk still equals `snap` (what reconcile read). A newer
    write by the runner (final result) wins; reconcile's stale decision is dropped. Returns True when written."""
    d = jdir(meta["id"])
    with meta_lock(d):
        if read_meta(meta["id"]) != snap:
            return False
        atomic_json(os.path.join(d, "meta.json"), meta)
        return True


def all_meta():
    out = []
    try:
        names = sorted(os.listdir(jobs_dir()))
    except OSError:
        return out
    for n in names:
        m = read_meta(n)
        if m:
            out.append(m)
    return out


def reconcile(st=None, metas=None):
    """Bring registry states in line with pueue; restart retries. Returns the (fresh) pueue state. `metas` limits it to those records."""
    st = st or pq_state()
    if st is None:
        return None
    tasks = st["tasks"]
    for m in (all_meta() if metas is None else metas):
        if m["state"] in FINAL:
            continue
        snap = dict(m)
        t = tasks.get(m.get("tid"))
        if t is None:
            m.update(state="lost", reason="task vanished from pueue")
            write_meta_if_unchanged(snap, m)
            continue
        if m["state"] == "queued" and t["kind"] == "Running":
            m["state"] = "running"
            write_meta_if_unchanged(snap, m)
        elif m["state"] == "retry-wait" and t["kind"] == "Done":
            at = datetime.fromtimestamp(m.get("retry_at", time.time()))
            pq("restart", "--in-place", "--stashed", m["tid"])
            pq("enqueue", "--delay", fmt_dt(at), m["tid"])
            m["state"] = "queued"
            write_meta_if_unchanged(snap, m)
        elif m["state"] in ("queued", "running", "cancelling") and t["kind"] == "Done":
            if m["state"] == "cancelling":
                m["state"] = "cancelled"
            else:
                m.update(state="lost", reason=m.get("reason") or "task ended without a result")
            write_meta_if_unchanged(snap, m)
    return st


def lane_view(st):
    """Per lane: running and queued task lists (owner, id, tid), queue ordered by tid (pueue starts lowest id first)."""
    by_tid = {m.get("tid"): m for m in all_meta()}
    lanes = {l: {"running": [], "queued": []} for l in LANES}
    for tid in sorted(st["tasks"]):
        t = st["tasks"][tid]
        lane = lanes.get(t["group"])
        if lane is None or t["kind"] in ("Done",):
            continue
        m = by_tid.get(tid, {})
        item = {"id": m.get("id"), "owner": m.get("owner", t.get("label")), "tid": tid}
        (lane["running"] if t["kind"] == "Running" else lane["queued"]).append(item)
    return lanes


# ---------- sensors ----------
def nvsmi(*args):
    try:
        r = subprocess.run([os.environ.get("TTE_JOBS_NVSMI", "nvidia-smi"), *args, "--format=csv,noheader,nounits"],
                           capture_output=True, text=True, timeout=20)
        return r.stdout if r.returncode == 0 else ""
    except (OSError, subprocess.SubprocessError):
        return ""


def num(s):
    try:
        return float(s.strip())
    except ValueError:
        return None


def gpu_info():
    out = nvsmi("--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw").strip().splitlines()
    f = [num(x) for x in out[0].split(",")] if out else []
    f += [None] * (5 - len(f))
    info = {"util": f[0], "mem_used_mb": f[1], "mem_total_mb": f[2], "temp": f[3], "power_w": f[4]}
    fake = os.environ.get("TTE_JOBS_FAKE_TEMP")
    if fake:
        info["temp"] = float(fake)
    apps = [l for l in nvsmi("--query-compute-apps=pid,used_memory").splitlines() if l.strip()]
    info["procs"] = len(apps)
    return info


def proc_file(name):
    try:
        with open(os.path.join(os.environ.get("TTE_JOBS_PROC", "/proc"), name)) as f:
            return f.read()
    except OSError:
        return ""


def mem_info():
    d = {}
    for line in proc_file("meminfo").splitlines():
        k, _, v = line.partition(":")
        p = v.split()
        if p and p[0].isdigit():
            d[k] = int(p[0])
    return {"avail_kb": d.get("MemAvailable"), "total_kb": d.get("MemTotal")}


def load_info():
    p = proc_file("loadavg").split()
    return {"load": [float(x) for x in p[:3]] if len(p) >= 3 else None, "nproc": os.cpu_count()}


def free_gb():
    fake = os.environ.get("TTE_JOBS_FAKE_FREE_GB")
    if fake:
        return float(fake)
    os.makedirs(home(), exist_ok=True)
    s = os.statvfs(home())
    return s.f_bavail * s.f_frsize / 1e9


# ---------- watchdog ----------
def pause_state():
    try:
        with open(os.path.join(home(), "pause.json")) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_pause(p):
    atomic_json(os.path.join(home(), "pause.json"), p)


def mark_gpu_retry(reason, delay_s):
    for m in all_meta():
        if m.get("lane") == "gpu" and m["state"] == "running":
            m.update(state="retry-wait", reason=reason, retry_at=time.time() + delay_s)
            write_meta(m)


def reserved_kb(running, now):
    """Pure. Reservation (kB) of running cpu jobs that have run < RESERVE_SECS: `running` = [(lane, first_seen_ts)]."""
    return sum(LANE_RESERVE_MB.get(l, 0) * 1024 for l, t in running if now - t < RESERVE_SECS)


def ram_hold_reason(avail_kb, reserved=0, cand=0, running_lanes=()):
    """Why the cpu lanes start nothing, or None. Pure. avail minus the not-yet-used reservations of running jobs (`reserved`, kB)
    minus the reservation of the job that wants to start (`cand`, kB) must stay at or above the floor."""
    if avail_kb is None:
        return None
    cand = cand if reserved else 0  # a lone job is covered by the plain floor; its own reservation only counts next to running ones
    eff = avail_kb - reserved - cand
    if eff >= RAM_LOW_KB:
        return None
    if not reserved:
        return f"held: free RAM {avail_kb // 1024} MB < floor {RAM_FLOOR_MB} MB"
    names = " + ".join(sorted({l.replace("cpu-", "") for l in running_lanes})) or "none"
    return (f"held: reserved {reserved / 1048576:.1f} GB for running {names} job, next job needs {cand / 1048576:.1f} GB; "
            f"free RAM {avail_kb // 1024} MB < floor {RAM_FLOOR_MB} MB")


def cpu_ram_gate(p, avail, reserved=0, cand=0, running_lanes=()):
    """Immediate (no 30 s wait) cpu-lane RAM hold with hysteresis: set under the floor, cleared above RAM_OK_KB."""
    reason = ram_hold_reason(avail, reserved, cand, running_lanes)
    if reason:
        p["cpu_ram"], p["cpu_ram_reason"] = True, reason
    elif avail is not None and avail - reserved - (cand if reserved else 0) > RAM_OK_KB:
        p["cpu_ram"], p["cpu_ram_reason"] = False, None
    return p


def track_running(p, st, ts):
    """Record when each running cpu task was first seen (pause state `run_seen`); returns [(lane, first_seen)]."""
    seen = p.get("run_seen") or {}
    out, keep = [], {}
    for tid, t in (st or {"tasks": {}})["tasks"].items():
        if t["group"] in CPU_GROUPS and t["kind"] == "Running":
            keep[str(tid)] = seen.get(str(tid), ts)
            out.append((t["group"], keep[str(tid)]))
    p["run_seen"] = keep
    return out


def sample_peaks(p, st, avail, metas):
    """Peak RAM drop per running job: the first avail seen while a task runs is its baseline (pause state `ram_base`), the largest
    drop below it is recorded as meta `peak_mb` (with kind and lane). Approximate: other jobs' use in the same window counts too."""
    base, tasks = p.get("ram_base") or {}, (st or {"tasks": {}})["tasks"]
    keep = {}
    by_tid = {m.get("tid"): m for m in metas}
    for tid, t in tasks.items():
        if t["kind"] != "Running" or avail is None:
            continue
        keep[str(tid)] = b = base.get(str(tid), avail)
        m = by_tid.get(tid)
        drop = max(0, b - avail) // 1024
        if m is not None and drop > (m.get("peak_mb") or 0):
            m["peak_mb"], m["peak_kind"] = drop, m.get("kind", "gpu")
            write_meta(m)
    p["ram_base"] = keep


def peak_summary(metas, last=20):
    """{lane: {n, p50_mb, max_mb}} over the newest `last` jobs per lane that have a recorded peak. Pure."""
    by = {}
    for m in sorted((m for m in metas if m.get("peak_mb") is not None), key=lambda x: x.get("created") or 0, reverse=True):
        by.setdefault(m.get("lane", "?"), []).append(m["peak_mb"])
    out = {}
    for lane, v in sorted(by.items()):
        v = sorted(v[:last])
        out[lane] = {"n": len(v), "p50_mb": v[len(v) // 2], "max_mb": v[-1]}
    return out


def cmd_ram_summary(args):
    lanes = peak_summary(all_meta(), args.last)
    emit({"last": args.last, "lanes": lanes, **({} if lanes else {"note": "no samples"})})
    return 0


def queued_cand_kb(st, lane=None):
    """Smallest reservation among queued cpu jobs (the pause is group-wide, so the cheapest waiting job decides); `lane` = a job being added."""
    c = [LANE_RESERVE_MB.get(t["group"], 0) * 1024 for t in (st or {"tasks": {}})["tasks"].values() if t["group"] in CPU_GROUPS and t["kind"] != "Running"]
    if lane:
        c.append(LANE_RESERVE_MB.get(lane, 0) * 1024)
    return min(c) if c else 0


def hold_cpu_if_low(lane=None, st=None):
    """Called before a raw job is queued: under the floor the cpu groups are paused first, so the job waits queued (never fails)."""
    with file_lock("pause.lock"):
        p, ts = pause_state(), time.time()
        running = track_running(p, st, ts)
        p = cpu_ram_gate(p, mem_info()["avail_kb"], reserved_kb(running, ts), queued_cand_kb(st, lane), [l for l, _ in running])
        if p.get("cpu_ram") and not p.get("cpu_paused"):
            for g in CPU_GROUPS:
                pq("pause", "--group", g, "--wait", check=False)
            p["cpu_paused"] = True
        save_pause(p)


def group_paused(info):
    """True for a pueue group reported Paused (`status` as pueue prints it; `paused` is the fake's flag)."""
    info = info or {}
    return str(info.get("status", "")).lower() == "paused" or bool(info.get("paused"))


# pause.json keys that record why the watchdog or an admin holds a lane's group paused
LANE_HOLDS = {lane: ("thermal", "ram", "hot", "cpu_ram") if lane in CPU_GROUPS else ("thermal", "ram", "admin") for lane in LANES}


def unrecorded_pauses(st, p):
    """Lanes whose pueue group is paused although pause.json `p` records no hold for them. Pure."""
    groups = (st or {}).get("groups") or {}
    return [lane for lane in LANES if group_paused(groups.get(lane)) and not any(p.get(k) for k in LANE_HOLDS[lane])]


def watchdog_tick(ts=None):
    """One pass. Thermal: >83 C kill + pause the gpu group (jobs retried); RAM <4 GB for 30 s: pause --wait.
    Resume (`pueue start --group gpu`, never `start <tid>`) only when every reason cleared (<75 C, >6 GB, no admin pause).
    A paused gpu group with no recorded hold is resumed too; while hot or under the RAM floor nothing is started."""
    ts = time.time() if ts is None else ts
    reconcile()  # queued -> running first, so a thermal kill can mark the running job for retry
    p = pause_state()
    temp = gpu_info()["temp"]
    avail = mem_info()["avail_kb"]
    if temp is not None and temp > TEMP_ABORT and not p.get("thermal"):
        mark_gpu_retry("gpu over 83 C", 600)
        pq("kill", "--group", "gpu", check=False)  # kills and pauses the group
        p["thermal"] = True
    elif p.get("thermal") and (temp is None or temp < TEMP_RESUME):
        p["thermal"] = False
    if avail is not None and avail < RAM_LOW_KB:
        p.setdefault("ram_low_since", ts)
        if ts - p["ram_low_since"] >= RAM_LOW_SECS and not p.get("ram"):
            pq("pause", "--group", "gpu", "--wait", check=False)
            p["ram"] = True
    elif avail is not None and avail > RAM_OK_KB:
        p.pop("ram_low_since", None)
        p["ram"] = False
    p["hot"] = temp is not None and temp > TEMP_HOLD_CPU  # start gate for the cpu lanes only, never a kill
    st = pq_state()
    running = track_running(p, st, ts)
    cpu_ram_gate(p, avail, reserved_kb(running, ts), queued_cand_kb(st), [l for l, _ in running])
    sample_peaks(p, st, avail, all_meta())
    cpu_hold = bool(p.get("thermal") or p.get("ram") or p["hot"] or p.get("cpu_ram"))  # admin pause stays gpu-only
    if cpu_hold and not p.get("cpu_paused"):
        for g in CPU_GROUPS:
            pq("pause", "--group", g, "--wait", check=False)  # running e2e finishes, nothing new starts
        p["cpu_paused"] = True
    elif not cpu_hold and p.get("cpu_paused"):
        for g in CPU_GROUPS:
            pq("start", "--group", g, check=False)
        p["cpu_paused"] = False
    elif not cpu_hold and st:
        # desync: a group paused by anything but our flag (pueued restart restoring pauses, older ctl, crash before save_pause) is never resumed otherwise
        for g in CPU_GROUPS:
            if group_paused((st.get("groups") or {}).get(g)):
                pq("start", "--group", g, check=False)
    if not (p.get("thermal") or p["hot"] or (avail is not None and avail < RAM_LOW_KB)):
        held = admit_top(st, ts)  # only thermal or the RAM floor hold a top (gate) job; the cpu_ram reservation/load hold does not
        if held:
            p["top_held"] = "; ".join(held.values())
        else:
            p.pop("top_held", None)
    reap_queued(st, ts)
    with file_lock("pause.lock"):
        cur = pause_state()
        if "admin" in cur:
            p["admin"] = cur["admin"]  # an admin pause or resume made during this tick wins over the snapshot
        if p.get("thermal") or p.get("ram") or p.get("admin"):
            p["paused_by_us"] = True
        elif not (p["hot"] or (avail is not None and avail < RAM_LOW_KB)) and (
                p.get("paused_by_us") or group_paused(((st or {}).get("groups") or {}).get("gpu"))):
            # also a pause nobody recorded; a failed start keeps the flag and is retried next tick
            p["paused_by_us"] = pq("start", "--group", "gpu", check=False).returncode != 0
        save_pause(p)
    with open(os.path.join(home(), "watchdog.beat"), "w") as f:
        f.write(str(int(ts)))
    reconcile()
    return p


def top_floors_ok():
    """Thermal and RAM-floor checks that hold a top job (the same ones watchdog_tick applies before admit_top)."""
    temp = gpu_info()["temp"]
    avail = mem_info()["avail_kb"]
    return not ((temp is not None and temp > TEMP_HOLD_CPU) or (avail is not None and avail < RAM_LOW_KB))


def admit_top(st, ts):
    """Force-start (pueue start <tid>) the oldest queued top-priority raw job of each lane once it waited TOP_ADMIT_S, unless the lane runs a job.
    Each start runs under queue_lock on a fresh pq_state and meta. Returns {lane: reason} for tops pueue refused to start."""
    held = {}
    if not st:
        return held
    busy = {t["group"] for t in st["tasks"].values() if t["kind"] == "Running"}
    for m0 in sorted(all_meta(), key=lambda x: x.get("created") or 0):
        if not (m0.get("kind") == "raw" and m0.get("priority") == "top" and m0["state"] == "queued" and m0.get("lane") not in busy
                and ts - float(m0.get("created") or ts) >= TOP_ADMIT_S):
            continue
        with queue_lock():
            cur = pq_state()
            m = read_meta(m0["id"])
            t = cur["tasks"].get(m0.get("tid")) if cur else None
            if not (m and m["state"] == "queued" and t and t["kind"] == "Queued"):
                continue
            if any(x["group"] == m["lane"] and x["kind"] == "Running" for x in cur["tasks"].values()):
                busy.add(m["lane"])
                continue
            r = pq("start", m["tid"], check=False)
            if r.returncode != 0:
                say(f"admit_top: pueue start {m['tid']} failed rc={r.returncode}: {(r.stderr or '').strip()}")
                held[m["lane"]] = f"top job {m['id']} held: pueue start rc={r.returncode}"
                if group_paused((cur.get("groups") or {}).get(m["lane"])) and top_floors_ok():
                    pq("start", "--group", m["lane"], check=False)  # paused group refuses a task start: resume the group only
                    say(f"admit_top: resumed paused group {m['lane']} for top job {m['id']}")
            busy.add(m["lane"])
    return held


def cancel_queued(m, reason):
    pq("remove", m["tid"], check=False)
    m.update(state="cancelled", reason=reason)
    write_meta(m)


def reap_queued(st, ts):
    """Cancel queued non-top raw jobs that waited over STALE_QUEUED_H, or (not for --detach jobs, which have no poller) whose followers
    all stopped polling for FOLLOWER_IDLE_S. Each cancel takes queue_lock, re-reads state and meta, and only removes a still-Queued task."""
    if not st:
        return
    for m0 in all_meta():
        if m0.get("kind") != "raw" or m0["state"] != "queued" or m0.get("priority") == "top":
            continue
        with queue_lock():
            cur = pq_state()
            m = read_meta(m0["id"])
            t = cur["tasks"].get(m0.get("tid")) if cur else None
            if not (m and m["state"] == "queued" and m.get("priority") != "top" and t and t["kind"] == "Queued"):
                continue  # started, finished or re-prioritised since the snapshot: leave it (and its meta) alone
            fol = m.get("followers")
            if ts - float(m.get("created") or ts) > STALE_QUEUED_H * 3600:
                cancel_queued(m, f"reaped: queued over {STALE_QUEUED_H:g} h")
            elif m.get("key") and not m.get("detached") and fol and all(ts - float(v) > FOLLOWER_IDLE_S for v in fol.values()):
                cancel_queued(m, "reaped: no follower polled for 15 min")


def own_source():
    try:
        with open(os.path.abspath(__file__), "rb") as f:
            return f.read()
    except OSError:
        return None


def reexec_if_changed(started):
    """Between ticks only: once gpu:setup has rewritten this file, exec it in place of the running watchdog (same pid; the lock fd
    closes on exec and the new image takes the lock again). Jobs belong to pueue and are not touched. Without this the old code
    runs until the WSL VM restarts: only a client call starts a watchdog, and only when none holds the lock."""
    new = own_source()
    if new is None or new == started or not new.rstrip().endswith(b"sys.exit(main())"):  # no tail yet: half written
        return
    try:
        compile(new, "ctl.py", "exec")
    except (SyntaxError, ValueError):
        return  # a broken upload: keep running the old code
    os.execv(sys.executable, [sys.executable, os.path.abspath(__file__), "watchdog"])


def cmd_watchdog(args):
    os.makedirs(home(), exist_ok=True)
    fd = os.open(os.path.join(home(), "watchdog.lock"), os.O_CREAT | os.O_RDWR, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        return {"running": True}
    n, started = 0, own_source()
    while True:
        try:
            watchdog_tick()
            if n % 240 == 0:
                gc()
        except Exit as e:
            say(f"watchdog: {e.msg}")
        n += 1
        if args.once:
            return {"ticks": 1}
        time.sleep(float(os.environ.get("TTE_JOBS_TICK_S") or 15))
        reexec_if_changed(started)


# ---------- verbs ----------
def safe_extract(fileobj, dest, cap=None):
    cap = UPLOAD_CAP if cap is None else cap
    total = 0
    with tarfile.open(fileobj=fileobj, mode="r|") as tf:
        for m in tf:
            name = os.path.normpath(m.name)
            if os.path.isabs(name) or name.startswith("..") or not (m.isfile() or m.isdir()):
                raise Exit(2, f"refused archive member {m.name!r}")
            total += max(m.size, 0)
            if total > cap:
                raise Exit(2, f"upload over the {cap // (1024 * 1024)} MB cap")
            tf.extract(m, dest, set_attrs=False)


def queue_is_bulk_first(path):
    try:
        with open(path) as f:
            jobs = json.load(f).get("jobs") or []
    except (OSError, ValueError):
        return False
    return bool(jobs and jobs[0].get("bulk"))


def cmd_submit(args, stdin, is_admin):
    if args.now and not is_admin:
        raise Exit(77, "--now is admin only")
    if not ID_RE.match(args.owner or ""):
        raise Exit(2, "bad owner id")
    if free_gb() < MIN_FREE_GB:
        raise Exit(97, f"disk low: under {MIN_FREE_GB} GB free")
    dt = now()
    jid = f"g-{dt.strftime('%Y%m%d%H%M%S')}-{secrets.token_hex(2)}"
    d = jdir(jid)
    os.makedirs(os.path.join(d, "in"))
    try:
        safe_extract(stdin, os.path.join(d, "in"))
        queue = os.path.join(d, "in", "queue.json")
        if not os.path.isfile(queue):
            raise Exit(6, "archive has no queue.json")
        script = os.path.join(home(), "bin", "gpu-queue.py")
        if not os.path.isfile(script):
            raise Exit(97, "gpu-queue.py not installed (gpu:setup)")
        py = os.environ.get("TTE_JOBS_PY") or os.path.expanduser("~/tte-gpu/venv/bin/python")
        dry = subprocess.run([py, script, queue, os.path.join(d, "work"), "--dry-run"], capture_output=True, text=True, cwd=d)
        if dry.returncode != 0:
            say((dry.stdout + dry.stderr).strip())
            raise Exit(6 if dry.returncode == 6 else 1, "dry-run failed")
    except Exit:
        shutil.rmtree(d, ignore_errors=True)
        raise
    eta = (dry.stdout.strip().splitlines() or [""])[-1]
    bulk = queue_is_bulk_first(queue)
    delay = None
    if bulk and not window_open(dt) and not args.now:
        delay = fmt_dt(next_window_start(dt))
    st = pq_state() or {"tasks": {}, "groups": {}}
    ahead = sum(len(v) for v in lane_view(st)["gpu"].values())
    cmd = ["add", "--group", "gpu", "--label", args.owner, "--print-task-id"]
    if delay:
        cmd += ["--delay", delay]
    cmd += ["--", "python3", os.path.abspath(__file__), "run-gpu", jid]
    r = pq(*cmd)
    m = re.search(r"\d+", r.stdout)
    if not m:
        raise Exit(1, "pueue add printed no task id")
    meta = {"id": jid, "owner": args.owner, "lane": "gpu", "tid": int(m.group()), "state": "queued", "created": time.time(),
            "bulk": bulk, "now": bool(args.now), "attempts": 0, "eta": eta, "start": delay or "now"}
    write_meta(meta)
    emit({"id": jid, "tid": meta["tid"], "place": ahead + 1, "ahead": ahead, "start": meta["start"], "eta": eta})
    return 0


def offload_dir(jid):
    return os.path.join(os.environ.get("TTE_OFFLOAD_HOME") or os.path.expanduser("~/tte-offload"), "jobs", jid)


def cmd_submit_raw(args, stdin):
    """cpu lanes: the job dir arrives as a tar on stdin (after the token line), is extracted to <offload>/jobs/<id> and
    queued as `ctl.py run-raw <id>` (pueue task) in cpu-short, cpu-full or cpu-unit."""
    if args.lane not in ("cpu-short", "cpu-full", "cpu-unit"):
        raise Exit(2, "lane must be cpu-short, cpu-full or cpu-unit")
    if not ID_RE.match(args.owner or "") or not ID_RE.match(args.id or ""):
        raise Exit(2, "bad owner or id")
    if not ID_RE.match("raw-" + args.id):
        raise Exit(2, "id too long")
    if free_gb() < MIN_FREE_GB:
        raise Exit(97, f"disk low: under {MIN_FREE_GB} GB free")
    d = offload_dir(args.id)
    if os.path.exists(d):
        raise Exit(2, f"job {args.id} already exists")
    os.makedirs(d)
    try:
        safe_extract(stdin, d, cap=RAW_CAP)
        if not os.path.isfile(os.path.join(d, "job.sh")):
            raise Exit(2, f"no job.sh in the upload for {args.id}")
    except (Exit, tarfile.TarError, OSError) as e:
        shutil.rmtree(d, ignore_errors=True)
        if isinstance(e, Exit):
            raise
        raise Exit(2, f"bad upload: {e}")
    key = job_key(d)
    with queue_lock():  # add, record and jump are one step: no other submit or reorder sees a half-written queue
        st = pq_state() or {"tasks": {}, "groups": {}}
        lanes = lane_view(st)
        if key and not args.force:
            hit = find_dup(key, time.time(), reuse=args.kind != "flake")
            if hit:
                shutil.rmtree(d, ignore_errors=True)
                return join_dup(hit[0], hit[1], args, lanes)
        ahead = sum(len(v) for v in lanes[args.lane].values())
        hold_cpu_if_low(args.lane, st)
        try:
            r = pq("add", "--group", args.lane, "--label", args.owner, "--print-task-id", "--",
                   "python3", os.path.abspath(__file__), "run-raw", args.id)
            m = re.search(r"\d+", r.stdout)
            if not m:
                raise Exit(1, "pueue add printed no task id")
        except Exit:
            shutil.rmtree(d, ignore_errors=True)
            raise
        meta = {"id": "raw-" + args.id, "kind": "raw", "job": args.id, "owner": args.owner, "lane": args.lane, "tid": int(m.group()),
                "state": "queued", "created": time.time(), "attempts": 0, "priority": args.priority}
        if key:
            meta.update(key=key, followers={args.owner: meta["created"]}, refs={args.owner: 1})
        if args.detach:
            meta["detached"] = True  # no poller: exempt from the follower-idle reap (the stale cap still applies)
        if args.kind:
            meta["job_kind"] = args.kind
        write_meta(meta)
        if args.priority in ("high", "top") and ahead:
            ahead -= jump_queue(meta)
        emit({"id": meta["id"], "tid": meta["tid"], "lane": args.lane, "place": ahead + 1, "ahead": ahead})
    return 0


def job_key(d):
    """The `# tte-key: <hex>` header of job.sh (first 20 lines), or None (no header, no dedupe)."""
    try:
        with open(os.path.join(d, "job.sh"), errors="replace") as f:
            for _, line in zip(range(20), f):
                m = KEY_RE.match(line.strip())
                if m:
                    return m.group(1).lower()
    except OSError:
        pass
    return None


def find_dup(key, ts, reuse=True):
    """(meta, "coalesced") for a queued/running job with this key, else (meta, "reused") for one that exited 0 within REUSE_H, else None."""
    hit = None
    for m in all_meta():
        if m.get("kind") != "raw" or m.get("key") != key:
            continue
        if m["state"] in ("queued", "running", "retry-wait"):
            return m, "coalesced"
        if (reuse and m["state"] == "done" and m.get("rc") == 0 and ts - float(m.get("finished") or 0) <= REUSE_H * 3600
                and os.path.isdir(os.path.join(offload_dir(m["job"]), "out"))):
            hit = hit or (m, "reused")
    return hit


def join_dup(m, how, args, lanes):
    """Answer a duplicate submit with the existing job's id. A coalesced caller becomes a follower and the job keeps the higher priority."""
    if how == "coalesced":
        m.setdefault("followers", {})[args.owner] = time.time()
        refs = m.setdefault("refs", {})
        refs[args.owner] = refs.get(args.owner, 1 if args.owner == m.get("owner") else 0) + 1
        if args.detach:
            m["detached"] = True
        raised = PRIO_RANK[args.priority] > PRIO_RANK.get(m.get("priority") or "normal", 0)
        if raised:
            m["priority"] = args.priority
        write_meta(m)
        if raised and m["state"] == "queued":
            jump_queue(m)
            lanes = lane_view(pq_state() or {"tasks": {}, "groups": {}})
    place = place_of(m, lanes)
    emit({"id": m["id"], "tid": m["tid"], "lane": m.get("lane"), "place": place, "ahead": (place - 1) if place else 0, "deduped": how})
    return 0


def jump_count(queued, now, age_cap=AGE_CAP_S, top=False):
    """Pure. `queued` = waiting jobs of one lane in start order, each {"priority", "created"}. A high-priority job goes behind every
    high job and every normal job older than `age_cap`, ahead of the rest. Returns how many trailing jobs it jumps (never a running job)."""
    keep = 0
    for i, j in enumerate(queued):
        if top:  # pc-gate (owner 2026-12-01): behind other top jobs only, whatever the age or priority of the rest (never a running job)
            if j.get("priority") == "top":
                keep = i + 1
        elif j.get("priority") in ("high", "top") or now - float(j.get("created") or now) >= age_cap:
            keep = i + 1
    return len(queued) - keep


@contextlib.contextmanager
def file_lock(name):
    """Exclusive flock on <home>/<name>; blocks until the holder is done. Order when both are held: queue.lock, then pause.lock."""
    fd = os.open(os.path.join(home(), name), os.O_CREAT | os.O_RDWR, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        os.close(fd)  # closing releases the flock


def queue_lock():
    """Lock on queue order (submit-raw add+jump, reorder)."""
    return file_lock("queue.lock")


def jump_queue(meta):
    """Move the freshly queued high-priority job `meta` ahead of the younger normal jobs in its lane (pueue switch, as cmd_reorder).
    Caller holds queue_lock. Before every switch the records and pueue state are read again. Metas are written after every successful
    swap so no task number is ever in two records; a refused switch (the task just started) stops the jump and keeps the place reached.
    A queued task without a record is never jumped. Returns jumps done."""
    done = 0
    while True:
        by_tid = {m.get("tid"): m for m in all_meta()}
        lanes = lane_view(pq_state() or {"tasks": {}, "groups": {}})
        ahead = [it for it in lanes[meta["lane"]]["queued"] if it["tid"] < meta["tid"]]
        rows = [by_tid.get(it["tid"]) or {"priority": "high"} for it in ahead]  # no record yet: treat as protected
        if jump_count(rows, time.time(), top=meta.get("priority") == "top") == 0:
            return done
        other = rows[-1]
        try:
            pq("switch", meta["tid"], other["tid"])
        except Exit:
            return done
        meta["tid"], other["tid"] = other["tid"], meta["tid"]
        write_meta(other)
        write_meta(meta)
        done += 1


def descendants(root):
    """Pids below `root` by ppid walk (portable fallback; BSD pkill/pgrep have no -s)."""
    try:
        out = subprocess.run(["ps", "-A", "-o", "pid=,ppid="], capture_output=True, text=True, timeout=10).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    kids = {}
    for line in out.splitlines():
        p = line.split()
        if len(p) == 2 and p[0].isdigit() and p[1].isdigit():
            kids.setdefault(int(p[1]), []).append(int(p[0]))
    found, todo = [], [root]
    while todo:
        for k in kids.get(todo.pop(), []):
            found.append(k)
            todo.append(k)
    return found


def kill_session(sid, sig):
    """Signal every process in session `sid` (job.sh and anything it started, even in other process groups).
    Linux: `pkill -s`. Elsewhere (BSD pkill lacks -s): the session's process group plus the ppid tree."""
    try:
        r = subprocess.run(["pkill", f"-{sig.name[3:]}", "-s", str(sid)], capture_output=True, timeout=10)
        if r.returncode in (0, 1):
            return
    except (OSError, subprocess.SubprocessError):
        pass
    for pid in descendants(sid) + [sid]:
        try:
            os.kill(pid, sig)
        except OSError:
            pass
    try:
        os.killpg(sid, sig)
    except OSError:
        pass


def cmd_run_raw(args):
    """The pueue task for one raw job: runs job.sh as its own session leader, kills the whole session on SIGTERM, records rc."""
    mid = "raw-" + args.id
    m = read_meta(mid)
    if not m:
        raise Exit(1, "no such job")
    if m["state"] in ("cancelling", "cancelled"):
        m["state"] = "cancelled"
        write_meta_main(m)
        return 143
    d = offload_dir(args.id)
    os.makedirs(os.path.join(d, "out"), exist_ok=True)
    m.update(state="running", attempts=m.get("attempts", 0) + 1, started=time.time())
    write_meta_main(m)
    env = dict(os.environ, TTE_JOB_LEADER="1")
    kill_at = []
    sids = []  # filled once job.sh is spawned; a SIGTERM before that is replayed below

    def on_term(*_):
        cur = read_meta(mid) or m
        if cur["state"] not in ("cancelling", "cancelled") and not cur.get("reason"):
            avail = mem_info()["avail_kb"]
            ram = f"{avail // 1024} MB" if avail is not None else "unknown"
            cur.update(reason=f"killed: SIGTERM to run-raw after {int(time.time() - m['started'])}s, no cancel requested "
                              f"(pueue kill/stop or WSL restart); free RAM {ram}, floor {RAM_FLOOR_MB} MB")
            write_meta(cur)
        if sids:
            kill_session(sids[0], signal.SIGTERM)
        if not kill_at:
            kill_at.append(time.time() + float(os.environ.get("TTE_JOBS_RAW_GRACE", "20")))

    # Installed BEFORE the spawn: a job that signals its parent at once (or pueue killing us right after start)
    # used to hit the default SIGTERM action and leave no reason in meta.
    signal.signal(signal.SIGTERM, on_term)
    with open(os.path.join(d, "out", "output.log"), "ab") as log:
        child = subprocess.Popen(["bash", "job.sh"], cwd=d, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                                 start_new_session=True, env=env)
    sid = child.pid  # session leader: pid == sid
    sids.append(sid)
    # test hook: widens the spawn-to-bookkeeping window so the early-SIGTERM ordering is reproducible
    time.sleep(float(os.environ.get("TTE_JOBS_RAW_SPAWN_DELAY", "0")))
    m = read_meta(mid) or m  # keep a reason the handler may already have written
    m["sid"] = sid
    write_meta_main(m)
    if kill_at:  # SIGTERM arrived before the session existed
        kill_session(sid, signal.SIGTERM)
    while True:
        try:
            # WNOWAIT: job.sh stays a zombie, so its sid cannot be reused while we sweep
            if os.waitid(os.P_PID, sid, os.WEXITED | os.WNOWAIT | os.WNOHANG) is not None:
                break
        except ChildProcessError:
            break
        if kill_at and time.time() >= kill_at[0]:
            kill_session(sid, signal.SIGKILL)
            kill_at[0] = time.time() + 1
        time.sleep(0.2)
    kill_session(sid, signal.SIGTERM)
    rc = child.wait()
    if rc < 0:
        rc = 128 - rc
    m = read_meta(mid) or m
    m.update(rc=rc, finished=time.time())
    if m["state"] in ("cancelling", "cancelled"):
        m["state"] = "cancelled"
    elif rc == 0:
        m["state"] = "done"
    else:
        m.update(state="failed", reason=m.get("reason") or f"job rc {rc}")
    write_meta_main(m)
    return rc


def cmd_run_gpu(args):
    """The pueue task for one gpu job: runs gpu-queue.py, maps its exit code (retry table), records it in meta."""
    m = read_meta(args.id)
    if not m:
        raise Exit(1, "no such job")
    if m["state"] in ("cancelling", "cancelled"):
        m["state"] = "cancelled"
        write_meta(m)
        return 143
    d = jdir(args.id)
    m.update(state="running", attempts=m.get("attempts", 0) + 1, started=time.time())
    write_meta(m)
    py = os.environ.get("TTE_JOBS_PY") or os.path.expanduser("~/tte-gpu/venv/bin/python")
    cmd = [py, os.path.join(home(), "bin", "gpu-queue.py"), os.path.join("in", "queue.json"), "work"]
    if m.get("now"):
        cmd.append("--now")
    env = dict(os.environ, TTE_GPU_LOCK=os.path.expanduser("~/tte-gpu/gpu.lock"))
    child = subprocess.Popen(cmd, cwd=d, env=env)
    signal.signal(signal.SIGTERM, lambda *_: child.terminate())
    rc = child.wait()
    m = read_meta(args.id) or m
    m.update(rc=rc, finished=time.time())
    if m["state"] == "cancelling":
        m["state"] = "cancelled"
    elif rc == 0:
        m["state"] = "done"
    elif rc == 2 or rc in RETRY_SHORT_RC:
        if m["attempts"] > MAX_RETRIES:
            m.update(state="failed", reason=f"gave up after {MAX_RETRIES} retries (last rc {rc})")
        else:
            at = next_window_start(now() + timedelta(seconds=0)) if rc == 2 else now() + timedelta(minutes=10)
            if rc == 2 and window_open(now()):
                at = (now() + timedelta(hours=16)).replace(hour=23, minute=0, second=0, microsecond=0)
            m.update(state="retry-wait", reason=f"gpu-queue rc {rc}", retry_at=at.timestamp())
            m.pop("finished", None)
    else:
        m.update(state="failed", reason=f"gpu-queue rc {rc}")
    write_meta(m)
    return rc


def admin_cancel_log(m, who):
    """One audit line per admin cancel of another owner's job (never the token): time, caller, job id, job owner, state."""
    line = f"{fmt_dt(datetime.now())} admin-cancel by={who} id={m['id']} owner={m['owner']} state={m['state']}\n"
    with open(os.path.join(home(), "admin-cancel.log"), "a") as f:
        f.write(line)
    say(line.strip())


def cmd_cancel(args, is_admin):
    m = read_meta(args.id)
    if not m:
        raise Exit(2, "no such job")
    fol = m.get("followers") or {}
    if m["owner"] != args.owner and args.owner not in fol and not (args.force and is_admin):
        raise Exit(77, "not your job")
    if args.force and not is_admin:
        raise Exit(77, "--force needs the admin token")
    if m["state"] in FINAL:
        emit({"id": m["id"], "state": m["state"]})
        return 0
    if args.force and is_admin and m["owner"] != args.owner and args.owner not in fol:
        admin_cancel_log(m, args.owner)
    refs = m.get("refs") or {}
    if m.get("key") and not args.force and refs.get(args.owner, 1) > 1:  # another run of this owner still waits on the job
        refs[args.owner] -= 1
        m["refs"] = refs
        write_meta(m)
        emit({"id": m["id"], "state": m["state"], "detached": True, "followers": len(fol)})
        return 0
    if m.get("key") and not args.force and len(set(fol) | {m["owner"]}) > 1:  # a follower (or the owner) leaves; the job runs for the rest
        fol.pop(args.owner, None)
        refs.pop(args.owner, None)
        m["refs"] = refs
        if m["owner"] == args.owner:
            m["owner"] = next(iter(fol))
        m["followers"] = fol
        write_meta(m)
        emit({"id": m["id"], "state": m["state"], "detached": True, "followers": len(fol)})
        return 0
    tid = m["tid"]
    st = pq_state() or {"tasks": {}}
    kind = (st["tasks"].get(tid) or {}).get("kind")
    if kind == "Running":
        m["state"] = "cancelling"
        write_meta(m)
        pq("kill", "--signal", "sigterm", tid, check=False)
        deadline = time.time() + float(os.environ.get("TTE_JOBS_GRACE", "30"))
        while time.time() < deadline:
            cur = pq_state()
            if cur is None or (cur["tasks"].get(tid) or {}).get("kind") != "Running":
                break
            time.sleep(0.5)
        else:
            pq("kill", tid, check=False)
    elif kind is not None:
        pq("remove", tid, check=False)
    m["state"] = "cancelled"
    write_meta(m)
    emit({"id": m["id"], "state": "cancelled"})
    return 0


def cmd_status(args):
    st = reconcile() or {"tasks": {}, "groups": {}}
    dt = now()
    beat = 0
    try:
        with open(os.path.join(home(), "watchdog.beat")) as f:
            beat = int(f.read())
    except (OSError, ValueError):
        pass
    lanes = lane_view(st)
    for lane in unrecorded_pauses(st, pause_state()):
        lanes[lane]["paused_unrecorded"] = True
    emit({"time": fmt_dt(dt), "window_open": window_open(dt), "gpu": gpu_info(), **load_info(), "mem": mem_info(),
          "disk_free_gb": round(free_gb(), 1), "lanes": lanes, "paused": {k: v for k, v in pause_state().items() if k in ("thermal", "ram", "admin")},
          "held": pause_state().get("cpu_ram_reason") if pause_state().get("cpu_ram") else None,
          "top_held": pause_state().get("top_held"),
          "watchdog_age_s": int(time.time() - beat) if beat else None})
    return 0


def place_of(m, lanes):
    q = lanes.get(m.get("lane"), {}).get("queued", [])
    for i, it in enumerate(q):
        if it["tid"] == m.get("tid"):
            return i + 1
    return None


def cmd_list(args):
    st = reconcile() or {"tasks": {}, "groups": {}}
    lanes = lane_view(st)
    rows = []
    for m in all_meta():
        if not args.all and m["owner"] != args.owner:
            continue
        rows.append({"id": m["id"], "owner": m["owner"], "lane": m.get("lane"), "state": m["state"], "place": place_of(m, lanes),
                     "rc": m.get("rc"), "start": m.get("start"), "reason": m.get("reason")})
    emit({"jobs": rows})
    return 0


def cmd_log(args):
    jdir(args.id)
    m = read_meta(args.id) or {}
    reconcile(metas=[m] if m else [])  # only this job; all_meta() would read every record on each poll
    m = read_meta(args.id) or {}
    fol = m.get("followers")
    who = [o for o in fol if o == args.owner or not args.owner] if fol else []  # this owner's poll time (every follower when the caller sends no owner)
    if any(time.time() - float(fol[o]) > 30 for o in who):
        for o in who:
            fol[o] = time.time()
        m["followers"] = fol
        write_meta(m)
    p = os.path.join(jdir(args.id), "work", "progress.log")
    if m.get("kind") == "raw":
        p = os.path.join(offload_dir(m["job"]), "out", "output.log")
    data = b""
    try:
        with open(p, "rb") as f:
            f.seek(args.offset)
            data = f.read()
    except OSError:
        pass
    extra = {}
    if m.get("kind") == "raw" and m.get("started"):
        extra["wait_sec"] = round(m["started"] - m.get("created", m["started"]), 1)
    emit({"state": m.get("state", "unknown"), "rc": m.get("rc"), "offset": args.offset + len(data), "text": data.decode("utf8", "replace"), **extra})
    return 0


def cmd_fetch(args):
    d = jdir(args.id)
    m = read_meta(args.id)
    if not m:
        raise Exit(2, "no such job")
    if m.get("kind") == "raw":
        return fetch_raw(m)
    work = os.path.join(d, "work")
    if not os.path.isdir(work):
        raise Exit(2, "no results yet")
    m["fetched"] = time.time()
    write_meta(m)
    names = [n for n in ("out", "meta.jsonl", "progress.log") if os.path.exists(os.path.join(work, n))]
    sys.stdout.flush()
    with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as tf:
        for n in names:
            tf.add(os.path.join(work, n), arcname=n)
    return 0


def fetch_raw(m):
    """Tar of <offload>/jobs/<id>/out/ (members relative to out/) plus status.json when present; big runs drop *.zip."""
    d = offload_dir(m["job"])
    out = os.path.join(d, "out")
    if not os.path.isdir(out):
        raise Exit(2, "no results yet")
    m["fetched"] = time.time()
    write_meta(m)
    files = []
    for root, _, names in os.walk(out):
        for n in names:
            p = os.path.join(root, n)
            files.append((p, os.path.relpath(p, out)))
    status = os.path.join(d, "status.json")
    if os.path.isfile(status) and not os.path.exists(os.path.join(out, "status.json")):
        files.append((status, "status.json"))
    if sum(os.path.getsize(p) for p, _ in files) > FETCH_ZIP_DROP:
        files = [f for f in files if not f[0].endswith(".zip")]
    sys.stdout.flush()
    with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as tf:
        for p, arc in files:
            tf.add(p, arcname=arc, recursive=False)
    return 0


def gc(days=None):
    days = RETENTION_DAYS if days is None else days
    cutoff = time.time() - days * 86400
    removed = []
    for m in all_meta():
        if m["state"] not in FINAL:
            continue
        end = max(m.get("fetched", 0), m.get("finished", 0)) or m.get("created", 0)
        if end and end < cutoff:
            shutil.rmtree(jdir(m["id"]), ignore_errors=True)
            if m.get("kind") == "raw":
                shutil.rmtree(offload_dir(m["job"]), ignore_errors=True)
            removed.append(m["id"])
    pq("clean", check=False)
    return removed


def remove_checks(args):
    """The meta of the job `remove` may delete, else Exit. Run again under queue_lock right before the delete."""
    m = read_meta(args.id)
    if not m:
        raise Exit(2, "no such job")
    if m["owner"] != args.owner:
        raise Exit(77, "not your job")
    if m["state"] not in FINAL:
        raise Exit(2, f"job is {m['state']}, only final jobs can be removed")
    if set(m.get("followers") or {}) - {args.owner}:
        raise Exit(2, "job is shared with other owners")
    return m


def cmd_remove(args):
    """Owner-scoped removal of ONE final job directory. Dry run unless --yes. --yes needs --referenced=<ids> (the client's reference
    scan: nightly status, pc:gate, known-red, red inbox, recent ledger rows); an id in it is refused (78). The delete runs under
    queue_lock (the lock submit-raw takes to join a duplicate) after the checks are repeated, and reports removed only when the dir is gone."""
    refs = None if args.referenced is None else {x for x in args.referenced.split(",") if x}
    if args.yes and refs is None:
        raise Exit(2, "--yes needs --referenced=<ids from the client reference scan>")
    if refs is not None and args.id in refs:
        raise Exit(78, "job is referenced (nightly status, pc:gate, known-red, red inbox or recent ledger rows)")
    m = remove_checks(args)
    if not args.yes:
        paths = [jdir(m["id"])] + ([offload_dir(m["job"])] if m.get("kind") == "raw" and m.get("job") else [])
        emit({"id": m["id"], "state": m["state"], "removed": False, "dry_run": True, "would_remove": [os.path.basename(p) for p in paths]})
        return 0
    with queue_lock():
        m = remove_checks(args)  # a concurrent submit-raw may have joined the job as a follower since the first read
        paths = [jdir(m["id"])] + ([offload_dir(m["job"])] if m.get("kind") == "raw" and m.get("job") else [])
        for p in paths:
            try:
                if os.path.exists(p):
                    shutil.rmtree(p)
            except OSError as e:
                raise Exit(1, f"could not remove {os.path.basename(p)}: {e.strerror or type(e).__name__}")
        left = [os.path.basename(p) for p in paths if os.path.exists(p)]
        if left:
            raise Exit(1, f"still present after remove: {', '.join(left)}")
    emit({"id": m["id"], "state": m["state"], "removed": True, "dry_run": False})
    return 0


def cmd_pause(args, resume):
    with file_lock("pause.lock"):  # the watchdog must not start the group or save over the flag halfway through
        p = pause_state()
        p["admin"] = not resume
        save_pause(p)
        if resume:
            if not (p.get("thermal") or p.get("ram")):
                pq("start", "--group", "gpu")
                p["paused_by_us"] = False
                save_pause(p)
        else:
            pq("pause", "--group", "gpu", "--wait")
            p["paused_by_us"] = True
            save_pause(p)
    emit({"paused": p["admin"]})
    return 0


def cmd_reorder(args):
    with queue_lock():
        a, b = read_meta(args.id), read_meta(args.before)
        if not a or not b:
            raise Exit(2, "no such job")
        pq("switch", a["tid"], b["tid"])
        a["tid"], b["tid"] = b["tid"], a["tid"]
        write_meta(a)
        write_meta(b)
    emit({"swapped": [a["id"], b["id"]]})
    return 0


def cmd_init(args):
    """First-time (or --rotate) setup, no token needed (the caller already has ssh): create tokens and the private pueue config."""
    os.makedirs(os.path.join(home(), "bin"), exist_ok=True)
    cfg = os.path.join(home(), "pueue.yml")
    if not os.path.exists(cfg):
        atomic_text(cfg, "shared:\n  pueue_directory: %s\n  use_unix_socket: true\n  unix_socket_path: %s\n"
                    % (os.path.join(home(), "pueue"), os.path.join(home(), "pueue.sock")))
    if read_secret("token") and not args.rotate:
        emit({"initialized": False})
        return 0
    out = {}
    for name, key in (("token", "token"), ("admin.token", "admin")):
        out[key] = secrets.token_hex(16)
        atomic_text(os.path.join(home(), name), out[key], 0o600)
    emit({"initialized": True, **out})
    return 0


def cmd_selftest(args):
    problems = []
    v1 = pq("--version", check=False).stdout.strip()
    r2 = subprocess.run([pueued_bin(), "--version"], capture_output=True, text=True)
    if v1.split()[-1:] != r2.stdout.strip().split()[-1:]:
        problems.append(f"version mismatch: {v1!r} vs {r2.stdout.strip()!r}")
    h = pq("add", "--help", check=False).stdout
    for flag in ("--group", "--delay", "--label", "--print-task-id"):
        if flag not in h:
            problems.append(f"pueue add lacks {flag}")
    emit({"ok": not problems, "problems": problems, "version": v1})
    return 0 if not problems else 97


def build_parser():
    ap = argparse.ArgumentParser(prog="ctl.py")
    sp = ap.add_subparsers(dest="verb", required=True)
    for v in ("version", "ensure", "status", "selftest", "gc"):
        sp.add_parser(v)
    w = sp.add_parser("watchdog"); w.add_argument("--once", action="store_true")
    s = sp.add_parser("submit"); s.add_argument("--owner", required=True); s.add_argument("--now", action="store_true")
    r = sp.add_parser("submit-raw"); r.add_argument("--owner", required=True); r.add_argument("--lane", required=True); r.add_argument("--priority", choices=("normal", "high", "top"), default="normal"); r.add_argument("--force", action="store_true"); r.add_argument("--detach", action="store_true"); r.add_argument("--kind"); r.add_argument("id")
    rr = sp.add_parser("run-raw"); rr.add_argument("id")
    g = sp.add_parser("run-gpu"); g.add_argument("id")
    c = sp.add_parser("cancel"); c.add_argument("--owner", required=True); c.add_argument("--force", action="store_true"); c.add_argument("id")
    rm = sp.add_parser("remove"); rm.add_argument("--owner", required=True); rm.add_argument("--yes", action="store_true"); rm.add_argument("--referenced", default=None); rm.add_argument("id")
    l = sp.add_parser("list"); l.add_argument("--owner", default=""); l.add_argument("--all", action="store_true")
    lg = sp.add_parser("log"); lg.add_argument("id"); lg.add_argument("--offset", type=int, default=0); lg.add_argument("--owner", default="")
    f = sp.add_parser("fetch"); f.add_argument("id")
    sp.add_parser("pause"); sp.add_parser("resume")
    rs = sp.add_parser("ram-summary"); rs.add_argument("--last", type=int, default=20)
    i = sp.add_parser("init"); i.add_argument("--rotate", action="store_true")
    ro = sp.add_parser("reorder"); ro.add_argument("id"); ro.add_argument("--before", required=True)
    return ap


ADMIN_VERBS = ("pause", "resume", "reorder")


def main(argv=None, stdin=None):
    argv = sys.argv[1:] if argv is None else argv
    stdin = stdin or sys.stdin.buffer
    try:
        args = build_parser().parse_args(argv)
    except SystemExit as e:
        return 2 if e.code else 0
    try:
        if args.verb == "version":
            emit({"caps": ["raw-e2e", "raw-priority", "raw-priority-top", "raw-lane-unit", "raw-dedupe", "raw-reap"], "raw_cap_mb": RAW_CAP // (1024 * 1024)})
            return 0
        if args.verb == "init":
            return cmd_init(args)
        if args.verb in ("run-gpu", "run-raw", "watchdog"):
            if args.verb == "run-gpu":
                return cmd_run_gpu(args)
            if args.verb == "run-raw":
                return cmd_run_raw(args)
            emit(cmd_watchdog(args))
            return 0
        line = stdin.readline().decode("utf8", "replace")
        is_admin = authenticate(line, need_admin=args.verb in ADMIN_VERBS or (args.verb == "cancel" and args.force))
        os.makedirs(jobs_dir(), exist_ok=True)
        if args.verb != "selftest":
            ensure()
        if args.verb == "submit":
            return cmd_submit(args, stdin, is_admin)
        if args.verb == "submit-raw":
            return cmd_submit_raw(args, stdin)
        if args.verb == "cancel":
            return cmd_cancel(args, is_admin)
        if args.verb == "remove":
            return cmd_remove(args)
        if args.verb == "status":
            return cmd_status(args)
        if args.verb == "list":
            return cmd_list(args)
        if args.verb == "ram-summary":
            return cmd_ram_summary(args)
        if args.verb == "log":
            return cmd_log(args)
        if args.verb == "fetch":
            return cmd_fetch(args)
        if args.verb == "gc":
            emit({"removed": gc()})
            return 0
        if args.verb == "ensure":
            emit({})
            return 0
        if args.verb in ("pause", "resume"):
            return cmd_pause(args, args.verb == "resume")
        if args.verb == "reorder":
            return cmd_reorder(args)
        if args.verb == "selftest":
            return cmd_selftest(args)
    except Exit as e:
        if e.msg:
            say(f"ctl: {e.msg}")
        return e.code
    return 2


if __name__ == "__main__":
    sys.exit(main())
