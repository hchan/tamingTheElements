#!/bin/bash
# disk-guard-v2.sh - tiered disk guard for the tamingTheElements Mac.
# Usage:  disk-guard-v2.sh          dry run, tiers chosen by free space (prints "would ...")
#         disk-guard-v2.sh report   dry run of ALL tiers, ignoring thresholds (for testing)
#         disk-guard-v2.sh go       apply the tiers that the free space calls for
# Env overrides: T1_GB=60 T3_GB=40 T4_GB=25 RATE_GB=15 IDLE_MIN=60
# Tiers: 1 merged/idle/clean worktrees (node_modules first), 2 real node_modules in idle
# worktrees, 3 regenerable artefacts + stale .scratch, 4 package-manager caches.
# Tier 5: finished-but-unmerged worktrees (clean, committed, locked ones excluded, no process, no commit or
# checkout in FINISHED_MIN minutes, default 15): only node_modules and build output (test-results,
# playwright-report, blob-report, dist) go; source, branches and commits stay.
# Tiers 5 and 6 also drop <gitdir>/tte-e2e-build of those worktrees. Tier 1 runs `corepack pnpm worktree:prune --apply --salvage --max 40 --min-age 120` in rounds (up to 8, until under 78% used and at most WT_CAP (60) worktrees, or a round removes nothing; the count cap also triggers tier 1 with space free)
# when tools/dev/worktree-prune.ts exists and exits 0; otherwise (script missing or failing) the loop in tier1 runs as before.
# Tier 7 (harder reclaim) is described above its body; threshold T7_GB (default T1_GB).
# Tier 6: fetched e2e output in agent-* worktrees whose branch is an ancestor of main (git merge-base --is-ancestor) and
# that are not locked by a live pid: .scratch/remote-e2e, .scratch/pc-shots, .scratch/headless-shots, playwright-report,
# test-results go (each deletion logged with its size); source, branches, other .scratch files and non-agent-* worktrees
# (gpu-job-server) stay. Runs after tier 5, threshold T6_GB (default T1_GB).
# Never touches: nightly-wt, worktrees with unmerged commits, chain* branches, hero-sd/hf,
# audio/weights, audio/.venv, sdvenv. Rate log: ~/claudetmp/disk-log.tsv (epoch, free GB).
# Trend log: one line per run appended to DISK_GUARD_LOG (default ~/Library/Logs/dev.tte.disk-guard.log):
#   <ISO UTC time> free=<N>G used=<N>% worktrees_removed=<N>
# A failed action prints `FAILED: <what> (exit N): <first error line>` (git's own message: locked, dirty, ...); failed
# `git worktree remove` reasons are counted and printed as `N x <reason>` before `free after`.
# Exit status (go mode only): 1 when an action FAILED, a tier stalled, or free space after is still under FLOOR_GB; dry, report, try, line: 0.
# Lock: `go` takes $HOME/claudetmp/disk-guard.lock (mkdir + pid); a second `go` prints one line and exits 0 at once.
# Time limit: each tier body runs in a background subshell for at most DISK_GUARD_TIER_SEC (default 300) seconds;
# past that it is killed, `tier N stalled` is logged and the next tier runs.
# Tier 1 under the launch floor (FLOOR_GB, default 20 = LAUNCH_FLOOR_GB in tools/ci/pool-disk.ts): the idle (age) filter is dropped,
# so every merged, clean worktree without a running process goes, except fresh worktrees that never committed (no commit in
# their HEAD reflog), which still need to be idle. Locked-by-live-pid, dirty and unmerged worktrees stay as always.
# The coordinator tick runs `sh tools/ci/disk-guard.sh` (see ideas/done/disk-guard-wrapper-in-repo.md).
# `disk-guard.sh line` prints a line from FREE_GB, USED_PCT, REMOVED, NOW_ISO (for the format test).
set -u
MODE=${1:-dry}
# DISK_GUARD_DRY_RUN (any non-empty value) forces a dry run: tests and builders set it so nothing is ever really pruned.
[ -n "${DISK_GUARD_DRY_RUN:-}" ] && MODE=dry
REPO=$HOME/tamingTheElements; WT=$REPO/.claude/worktrees
LOG=$HOME/claudetmp/disk-log.tsv
T1=${T1_GB:-60}; T2=${T2_GB:-$T1}; T3=${T3_GB:-40}; T4=${T4_GB:-25}; T5=${T5_GB:-$T3}; T6=${T6_GB:-$T1}; T7=${T7_GB:-$T1}; FIN=${FINISHED_MIN:-15}; FLOOR=${FLOOR_GB:-20}; RATE=${RATE_GB:-15}; IDLE=${IDLE_MIN:-60}
case "$IDLE" in ''|*[!0-9]*|0[0-9]*) echo "disk-guard: IDLE_MIN='$IDLE' is not an integer, using 60" >&2; IDLE=60;; esac
DATA_VOL=/System/Volumes/Data; [ -d "$DATA_VOL" ] || DATA_VOL=/  # Linux (the PC gate lane) has no Data volume
free_gb() {  # DISK_GUARD_FREE_SEQ (test only): file of GB values, one consumed per call, the last one repeats
  if [ -n "${DISK_GUARD_FREE_SEQ:-}" ]; then
    local v; v=$(head -n 1 "$DISK_GUARD_FREE_SEQ"); [ "$(wc -l < "$DISK_GUARD_FREE_SEQ")" -gt 1 ] && sed -i.bak 1d "$DISK_GUARD_FREE_SEQ"
    printf '%d' "$v"; return
  fi
  df -k "$DATA_VOL" | awk 'NR==2{printf "%d", $4/1048576}'
}
used_pct() { df -k "$DATA_VOL" | awk 'NR==2{gsub("%","",$5); printf "%d", $5}'; }
trend_line() { printf '%s free=%sG used=%s%% worktrees_removed=%s\n' "$1" "$2" "$3" "$4"; }
if [ "$MODE" = line ]; then trend_line "${NOW_ISO:-}" "${FREE_GB:-}" "${USED_PCT:-}" "${REMOVED:-0}"; exit 0; fi
TREND_LOG=${DISK_GUARD_LOG:-$HOME/Library/Logs/dev.tte.disk-guard.log}
removed=0
trend_warned=0
trend_append() {  # trend_append <line>: append to the trend log; a failed write warns once per run on stderr, never changes the exit code
  printf '%s\n' "$1" >> "$TREND_LOG" 2>/dev/null && return 0
  [ "$trend_warned" = 1 ] || { trend_warned=1; echo "disk-guard: trend log not written: $TREND_LOG" >&2; }
  return 0
}
log_trend() {  # append this run's line; never let logging fail the guard
  mkdir -p "$(dirname "$TREND_LOG")" 2>/dev/null
  trend_append "$(trend_line "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(free_gb)" "$(used_pct)" "$removed")"
}
LOCKD=$HOME/claudetmp/disk-guard.lock; have_lock=0
FAILF=$HOME/claudetmp/disk-guard.failed.$$
FAILN=$HOME/claudetmp/disk-guard.failcount.$$  # one byte per failed action or stalled tier; a file survives the tier subshells
mkdir -p "$HOME/claudetmp" 2>/dev/null; : > "$FAILN" 2>/dev/null  # create before use, so the read below never hits a missing file
note_fail() { printf x >> "$FAILN" 2>/dev/null; return 0; }
cleanup() { log_trend; rm -f "$FAILF" "$FAILN"; [ "$have_lock" = 1 ] && rm -rf "$LOCKD"; return 0; }
trap cleanup EXIT
trap 'exit 143' TERM INT
TIER_SEC=${DISK_GUARD_TIER_SEC:-300}; RMF=$HOME/claudetmp/disk-guard.removed.$$
kill_tree() {  # kill_tree <pid>: kill a process and all its descendants (children first found, then the pid); no setsid on macOS
  local c
  for c in $(pgrep -P "$1" 2>/dev/null); do kill_tree "$c"; done
  kill "$1" 2>/dev/null; return 0
}
run_body() {  # run_body <fn>: run a tier body with the time limit; a stalled one is killed and logged
  local fn=$1 pid t=0 lim=$TIER_SEC
  [ "$fn" = tier1 ] && lim=${DISK_GUARD_TIER1_SEC:-$TIER_SEC}  # tier 1 (worktree:prune rounds) may have its own, longer limit
  : > "$RMF" 2>/dev/null
  if [ "${DISK_GUARD_STALL_TIER:-}" = "$tier_n" ]; then ( sh -c 'sleep 60 & [ -n "$DISK_GUARD_STALL_PIDFILE" ] && echo $! > "$DISK_GUARD_STALL_PIDFILE"; wait' ) & else ( "$fn" ) & fi  # stall: test only
  pid=$!
  while kill -0 "$pid" 2>/dev/null; do
    if [ "$t" -ge "$lim" ]; then
      kill_tree "$pid"
      # Tier 1 works in rounds: a round already finished with removals (RMF has a byte) means the tier made progress and only ran
      # out of time, so it resumes next pass; that is a budget stop, not a stall. No progress at all stays a stall.
      if [ "$fn" = tier1 ] && [ -s "$RMF" ]; then
        echo "tier $tier_n reached its ${lim}s budget after progress, resumes next pass"
        trend_append "$(printf '%s tier=%s budget=%ss progress=1' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$tier_n" "$lim")"
      else
        note_fail
        echo "tier $tier_n stalled (over ${lim}s), moving on"
        trend_append "$(printf '%s tier=%s stalled=%ss' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$tier_n" "$lim")"
      fi
      break
    fi
    sleep "${DISK_GUARD_POLL_SEC:-1}"; t=$((t+1))  # poll interval in s; tests set it small, the stall limits count polls
  done
  wait "$pid" 2>/dev/null
  [ "$fn" = tier1 ] && removed=$(wc -c < "$RMF" 2>/dev/null | tr -d ' ')
  rm -f "$RMF"; removed=${removed:-0}
}
tier_n=""; tier_t0=0
tier_due() {  # tier_due <n> <threshold>: should tier n run? Re-checks free space; stops once above the floor (T1).
  if [ "$MODE" = go ] && [ "$avail" -ge "$T1" ] && { [ "$1" != 1 ] || [ "$overcap" = 0 ]; }; then
    echo "skip tier $1: ${avail}G free is at or above the floor (${T1}G)"; return 1
  fi
  [ "$MODE" = report ] || [ "$avail" -lt "$2" ] || { [ "$1" = 1 ] && [ "$overcap" = 1 ]; } || return 1
  tier_n=$1; tier_t0=$SECONDS
  [ "${DISK_GUARD_STUB_TIERS:-}" = 1 ] && [ "${DISK_GUARD_STALL_TIER:-}" != "$1" ] && return 1  # test only: time and log the tier, run no cleanup
  return 0
}
tier_done() {  # log this tier's elapsed seconds (stdout + trend log) and re-read free space
  [ -n "$tier_n" ] || return 0
  local e=$((SECONDS - tier_t0))
  echo "tier $tier_n took ${e}s"
  mkdir -p "$(dirname "$TREND_LOG")" 2>/dev/null
  trend_append "$(printf '%s tier=%s elapsed=%ss' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$tier_n" "$e")"
  tier_n=""; [ "$MODE" = go ] && avail=$(free_gb)
  return 0
}
fail_summary() {  # one line per distinct worktree-remove failure reason, commonest first
  [ -s "$FAILF" ] || return 0
  echo "worktree remove failures by reason:"
  sort "$FAILF" | uniq -c | sort -rn | sed 's/^ *\([0-9]*\) \(.*\)/  \1 x \2/'
}
act() {  # act <description> <command...>; on failure print WHY (the command's own error text)
  local d=$1 out rc; shift
  if [ "$MODE" = go ]; then
    out=$("$@" 2>&1); rc=$?
    if [ "$rc" = 0 ]; then echo "done: $d"; else
      out=$(printf '%s\n' "$out" | head -n 1 | cut -c1-300)  # git's first stderr line is the reason
      echo "FAILED: $d (exit $rc): ${out:-no error text}"; note_fail
      case "$d" in "git worktree remove "*)  # reason with quoted paths blanked, counted in the summary
        printf '%s\n' "$(printf '%s' "${out:-no error text}" | sed "s/'[^']*'/PATH/g")" >> "$FAILF" 2>/dev/null;; esac
    fi
  else echo "would: $d"; fi
}
lock_state() {  # lock_state <lock reason text|empty>: "none" (not locked), "stale" (pid dead or unknown), "live" (pid alive)
  local r=$1 pid
  [ -n "$r" ] || { echo none; return; }
  pid=$(printf '%s' "$r" | sed -n 's/.*(pid \([0-9][0-9]*\).*/\1/p')
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then echo live; else echo stale; fi
}
lock_reason() {  # the lock line of worktree $1 after "locked" (a bare "locked" gives "-"), empty when not locked
  git -C "$REPO" worktree list --porcelain | awk -v w="worktree $1" '$0==w{f=1;next} f&&/^$/{exit} f&&/^locked/{sub(/^locked ?/,""); print ($0==""?"-":$0); exit}'
}
# A lock naming a long-lived coordinator pid says nothing about the worktree: treat a lock as live only when a file
# changed in the last LOCK_LIVE_MIN minutes (a process with the worktree as cwd is `busy`, checked separately).
lock_recent() { [ -n "$(find "$1" -mmin -"${LOCK_LIVE_MIN:-30}" -not -path '*/node_modules/*' -not -path '*/.git/*' -print -quit 2>/dev/null)" ]; }
if [ "$MODE" = lockstate ]; then lock_state "${2:-}"; exit 0; fi  # test only
# `disk-guard.sh try <description> <command...>` runs one action as in mode go (for the failure-message test).
if [ "$MODE" = try ]; then MODE=go; shift; act "$@"; fail_summary; exit 0; fi
if [ "$MODE" = go ]; then  # single instance
  mkdir -p "$(dirname "$LOCKD")" 2>/dev/null
  if ! mkdir "$LOCKD" 2>/dev/null; then
    [ -d "$LOCKD" ] || { echo "disk-guard: cannot create lock $LOCKD" >&2; trap - EXIT; exit 2; }
    op=$(cat "$LOCKD/pid" 2>/dev/null)
    if [ -n "$op" ] && kill -0 "$op" 2>/dev/null; then
      echo "disk-guard already running (pid $op), exiting"; trap - EXIT; exit 0
    fi
    echo "note: removing stale lock (pid ${op:-?})"; rm -rf "$LOCKD"
    mkdir "$LOCKD" 2>/dev/null || { echo "disk-guard: cannot take lock $LOCKD" >&2; trap - EXIT; exit 2; }
  fi
  have_lock=1; echo $$ > "$LOCKD/pid"
fi
now=$(date +%s); avail=$(free_gb)

# --- rate guard: compare with the oldest sample from the last 60-90 min ---
mkdir -p "$(dirname "$LOG")" 2>/dev/null
printf '%s\t%s\n' "$now" "$avail" >> "$LOG"
tail -n 2000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
prev=$(awk -v n="$now" '$1>=n-5400 && $1<=n-3600 {print $2; exit}' "$LOG")
drop=0; [ -n "$prev" ] && drop=$((prev - avail))
ratemsg=""; [ "$drop" -gt "$RATE" ] && ratemsg="WARN free space fell ${drop}G in the last hour (${prev}G -> ${avail}G)"

wt_count() { ls -1 "$WT" 2>/dev/null | wc -l | tr -d ' '; }
nwt=$(wt_count); WT_CAP=${WT_CAP:-60}; overcap=0; [ "$nwt" -gt "$WT_CAP" ] && overcap=1  # too many worktrees runs tier 1 even with space free
if [ "$MODE" != report ] && [ "$avail" -ge "$T1" ] && [ "$overcap" = 0 ]; then
  echo "disk ok: ${avail}G free (tier1 <${T1}G), ${nwt} worktrees, 1h change -${drop}G${ratemsg:+ | $ratemsg}"
  exit 0
fi
[ -n "$ratemsg" ] && echo "$ratemsg"
echo "disk: ${avail}G free, ${nwt} worktrees, mode=$MODE"

protected() {  # refuse anything on the never-touch list
  # Match the path below $REPO: an ancestor dir named nightly-wt (the nightly precheck runs from one) must not protect everything.
  case "${1#"$REPO"/}" in *nightly-wt*|*hero-sd/hf*|*audio/weights*|*audio/.venv*|*sdvenv*) return 0;; esac
  return 1
}
rmpath() { protected "$1" && { echo "skip protected: $1"; return; }; act "rm -rf $1 ($(du -sh "$1" 2>/dev/null | cut -f1))" rm -rf "$1"; }

# Busy = some process has its cwd or a command-line argument inside the path.
BUSY=$( { lsof -a -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'; ps -axww -o command= 2>/dev/null; } | grep -o "$WT/[^/ ]*" | sort -u)
busy() { printf '%s\n' "$BUSY" | grep -qxF "$1"; }
reflog_age_min() {  # minutes since the last HEAD reflog ENTRY of gitdir $1 (the entry time, never the logs/HEAD mtime:
  # `git gc` rewrites that file, which made every worktree look active); empty when there is no entry
  local e; e=$(tail -n 1 "$1/logs/HEAD" 2>/dev/null | cut -f1 | awk '{print $(NF-1)}')
  case "$e" in ''|*[!0-9]*) return 0;; esac
  echo $(( ($(date +%s) - e) / 60 ))
}
idle() {  # no file (outside node_modules) and no commit/checkout (last reflog entry) in IDLE minutes;
  # the index is ignored on purpose: any `git status` (this script, coord tools) rewrites it.
  local gd a; gd=$(git -C "$1" rev-parse --absolute-git-dir 2>/dev/null)
  if [ -n "$gd" ]; then a=$(reflog_age_min "$gd"); [ -n "$a" ] && [ "$a" -lt "$IDLE" ] && return 1; fi
  [ -z "$(find "$1" -name node_modules -prune -o -mmin -"$IDLE" -print -quit 2>/dev/null)" ]
}
merged() {  # branch has nothing that main lacks (ancestor, or every commit patch-equivalent); fails closed: any git error = not merged
  local b=$1 n c
  n=$(git -C "$REPO" rev-list --count "main..$b" 2>/dev/null) || return 1
  [ "$n" = 0 ] && return 0
  c=$(git -C "$REPO" cherry main "$b" 2>/dev/null) || return 1
  [ -z "$(printf '%s\n' "$c" | grep '^+')" ]
}
has_commits() {  # the worktree's HEAD reflog records at least one commit (a fresh zero-commit worktree has none)
  local gd; gd=$(git -C "$1" rev-parse --absolute-git-dir 2>/dev/null)
  [ -n "$gd" ] && grep -qE '[[:space:]]commit' "$gd/logs/HEAD" 2>/dev/null
}
clean() {  # fails closed: a git status that errors (broken gitdir) is not clean
  local o; o=$(git -C "$1" status --porcelain 2>/dev/null) || return 1
  [ -z "$(printf '%s\n' "$o" | grep -v node_modules | head -1)" ]
}

# worktree list: "<path> <branch|DETACHED>"
WTL=$(git -C "$REPO" worktree list --porcelain | awk '/^worktree /{p=$2} /^branch /{print p" "$2} /^detached/{print p" DETACHED"}' | grep "^$WT/")

# --- tier 1: merged (or done-idea) worktrees, clean, idle, no process ---
PRUNE_TS=$REPO/tools/dev/worktree-prune.ts
PRUNE_ARGS="--apply --salvage --max 40 --min-age 120"  # salvage refs keep dirty/unmerged work; worktrees under 2 h old stay
prune_goal() {  # stop target: enough space (PRUNE_STOP_GB free in tests, else under DISK_GUARD_STOP, default 78, percent used) and at most WT_CAP worktrees
  [ "$(wt_count)" -le "$WT_CAP" ] || return 1
  if [ -n "${PRUNE_STOP_GB:-}" ]; then [ "$(free_gb)" -ge "$PRUNE_STOP_GB" ]; else [ "$(used_pct)" -lt "${DISK_GUARD_STOP:-78}" ]; fi
}
tier1_prune() {  # the prune tool owns tier 1 when present; returns 0 only when it ran fine (else the old loop below runs)
  [ -f "$PRUNE_TS" ] || return 1
  if [ "$MODE" != go ]; then echo "would: corepack pnpm worktree:prune $PRUNE_ARGS (rounds, up to ${PRUNE_ROUNDS:-8})"; return 0; fi
  local out rc round=0
  while [ "$round" -lt "${PRUNE_ROUNDS:-8}" ]; do
    round=$((round+1))
    out=$(cd "$REPO" && corepack pnpm worktree:prune $PRUNE_ARGS 2>&1); rc=$?
    if [ "$rc" != 0 ]; then
      echo "FAILED: worktree:prune (exit $rc): $(printf '%s\n' "$out" | tail -n 1 | cut -c1-300); falling back to the loop"
      [ "$round" -gt 1 ] && { note_fail; return 0; }; return 1
    fi
    echo "done: worktree:prune $PRUNE_ARGS (round $round)"; printf '%s\n' "$out" | tail -n 5
    printf '%s\n' "$out" | grep -q '^removed ' || break  # a round that removes nothing ends the loop
    printf x >> "$RMF"
    git -C "$REPO" worktree prune 2>/dev/null
    prune_goal && { echo "prune goal reached after round $round"; break; }
  done
  return 0
}
tier1() {
  echo "== tier 1: merged/clean/idle worktrees"
  if tier1_prune; then git -C "$REPO" worktree prune 2>/dev/null; return 0; fi
  kept_done=0
  while read -r p b; do
    [ -n "$p" ] || continue  # the here-string of an empty list still yields one empty line
    b=${b#refs/heads/}
    protected "$p" && continue
    case "$b" in DETACHED|chain*|*/chain*) continue;; esac
    if ! merged "$b"; then
      # idea/WP merged on main under the branch's id, but commits differ: list only, never remove
      id=${b#wt-}; git -C "$REPO" log main --since=30.days --format=%s | grep -qF "($id)" && kept_done=$((kept_done+1))
      continue
    fi
    if [ "$avail" -lt "$FLOOR" ] && has_commits "$p"; then :; else idle "$p" || { echo "skip not idle: $p"; continue; }; fi  # under the floor age does not matter
    # one line per merged worktree that stays, so a silent skip never needs a `bash -x` replay
    if busy "$p"; then echo "skip busy: $p"; continue; fi
    clean "$p" || { echo "skip dirty: $p"; continue; }
    [ -d "$p/node_modules" ] && [ ! -L "$p/node_modules" ] && rmpath "$p/node_modules"
    case "$(lock_state "$(lock_reason "$p")")" in
      live) if lock_recent "$p"; then echo "skip locked worktree (owner pid alive, changed in last ${LOCK_LIVE_MIN:-30} min): $p"; continue; fi
        act "git worktree unlock $p (lock pid alive but worktree idle)" git -C "$REPO" worktree unlock "$p";;
      stale) act "git worktree unlock $p (stale lock)" git -C "$REPO" worktree unlock "$p";;
    esac
    act "git worktree remove $p ($b)" git -C "$REPO" worktree remove --force "$p"
    [ "$MODE" = go ] && [ ! -d "$p" ] && printf x >> "$RMF"
  done <<< "$WTL"
  [ "$kept_done" -gt 0 ] && echo "kept $kept_done worktrees whose idea merged but whose own commits are not in main (owner call)"
  [ "$MODE" = go ] && git -C "$REPO" worktree prune
}
if tier_due 1 "$T1"; then run_body tier1; fi
tier_done

# --- tier 2: real node_modules in idle worktrees (APFS clones: frees little, see report) ---
tier2() {
  echo "== tier 2: real node_modules in idle worktrees"
  for p in "$WT"/*; do
    [ -d "$p/node_modules" ] && [ ! -L "$p/node_modules" ] || continue
    protected "$p" && continue
    idle "$p" && ! busy "$p" && rmpath "$p/node_modules"
  done
}
if tier_due 2 "$T2"; then run_body tier2; fi
tier_done

# --- tier 3: regenerable artefacts + stale scratch ---
tier3() {
  echo "== tier 3: test-results, dist, playwright artefacts, stale .scratch"
  for p in "$WT"/*; do
    protected "$p" && continue
    idle "$p" && ! busy "$p" || continue
    for a in test-results playwright-report blob-report dist; do [ -e "$p/$a" ] && rmpath "$p/$a"; done
    [ -d "$p/.scratch" ] && find "$p/.scratch" -mindepth 1 -maxdepth 1 -mtime +7 ! -name '*.md' 2>/dev/null |
      while read -r s; do rmpath "$s"; done
  done
  for a in test-results playwright-report blob-report; do [ -e "$REPO/$a" ] && rmpath "$REPO/$a"; done
  # nightly-wt and the nightly:fix worktrees (reused for days, so their top-level mtime stays old) are never "stale": removing one leaves a dangling worktree record and breaks the next fix prep
  find "$REPO/.scratch" -mindepth 1 -maxdepth 1 -mtime +3 ! -name nightly-wt ! -name nightly-fix-wt ! -name nightly-fix-merge ! -name '*.md' 2>/dev/null |
    while read -r s; do rmpath "$s"; done
}
if tier_due 3 "$T3"; then run_body tier3; fi
tier_done

# --- tier 4: package-manager and tool caches (all re-downloadable) ---
pip_purge() {  # pip 21.x (Apple's) exits 1 when the cache is already empty; nothing to purge is not a failure
  local out rc; out=$(pip3 cache purge 2>&1); rc=$?
  case "$out" in *"ERROR: No matching packages"*) return 0;; esac
  printf '%s\n' "$out"; return "$rc"
}
tier4() {
  echo "== tier 4: caches"
  act "pnpm store prune ($(du -sh "$HOME/Library/pnpm/store" 2>/dev/null | cut -f1))" sh -c "cd '$REPO' && corepack pnpm store prune"
  command -v pip3 >/dev/null && act "pip cache purge ($(du -sh "$HOME/Library/Caches/pip" 2>/dev/null | cut -f1))" pip_purge
  [ -d "$HOME/Library/Caches/trivy" ] && rmpath "$HOME/Library/Caches/trivy"
}
if tier_due 4 "$T4"; then run_body tier4; fi
tier_done

# --- tier 5: finished but unmerged worktrees: drop node_modules and build output only ---
locked() { git -C "$REPO" worktree list --porcelain | grep -A4 -xF "worktree $1" | grep -q '^locked'; }
finished() {  # no commit/checkout in FIN minutes (file mtimes are ignored: the agent is done once it committed)
  local gd a; gd=$(git -C "$1" rev-parse --absolute-git-dir 2>/dev/null)
  [ -n "$gd" ] || return 1
  a=$(reflog_age_min "$gd"); [ -z "$a" ] || [ "$a" -ge "$FIN" ]
}
e2e_build_rm() {  # drop <gitdir>/tte-e2e-build (the per-worktree e2e bundle, see tools/ci/e2e-port.ts) of worktree $1
  local gd; gd=$(git -C "$1" rev-parse --absolute-git-dir 2>/dev/null)
  [ -n "$gd" ] && [ -d "$gd/tte-e2e-build" ] && rmpath "$gd/tte-e2e-build"
  return 0
}
tier5() {
  echo "== tier 5: finished unmerged worktrees (node_modules and build output only)"
  while read -r p b; do
    b=${b#refs/heads/}
    protected "$p" && continue
    case "$b" in DETACHED|chain*|*/chain*) continue;; esac
    merged "$b" && continue  # tier 1 owns merged worktrees
    locked "$p" && continue
    ! busy "$p" && clean "$p" && finished "$p" || continue
    for a in node_modules test-results playwright-report blob-report dist; do
      [ -e "$p/$a" ] && { [ "$a" != node_modules ] || [ ! -L "$p/$a" ]; } && rmpath "$p/$a"
    done
    e2e_build_rm "$p"
  done <<< "$WTL"
}
if tier_due 5 "$T5"; then run_body tier5; fi
tier_done

# --- tier 6: fetched e2e output of finished (merged) agent worktrees ---
tier6() {
  echo "== tier 6: e2e scratch of merged agent worktrees (remote-e2e, pc-shots, headless-shots, reports)"
  while read -r p b; do
    b=${b#refs/heads/}
    protected "$p" && continue
    case "${p##*/}" in agent-*) ;; *) continue;; esac
    case "$b" in DETACHED|main) continue;; esac
    git -C "$REPO" merge-base --is-ancestor "$b" main 2>/dev/null || continue
    case "$(lock_state "$(lock_reason "$p")")" in
      live) lock_recent "$p" && { echo "skip locked worktree (owner pid alive, changed in last ${LOCK_LIVE_MIN:-30} min): $p"; continue; };;
    esac  # a live coordinator pid on an idle, merged worktree says nothing: finished agents are reclaimable
    busy "$p" && continue
    for a in .scratch/remote-e2e .scratch/pc-shots .scratch/headless-shots playwright-report test-results; do
      [ -e "$p/$a" ] && rmpath "$p/$a"
    done
    e2e_build_rm "$p"
  done <<< "$WTL"
}
if tier_due 6 "$T6"; then run_body tier6; fi
tier_done
# --- tier 7: harder reclaim (owner 2026-11-30): still under T7_GB (default T1) after tiers 1-6. Everything here is regenerable:
# npm cache, Homebrew downloads, unused docker images and build cache, Trash, logs older than 7 days, editor caches.
# Never uv, ~/.cache/sct-local-ci, ~/claudetmp, ms-playwright or any worktree content (tiers 1-6 own those).
tier7() {
  echo "== tier 7: harder reclaim (npm, brew, docker, trash, old logs, editor caches)"
  REAL_HOME=$(eval echo "~$(id -un)")  # tests override HOME: never run the global tools (brew, docker) then
  [ "$HOME" = "$REAL_HOME" ] && {
  command -v npm >/dev/null && act "npm cache clean ($(du -sh "$HOME/.npm" 2>/dev/null | cut -f1))" npm cache clean --force
  command -v brew >/dev/null && act "brew cleanup" brew cleanup --prune=all -s
  command -v docker >/dev/null && docker info >/dev/null 2>&1 && { act "docker image prune" docker image prune -a -f; act "docker builder prune" docker builder prune -a -f; }
  }
  [ -d "$HOME/.Trash" ] && act "empty Trash ($(du -sh "$HOME/.Trash" 2>/dev/null | cut -f1))" sh -c "find '$HOME/.Trash' -mindepth 1 -maxdepth 1 -exec rm -rf {} +"
  [ -d "$HOME/Library/Logs" ] && act "old logs" find "$HOME/Library/Logs" -type f -mtime +7 ! -name 'dev.tte.*' -delete
  for d in "$HOME/Library/Application Support/Code/CachedData" "$HOME/Library/Application Support/Code/Cache" "$HOME/Library/Caches/pip" "$HOME/Library/Caches/Homebrew" "$HOME/Library/Caches/node-gyp" "$HOME/Library/Caches/typescript"; do
    [ -d "$d" ] && rmpath "$d"
  done
}
if tier_due 7 "$T7"; then run_body tier7; fi
tier_done
top_worktrees() {  # the five largest worktrees (du), so a human sees where the space is
  echo "five largest worktrees:"
  du -sk "$WT"/* 2>/dev/null | sort -rn | head -n 5 | awk '{printf "  %.1fG %s\n", $1/1048576, $2}'
}
top_worktrees
if [ "$MODE" = go ]; then
  fail_summary; free_end=$(free_gb); echo "free after: ${free_end}G (was ${avail}G)"
  # Honest exit status: a failed action, a stalled tier or free space still under the launch floor is exit 1 (go mode only).
  nfail=0; [ -f "$FAILN" ] && nfail=$(wc -c < "$FAILN" 2>/dev/null | tr -d ' '); nfail=${nfail:-0}
  if [ "$nfail" -gt 0 ]; then echo "disk-guard: ${nfail} failed action(s) or stalled tier(s)"; exit 1; fi
  # Tests stub free space (DISK_GUARD_FREE_SEQ) at low values on purpose: the floor check is off there unless DISK_GUARD_CHECK_FLOOR=1.
  if [ "$free_end" -lt "$FLOOR" ] && { [ -z "${DISK_GUARD_FREE_SEQ:-}" ] || [ -n "${DISK_GUARD_CHECK_FLOOR:-}" ]; }; then echo "disk-guard: ${free_end}G free is still under the floor (${FLOOR}G)"; exit 1; fi
fi
exit 0
