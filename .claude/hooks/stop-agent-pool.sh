#!/usr/bin/env bash
# Stop hook: before the coordinator ends a turn, check that enough builder agents of THIS session are still running.
# Target = $TTE_POOL_TARGET, else the integer in <project>/.claude/agent-pool.target (gitignored, clamped to 20; $TTE_POOL_TARGET_FILE overrides the path), else poolTarget(TTE_CPU_SLOTS) from tools/ci/pool-queue-depth.ts (slots + 5, default 2 slots -> 7, max 20; owner 2026-12-01, builders beyond slot capacity only queue). "Running" = this session's builder agent-*.output files (<root>/<project>/<session_id>/tasks/) without an end_turn/SubagentStop line, written within the last 6 hours (quiet is fine);
# planners and reviewers (non-builder agentType in the sibling .meta.json) are skipped.
# Root: $TTE_AGENT_OUTPUT_ROOT, else the first of $TMPDIR/claude-<uid>, /private/tmp/claude-<uid>, /tmp/claude-<uid> that holds this session (override list: $TTE_AGENT_OUTPUT_ROOTS, colon-separated). Unknown root or session -> allow the stop.
# Never blocks when 1-min load >= 27 (one under the coordinator-loop cap of 28; $TTE_POOL_LOAD1, or the older $TTE_POOL_LOAD, overrides the reading) or battery < 10% off AC ($TTE_POOL_BATTERY overrides).
# A builder that finished its turn but still holds a pool:check claim (<lock root>/claims/*.json, under 6 h old) and has a live
# background job (<lock root>/bgjobs/*.json with the same "worktree" and a live "pid", e.g. a waiting e2e run or a running
# gate:fast/gate:commit, both registered by tools/ci/e2e-bgjob.ts) counts as running. A fresh claim on a .claude/worktrees/<slug> worktree also counts without a bgjob (its own whole-repo run is unregistered), unless a running output already names that worktree: when its branch is not merged into main, or a process of its own runs inside it (nothing committed yet; tools/ci/pool-live-builders.ts).
# A builder whose worktree still owns a live cpu-slot holder or waiter (its own background sim) also counts (tools/ci/pool-live.ts).
# Lock root: $TTE_LOCK_ROOT, else <git common dir>/tte-locks of the project dir.
# Under 10 GB free and falling (disk-guard trend log) it prints the GB and trend and does not block.
# Below EMERGENCY_FLOOR_GB (pool-disk.ts) free it prints 'disk emergency: free space first' and does not block.
# Exits 0 silently while the cpu-slot queue is at or over its cap (pool-queue-depth.ts --at-cap), or while launch pacing holds (pool-check.ts --pacing exits 19: a --claim would be refused, so the order cannot be obeyed).
# Every tsx call is time-bound (tl: alarm, shared 7 s deadline) so the hook finishes under its 10 s timeout.
# Blocks the stop once per turn (stop_hook_active honoured).
# At 0 builders it appends push-alarm.mjs's line (once per distinct state, hash in $root/tte-alarm-<session>) and counts idle turns in $root/tte-idle-<session>; 3 or more adds ESCALATE.
# Opt-in: does nothing unless TTE_AGENT_POOL=1 or the marker file .claude/agent-pool.on exists in the project dir.
in=$(cat)
# Every tsx call goes through tl: alarm of at most $TTE_POOL_HOOK_TL_S (default 5) s, cut so the whole hook ends by $TTE_POOL_HOOK_DEADLINE_S (default 7) s ($SECONDS), under the 10 s hook timeout in
# .claude/settings.json (a timeout lets the stop through and loses the pool-low order). Past the deadline a call is skipped (exit 124, no output).
tl() { r=$((${TTE_POOL_HOOK_DEADLINE_S:-7}-SECONDS)); tls="${TTE_POOL_HOOK_TL_S:-5}"; case "$tls" in ''|*[!0-9]*|0) tls=5;; esac; [ "$r" -gt "$tls" ] && r=$tls; [ "$r" -ge 1 ] || return 124; perl -e 'alarm shift; exec @ARGV' "$r" "$@"; }
if [ "${TTE_AGENT_POOL:-}" != 1 ] && [ ! -f "${CLAUDE_PROJECT_DIR:-$PWD}/.claude/agent-pool.on" ]; then exit 0; fi
# SLO gate (slo:check, tools/ci/slo-check.ts): an unacked breach/escalate finding in tte-gate/slo-status.json, or a status file older than
# 15 min while the pool is on, blocks the stop with exit 2, even at high load (owner decision). sed/grep only (10 s hook timeout).
# Status dir: $TTE_SLO_DIR, else <git common dir>/tte-gate of the project dir. A missing file is not a block (slo:check never ran here).
sdir="${TTE_SLO_DIR:-}"
if [ -z "$sdir" ]; then sgc=$(git -C "${CLAUDE_PROJECT_DIR:-$PWD}" rev-parse --path-format=absolute --git-common-dir 2>/dev/null); [ -n "$sgc" ] && sdir="$sgc/tte-gate"; fi
sf="$sdir/slo-status.json"
if [ -n "$sdir" ] && [ -f "$sf" ]; then
  sflat=$(tr -d '\n' < "$sf" 2>/dev/null | sed 's/  */ /g; s/}, */}\
/g')
  smsg=""; sesc=""
  while IFS= read -r sl; do
    [ -n "$sl" ] || continue
    case "$sl" in *'"acked": false'*|*'"acked":false'*) ;; *) continue;; esac
    slv=$(printf '%s' "$sl" | sed -n 's/.*"level" *: *"\([a-z]*\)".*/\1/p')
    case "$slv" in breach|escalate) ;; *) continue;; esac
    sst=$(printf '%s' "$sl" | sed -n 's/.*"stage" *: *"\([^"]*\)".*/\1/p')
    sms=$(printf '%s' "$sl" | sed -n 's/.*"missed" *: *\([0-9]*\).*/\1/p')
    sca=$(printf '%s' "$sl" | sed -n 's/.*"cause" *: *"\(.*\)", *"next".*/\1/p')
    snx=$(printf '%s' "$sl" | sed -n 's/.*"next" *: *"\(.*\)", *"acked".*/\1/p')
    smsg="$smsg
SLO $slv $sst (missed $sms): $sca. Next: $snx. Ack once handled: pnpm slo:check --ack $sst \"<what you did>\" (a higher missed count un-acks)."
    [ "$slv" = escalate ] && sesc="$sesc $sst:$sms"
  done <<EOF
$sflat
EOF
  if [ -n "$smsg" ]; then
    for e in $sesc; do
      shd="${TTE_HANDOFF_DIR:-$HOME/claudetmp/handoff}"
      shf=$(ls -t "$shd"/*.md 2>/dev/null | head -n 1)
      [ -n "$shf" ] || { shf="$HOME/claudetmp/coordinator-handoff.md"; mkdir -p "$(dirname "$shf")" 2>/dev/null; }
      grep -qF "SLO ESCALATE $e " "$shf" 2>/dev/null || printf '\n## SLO ESCALATE %s (%s)\nUnacked SLO escalation; Stop hook blocks until `pnpm slo:check --ack <stage> "<what you did>"`.\n' "$e" "$(date '+%Y-%m-%d %H:%M')" >> "$shf" 2>/dev/null
    done
    echo "SLO gate: unacked breach, ending the turn is blocked (applies at any load).$smsg" >&2
    exit 2
  fi
  if [ -n "$(find "$sf" -mmin +15 2>/dev/null)" ]; then
    echo "SLO gate: slo-status.json is older than 15 min while the pool is on. Run pnpm slo:check (fix whatever stops it from running) before ending the turn." >&2
    exit 2
  fi
fi
# Re-block while the pool is short, up to $TTE_POOL_MAX_BLOCKS (default 4) times per turn, so launching ONE builder
# does not satisfy the hook (owner, 2026-11-28: "you made this mistake MANY times"). The counter resets once the pool is full.
active=0
case "$in" in *'"stop_hook_active":true'*|*'"stop_hook_active": true'*) active=1;; esac
sid=$(printf '%s' "$in" | sed -n 's/.*"session_id" *: *"\([A-Za-z0-9_-]*\)".*/\1/p' | head -n 1)
[ -n "$sid" ] || exit 0
# On macOS $TMPDIR is /var/folders/..., but Claude Code writes task output under /private/tmp/claude-<uid>, so try each candidate
# and keep the first that holds this session's tasks dir (a missing $TMPDIR/claude-<uid> used to make the hook allow every stop).
root=""
if [ -n "${TTE_AGENT_OUTPUT_ROOT:-}" ]; then root="$TTE_AGENT_OUTPUT_ROOT"; else
  uid=$(id -u)
  for c in $(printf '%s' "${TTE_AGENT_OUTPUT_ROOTS:-${TMPDIR:-/tmp}/claude-$uid:/private/tmp/claude-$uid:/tmp/claude-$uid}" | tr ':' ' '); do
    for d in "$c"/*/"$sid"/tasks; do [ -d "$d" ] && { root="$c"; break 2; }; done
  done
fi
[ -n "$root" ] && [ -d "$root" ] || exit 0
target="${TTE_POOL_TARGET:-}"
if [ -z "$target" ] || [ "$target" != "${target#*[!0-9]}" ]; then
  target=7  # POOL_DEFAULT_TARGET (2 slots + 5); replaced by the helper below, which also reads .claude/agent-pool.target
  hr="$(cd "$(dirname "$0")/../.." 2>/dev/null && pwd)"
  if [ -n "$hr" ] && [ -x "$hr/node_modules/.bin/tsx" ]; then
    tt=$(cd "$hr" && tl node_modules/.bin/tsx tools/ci/pool-queue-depth.ts --target 2>/dev/null | head -n 1)
    case "$tt" in ''|*[!0-9]*) ;; *) target="$tt";; esac
  fi
fi
load="${TTE_POOL_LOAD1:-${TTE_POOL_LOAD:-$(uptime 2>/dev/null | sed -n 's/.*load averages*: *\([0-9.]*\).*/\1/p' | head -n 1)}}"
load="${load%%.*}"
case "$load" in ''|*[!0-9]*) load=0;; esac
[ "$load" -ge 27 ] && exit 0
batt="${TTE_POOL_BATTERY:-}"
if [ -z "$batt" ] && command -v pmset >/dev/null 2>&1; then # portable-ok: command -v guard
  b=$(pmset -g batt 2>/dev/null) # portable-ok: inside command -v guard
  case "$b" in *"AC Power"*) ;; *) batt=$(printf '%s' "$b" | sed -n 's/.* \([0-9]*\)%.*/\1/p' | head -n 1);; esac
fi
case "$batt" in ''|*[!0-9]*) ;; *) [ "$batt" -lt 10 ] && exit 0;; esac
# Battery floor (pool-battery.ts BATTERY_FLOOR_PCT, owner 2026-11-29): at or below 20% launches are off, even on AC; says so once per low spell.
bp="${TTE_POOL_BATTERY:-}"
if [ -z "$bp" ] && command -v pmset >/dev/null 2>&1; then bp=$(pmset -g batt 2>/dev/null | sed -n 's/.* \([0-9]*\)%.*/\1/p' | head -n 1); fi # portable-ok: command -v guard
case "$bp" in ''|*[!0-9]*) ;; *)
  if [ "$bp" -le 20 ]; then
    bf="$root/tte-battery-said-$sid"
    [ -f "$bf" ] || { echo "battery at ${bp}% (floor 20%): no new builders, not blocking the stop." >&2; : > "$bf" 2>/dev/null; }
    exit 0
  fi
  rm -f "$root/tte-battery-said-$sid" 2>/dev/null;;
esac
# A builder counts until its output shows end_turn/SubagentStop, however quiet it is (waiting in cpu-slot or wait-until, a long gate).
# Only a crashed agent (no completion line) ages out, after $TTE_POOL_STALE_MIN minutes (default 360). The 15-min stalled-agent report is separate.
stale="${TTE_POOL_STALE_MIN:-360}"; case "$stale" in ''|*[!0-9]*) stale=360;; esac
n=0; np=0; livef=""; agents=""
for d in "$root"/*/"$sid"/tasks; do
  [ -d "$d" ] || continue
  # Finished agents keep a fresh mtime for minutes: skip files whose last lines show end_turn or SubagentStop.
  for f in $(find -L "$d" -maxdepth 1 -type f -name 'a*.output' -mmin -"$stale" 2>/dev/null); do
    tail -n 3 "$f" 2>/dev/null | grep -q 'end_turn\|SubagentStop' && continue
    # Skip non-builders by agentType: the output file is a symlink (a relative target is resolved against the tasks dir) to <agent>.jsonl with a sibling
    # <agent>.meta.json. Only a known non-builder type is skipped; a missing link or meta, malformed meta, no agentType or an
    # unknown type (e.g. general-purpose, wp-implementer) counts as a builder.
    lt=$(readlink "$f" 2>/dev/null); case "$lt" in /*|"") ;; *) lt="$(dirname "$f")/$lt";; esac; mf="${lt%.jsonl}.meta.json"
    # One agent, one count (idea stop-hook-pool-count-matches-listagents): several output links to the same transcript are one agent.
    ak="${lt:-$f}"; case "$agents" in *"|$ak|"*) continue;; esac; agents="$agents|$ak|"
    if [ -n "$lt" ] && [ -f "$mf" ]; then
      t=$(sed -n 's/.*"agentType" *: *"\([^"]*\)".*/\1/p' "$mf" 2>/dev/null | head -n 1)
      case "$t" in small-planner|Plan|Explore|art-director|gameplay-balance-analyst|repo-score|parity-verifier|hero-artist|*-reviewer) np=$((np+1)); continue;; esac
      # A general-purpose agent is a builder only when it has its own worktree (read-only planners and scouts have none).
      # Hand-made worktrees (.claude/worktrees/<slug>, claudetmp/wt-*) set no meta flag: also accept a first prompt line (first .jsonl line) that names one.
      if [ "$t" = general-purpose ] && ! grep -q '"spawnedWithWorktree" *: *true\|"worktreePath"' "$mf" 2>/dev/null \
        && ! head -n 3 "$lt" 2>/dev/null | grep -qi '\.claude/worktrees/\|claudetmp/wt-\|existing worktree'; then np=$((np+1)); continue; fi
    fi
    n=$((n+1)); livef="$livef $f"
  done
done
# Waiting builders: distinct worktrees with a fresh claim and a live registered background job.
lroot="${TTE_LOCK_ROOT:-}"; seen=""
if [ -z "$lroot" ]; then gc=$(git -C "${CLAUDE_PROJECT_DIR:-$PWD}" rev-parse --path-format=absolute --git-common-dir 2>/dev/null); [ -n "$gc" ] && lroot="$gc/tte-locks"; fi
if [ -n "$lroot" ] && [ -d "$lroot/bgjobs" ] && [ -d "$lroot/claims" ]; then
  nowms=$(( $(date +%s) * 1000 ))
  for j in "$lroot"/bgjobs/*.json; do
    [ -f "$j" ] || continue
    jw=$(sed -n 's/.*"worktree" *: *"\([^"]*\)".*/\1/p' "$j" | head -n 1)
    jp=$(sed -n 's/.*"pid" *: *\([0-9][0-9]*\).*/\1/p' "$j" | head -n 1)
    [ -n "$jw" ] && [ -n "$jp" ] && kill -0 "$jp" 2>/dev/null || continue
    case " $seen " in *" $jw "*) continue;; esac
    for c in "$lroot"/claims/*.json; do
      [ -f "$c" ] || continue
      cw=$(sed -n 's/.*"worktree" *: *"\([^"]*\)".*/\1/p' "$c" | head -n 1)
      cs=$(sed -n 's/.*"since" *: *\([0-9][0-9]*\).*/\1/p' "$c" | head -n 1)
      [ "$cw" = "$jw" ] && [ -n "$cs" ] && [ $((nowms - cs)) -le 21600000 ] && { n=$((n+1)); seen="$seen $jw"; break; }
    done
  done
fi
# Sim builders (idea pool-count-sim-waiters-1223): a builder that ended its turn while its own background sim or gate still holds or waits for a cpu-slot
# (owner.json cwd under .claude/worktrees/<slug>, pid alive; tools/ci/pool-live.ts) counts, unless already counted or a running output names that worktree. Fail-open: any error adds nothing.
csr="${TTE_CPU_LOCK_ROOT:-}"
if [ -z "$csr" ]; then cgc=$(git -C "${CLAUDE_PROJECT_DIR:-$PWD}" rev-parse --path-format=absolute --git-common-dir 2>/dev/null); [ -n "$cgc" ] && csr="$cgc/tte-cpu-slots"; fi
lh="$(cd "$(dirname "$0")/../.." 2>/dev/null && pwd)"
if [ -n "$csr" ] && [ -d "$csr" ] && [ -n "$lh" ] && [ -x "$lh/node_modules/.bin/tsx" ]; then
  for lw in $(cd "$lh" && TTE_CPU_LOCK_ROOT="$csr" tl node_modules/.bin/tsx tools/ci/pool-live.ts 2>/dev/null); do
    case " $seen " in *" $lw "*) continue;; esac
    named=0
    for f in $livef; do tail -c 300000 "$f" 2>/dev/null | grep -qF "worktrees/${lw##*/}" && { named=1; break; }; done
    [ "$named" -eq 1 ] && continue
    n=$((n+1)); seen="$seen $lw"
  done
fi
# Interim builders: a fresh claim whose worktree is .claude/worktrees/<slug> (dir exists) and that no still-running output names counts even with no registered
# bgjob (its own whole-repo run is not registered, so the block above misses it) when its branch is not yet merged into main. A HEAD already in main is a
# finished builder or one that has not committed yet: those go together to tools/ci/pool-live-builders.ts (one lsof), which prints the ones with a live
# process inside. Fail-open: any error adds nothing.
if [ -n "$lroot" ] && [ -d "$lroot/claims" ]; then
  nowms=$(( $(date +%s) * 1000 ))
  set --
  for c in "$lroot"/claims/*.json; do
    [ -f "$c" ] || continue
    cw=$(sed -n 's/.*"worktree" *: *"\([^"]*\)".*/\1/p' "$c" | head -n 1)
    cs=$(sed -n 's/.*"since" *: *\([0-9][0-9]*\).*/\1/p' "$c" | head -n 1)
    case "$cw" in */.claude/worktrees/?*) ;; *) continue;; esac
    [ -d "$cw" ] && [ -n "$cs" ] && [ $((nowms - cs)) -le 21600000 ] || continue
    case " $seen " in *" $cw "*) continue;; esac
    named=0
    for f in $livef; do tail -c 300000 "$f" 2>/dev/null | grep -qF "worktrees/${cw##*/}" && { named=1; break; }; done
    [ "$named" -eq 1 ] && continue
    git -C "$cw" merge-base --is-ancestor HEAD main 2>/dev/null && { set -- "$@" "$cw"; continue; }
    n=$((n+1)); seen="$seen $cw"
  done
  if [ "$#" -gt 0 ] && [ -n "$lh" ] && [ -x "$lh/node_modules/.bin/tsx" ]; then
    for lw in $(cd "$lh" && tl node_modules/.bin/tsx tools/ci/pool-live-builders.ts "$@" 2>/dev/null); do
      case " $seen " in *" $lw "*) continue;; esac
      n=$((n+1)); seen="$seen $lw"
    done
  fi
fi
maxb="${TTE_POOL_MAX_BLOCKS:-4}"; case "$maxb" in ''|*[!0-9]*) maxb=4;; esac
blk="$root/tte-blocks-$sid"; bn=$(cat "$blk" 2>/dev/null); case "$bn" in ''|*[!0-9]*) bn=0;; esac
if [ "$n" -ge "$target" ]; then printf '0\n' > "$blk" 2>/dev/null; exit 0; fi
# cpu-slot queue at or over QUEUE_DEPTH_CAP (pool-queue-depth.ts --at-cap, exit 0): a launch only deepens the queue, so stay silent (token efficiency, owner 2026-12-01).
qh="$(cd "$(dirname "$0")/../.." 2>/dev/null && pwd)"
if [ -n "$qh" ] && [ -x "$qh/node_modules/.bin/tsx" ] && (cd "$qh" && tl node_modules/.bin/tsx tools/ci/pool-queue-depth.ts --at-cap >/dev/null 2>&1); then exit 0; fi
# Launch pacing holds (pool-check.ts --pacing exits 19, pacingVerdict): claims are refused for a few minutes, so an order to launch only costs tokens.
if [ -n "$qh" ] && [ -x "$qh/node_modules/.bin/tsx" ]; then
  (cd "$qh" && tl node_modules/.bin/tsx tools/ci/pool-check.ts --pacing >/dev/null 2>&1); [ $? -eq 19 ] && exit 0
fi
# Disk trend (idea stop-hook-disk-trend-1218bt): under $TTE_POOL_TREND_GB (default 10) GB free (df) AND falling (last two free=NG lines of the disk-guard trend log,
# $DISK_GUARD_LOG, default ~/Library/Logs/dev.tte.disk-guard.log) means launches only fill the disk: print the GB and trend, do not block. Any read error means no skip.
tgb="${TTE_POOL_TREND_GB:-10}"; case "$tgb" in ''|*[!0-9]*) tgb=10;; esac
dfree=$(df -Pk "${qh:-.}" 2>/dev/null | awk 'NR==2 {printf "%d", $4/1048576}')
case "$dfree" in ''|*[!0-9]*) ;; *)
  if [ "$dfree" -lt "$tgb" ]; then
    tlog="${DISK_GUARD_LOG:-$HOME/Library/Logs/dev.tte.disk-guard.log}"
    tpair=$(grep -o ' free=[0-9.]*G' "$tlog" 2>/dev/null | tail -n 2 | sed 's/ free=//; s/G//' | tr '\n' ' ')
    tprev=${tpair%% *}; tlast=${tpair#* }; tlast=${tlast%% *}
    if [ -n "$tprev" ] && [ -n "$tlast" ] && awk -v a="$tprev" -v b="$tlast" 'BEGIN{exit !(b+0 < a+0)}' 2>/dev/null; then
      echo "disk falling: ${dfree} GB free (under ${tgb} GB), trend ${tprev}G -> ${tlast}G in the disk-guard log; no launch order, not blocking the stop." >&2
      exit 0
    fi
  fi;;
esac
# Nothing launchable (idea stop-hook-none-quiet): pool:check --next (about 25 s, too slow for this hook) writes <lock root>/next-cache.json
# (tools/ci/pool-next-cache.ts). Fresh (under $TTE_POOL_NEXT_FRESH_MIN, default 20 min) with launchable 0: block once per distinct state
# (builder count + cache time), then stay silent until a new --next run or a builder change (was 43 identical blocks on 2026-12-16).
nc="$lroot/next-cache.json"
if [ -n "$lroot" ] && [ -f "$nc" ]; then
  nfm="${TTE_POOL_NEXT_FRESH_MIN:-20}"; case "$nfm" in ''|*[!0-9]*) nfm=20;; esac
  nl=$(sed -n 's/.*"launchable" *: *\([0-9][0-9]*\).*/\1/p' "$nc" | head -n 1)
  na=$(sed -n 's/.*"at" *: *\([0-9][0-9]*\).*/\1/p' "$nc" | head -n 1)
  if [ "$nl" = 0 ] && [ -n "$na" ] && [ -z "$(find "$nc" -mmin +"$nfm" 2>/dev/null)" ]; then
    nkey="$n:$na"; nsf="$root/tte-none-$sid"
    [ "$(cat "$nsf" 2>/dev/null)" = "$nkey" ] && exit 0
    printf '%s\n' "$nkey" > "$nsf" 2>/dev/null
    maxb=1
  fi
fi
if [ "$active" -eq 1 ] && [ "$bn" -ge "$maxb" ]; then exit 0; fi
if [ "$active" -eq 0 ]; then bn=0; fi
printf '%s\n' "$((bn+1))" > "$blk" 2>/dev/null
idle="$root/tte-idle-$sid"; s=$(cat "$idle" 2>/dev/null); case "$s" in ''|*[!0-9]*) s=0;; esac
if [ "$n" -eq 0 ]; then s=$((s+1)); else s=0; fi
printf '%s\n' "$s" > "$idle" 2>/dev/null
if [ "$n" -lt "$target" ]; then
  # Cap the order at pool:check --disk's maxLaunch (disk under the floor means at most 1) and name the measured GB.
  want=$((target-n)); dnote=""
  # Load-allowed launch count (coordinator-loop rule 3 and the back-off rule): load1 28+ none (the hook already exits above), 20-27 at most one, under 20 up to four.
  allowed=4; [ "$load" -ge 20 ] && allowed=1
  if [ "$want" -gt "$allowed" ]; then want=$allowed; dnote=" Load1 $load allows at most $allowed launch(es) now."; else dnote=" Load1 $load allows up to $allowed launches."; fi
  hroot="$(cd "$(dirname "$0")/../.." 2>/dev/null && pwd)"
  if [ -n "$hroot" ] && [ -x "$hroot/node_modules/.bin/tsx" ]; then
    dj=$(cd "$hroot" && tl node_modules/.bin/tsx tools/ci/pool-check.ts --disk --want "$want" 2>/dev/null | head -n 1)
    ml=$(printf '%s' "$dj" | sed -n 's/.*"maxLaunch" *: *\([0-9][0-9]*\).*/\1/p')
    gb=$(printf '%s' "$dj" | sed -n 's/.*"freeGb" *: *\([0-9.]*\).*/\1/p')
    case "$dj" in *'"emergency":true'*) echo "disk emergency: free space first (${gb} GB free, under the emergency floor); not blocking the stop." >&2; exit 0;; esac
    if [ -n "$ml" ] && [ "$ml" -lt "$want" ]; then want=$ml; dnote=" Disk low (${gb} GB free, floor 20 GB): launch at most $ml."; fi
    # cpu-slot queue depth (pool-queue-depth.ts): waiting gates are invisible to load1; the at-cap case already exited above.
    qj=$(cd "$hroot" && tl node_modules/.bin/tsx tools/ci/pool-queue-depth.ts --want "$want" 2>/dev/null | head -n 1)
    qd=$(printf '%s' "$qj" | sed -n 's/.*"depth" *: *\([0-9][0-9]*\).*/\1/p')
    [ -n "$qd" ] && dnote="$dnote cpu-slot queue depth $qd (load1 $load)."
  fi
  pnote=""; [ "$np" -gt 0 ] && pnote=" ($np planners excluded)"
  {
    echo "Agent pool low (~$n of $target of this session's builders still writing; planners do not count)$pnote. Launch $want builders in ONE message (parallel Agent calls; pool:check --claim each; it waits through exit-19 pacing by default, --no-wait opts out) before ending this turn; one launch is not enough.$dnote Start with pnpm pool:check --next (Sonnet builder, own worktree + E2E_PORT)."
    echo "Nothing launchable means generate work in THIS turn (coordinator-loop.md rule 8): diagnose a failed or NOT PUSHED night and start its fix; file follow-ups from finished builders' reports in one worktree commit; turn the night's Do next lines and unrecorded reds into S briefs; launch. 'Nothing changed', 'waiting' and 'ideas exhausted' do not end a turn."
    if [ "$n" -eq 0 ]; then
      # Print the NOT PUSHED note once per distinct state: hash the line with its hour counts blanked, remember it per session, repeat only when it changes.
      al=$(node "$(dirname "$0")/push-alarm.mjs" </dev/null 2>/dev/null)
      if [ -n "$al" ]; then
        ah=$(printf '%s' "$al" | sed 's/[0-9][0-9]* h/N h/g' | cksum | cut -d' ' -f1)
        if [ "$(cat "$root/tte-alarm-$sid" 2>/dev/null)" != "$ah" ]; then printf '%s\n' "$al"; printf '%s\n' "$ah" > "$root/tte-alarm-$sid" 2>/dev/null; fi
      fi
    fi
    if [ "$s" -ge 3 ] && [ "$np" -eq 0 ]; then # a running planner/scout is progress: no ESCALATE
      echo "ESCALATE: $s turns in a row at 0 builders. Start one read-only Opus planner now for 10 launchable S briefs (no sim files while NOT PUSHED, no claimed shared file) and launch builders from its list before this turn ends."
      # Record the stuck state in the newest handoff file so SessionStart prints it after a compaction or restart.
      hdir="${TTE_HANDOFF_DIR:-$HOME/claudetmp/handoff}"
      hf=$(ls -t "$hdir"/*.md 2>/dev/null | head -n 1)
      [ -n "$hf" ] && [ -f "$hf" ] && printf '\n## STUCK (ESCALATE, %s)\n%s turns in a row at 0 builders (session %s). Tried: pool-low message, rule 8 steps. Next: read-only Opus planner for 10 launchable S briefs, then launch builders; diagnose the night first (pnpm nightly:status).\n' "$(date '+%Y-%m-%d %H:%M')" "$s" "$sid" >> "$hf" 2>/dev/null
    fi
  } >&2
  exit 2
fi
exit 0
