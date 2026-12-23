#!/bin/sh
# usage: mq-add.sh <branch> ["<subject>"]
#        mq-add.sh --fix <branch> ["<subject>"]      queues a third field "--fix": the runner runs `merge:queue --fix` (lands during the PC-gate freeze)
#        mq-add.sh --front [--fix] <branch> ["<subject>"]   inserts the row as row 2 (row 1 is in progress; an empty or one-row queue appends), via mq-queue-front.ts (atomic temp file + rename, line count must grow by exactly 1)
#        mq-add.sh --replace <branch> "<subject>"    rewrites the subject of the branch's queued row in place (keeps its position; refused when that row is being merged)
#        mq-add.sh --detach <branch> ["<subject>"]   runs the add as a background job writing $mqdir/mqadd-<branch>.log ("/" -> "_"); prints one line naming the log, exit 0
#        mq-add.sh --status <branch>              prints queued | rc=N | unknown (exit 0)
#        mq-add.sh --wait <branch> [--timeout SEC]   waits (wait-until.sh) for rc=N; exit 0 if rc=0, 1 if rc!=0, 124 on timeout
# A red row is dropped by the runner on its first failure (every rc except 6, 13, 17); mq-drop.sh <branch> removes a row by hand.
# Appends "<branch><TAB><subject>" to the merge queue ($MQ_QUEUE_FILE, else $TTE_MQ_DIR/mq.queue, default dir ~/claudetmp).
# Without a subject it uses "Merge <subject of the branch tip commit>".
# On success prints ONE line, "mq-add: queued <branch> (row L of D, oldest Xm, subject: <subject>)"; that line is the proof it queued.
# A failed append prints a message on stderr and exits 1.
# Refuses (exit 69, same as the mq-add.ts MQ_ADD_NO_COMMITS code) a branch with no commits ahead of main.
# Refuses (exit 74, unique to this check, tools/ci/mq-add-stale-base.ts) a branch whose base is more than MAX_FORK_BEHIND (merge-queue-pure.ts) first-parent
# commits behind main, naming the branch, the distance, the limit and the fix (git -C <worktree> merge main); no auto-merge.
# Refuses (exit 83, MQ_ADD_ROLLED_BACK_CARRY, tools/ci/mq-add-rolled-back-carry.ts) a branch whose diff carries file content of a merge the queue rolled back.
# Refuses (exit 82, MQ_ADD_ORPHAN_SPEC, tools/ci/mq-add-orphan-precheck.ts) a branch adding a tests/e2e spec that no touched-specs.json rule reaches (naming the spec and the file to edit).
# Refuses (exit 85, MQ_ADD_TOUCHED_GUARDS, tools/ci/mq-add-guards-precheck.ts) a branch whose touched tests/repo guards (plus four always-run ones) are red; 60 s cap; MQ_ADD_SKIP_GUARDS=1 skips.
# Refuses (exit 87, MQ_ADD_ALREADY_QUEUED, tools/ci/mq-add-guard.ts dup) a branch that already has a row: "mq-add: <branch> is already queued (row N, subject: ...)"; nothing is added.
# --status reads the queue file and the runner log (mq-runner.log in the same dir). A row stays queued until the
# runner finishes it (the runner drops the row after writing the result line), so there is no separate "running" state.
mqdir="${TTE_MQ_DIR:-$HOME/claudetmp}"
queue="${MQ_QUEUE_FILE:-$mqdir/mq.queue}"
runlog="$mqdir/mq-runner.log"

mq_status() {
  b="$1"
  if [ -f "$queue" ] && cut -f1 "$queue" | grep -qxF -- "$b"; then echo queued; return; fi
  if [ -f "$runlog" ]; then
    r=$(awk -v b="$b" '$1 == "mq:" && $2 == b && $3 ~ /^rc=[0-9]+$/ { last = $3 } $1 == "mq:" && $2 == "skip" && $3 == b { last = "rc=3" } END { if (last != "") print last }' "$runlog")
    if [ -n "$r" ]; then echo "$r"; return; fi
  fi
  echo unknown
}

case "$1" in
  --status)
    if [ -z "$2" ]; then echo "usage: mq-add.sh --status <branch>" >&2; exit 64; fi
    mq_status "$2"
    exit 0 ;;
  --wait)
    if [ -z "$2" ]; then echo "usage: mq-add.sh --wait <branch> [--timeout SEC]" >&2; exit 64; fi
    wb="$2"
    wt=900
    if [ "$3" = "--timeout" ]; then
      if [ -z "$4" ]; then echo "mq-add: --timeout needs SEC" >&2; exit 64; fi
      wt="$4"
    fi
    sh "$(dirname "$0")/wait-until.sh" --timeout "$wt" --interval 5 -- sh -c 'case "$(sh "$0" --status "$1")" in rc=*) exit 0 ;; *) exit 1 ;; esac' "$0" "$wb"
    rc=$?
    [ "$rc" = 0 ] || exit "$rc"
    res=$(mq_status "$wb")
    echo "mq: $wb $res"
    [ "$res" = rc=0 ] && exit 0
    exit 1 ;;
esac

fixfield=""
front=""
replace=""
detach=""
# --fix and --front are accepted in any position; any other flag or a third positional argument exits 2 (it used to be dropped silently).
branch=""
subject=""
npos=0
for a in "$@"; do
  case "$a" in
    --fix) fixfield="$(printf '	--fix')" ;;
    --front) front=1 ;;
    --replace) replace=1 ;;
    --detach) detach=1 ;;
    --*) echo "mq-add: unknown argument '$a' (only --fix, --front, --replace and --detach are accepted); nothing queued" >&2; exit 2 ;;
    *)
      npos=$((npos + 1))
      case "$npos" in
        1) branch="$a" ;;
        2) subject="$a" ;;
        *) echo "mq-add: unexpected extra argument '$a' (usage: mq-add.sh [--fix] [--front] <branch> [subject]); nothing queued" >&2; exit 2 ;;
      esac ;;
  esac
done
mq_cwd="$PWD"
if [ -z "$branch" ]; then echo "usage: mq-add.sh <branch> [subject]" >&2; exit 64; fi
# --detach: re-run this script without the flag as a background job; all output goes to $mqdir/mqadd-<branch>.log (a "/" becomes "_"), so the result is a grep
# for "queued|REFUSED|NOT queued|KILLED" in that log. Prints ONE line naming the log and returns at once (exit 0).
if [ -n "$detach" ]; then
  dlog="$mqdir/mqadd-$(printf '%s' "$branch" | tr '/' '_').log"
  mkdir -p "$mqdir" || exit 1
  : > "$dlog" || exit 1
  set -- ${fixfield:+--fix} ${front:+--front} ${replace:+--replace} "$branch" ${subject:+"$subject"}
  nohup sh "$0" "$@" > "$dlog" 2>&1 < /dev/null &
  echo "mq-add: detached $branch (log $dlog; grep -E 'queued|REFUSED|NOT queued' it)"
  exit 0
fi
# A caller's `timeout N` kills a slow run silently; say so (stderr and the runner log) until the row is written. Slow steps run through mq_bg
# (background + wait) because sh defers a trap while a foreground child runs.
echo "mq-add: start $branch" >&2
mq_child=""
mq_killed() {
  [ -n "$mq_child" ] && kill "$mq_child" 2>/dev/null
  m="mq-add: KILLED $branch before queueing (signal $1); NOT queued"
  echo "$m" >&2
  mkdir -p "$mqdir" 2>/dev/null && echo "$m" >> "$runlog" 2>/dev/null
  exit 143
}
trap 'mq_killed TERM' TERM
trap 'mq_killed INT' INT
trap 'mq_killed HUP' HUP
mq_bg() { "$@" & mq_child=$!; wait "$mq_child"; mq_r=$?; mq_child=""; return "$mq_r"; }
mq_root_tsx() { cd "$root" && corepack pnpm -s exec tsx "$@"; }
repo="$PWD"
root="$(cd "$(dirname "$0")/../.." && pwd)"
if [ ! -f "$root/tools/ci/mq-add-guard.ts" ]; then
  echo "mq-add: guard file $root/tools/ci/mq-add-guard.ts is missing; $branch is NOT queued" >&2
  exit 70
fi
if ! command -v corepack >/dev/null 2>&1; then
  echo "mq-add: corepack not found on PATH, cannot run the guard; $branch is NOT queued" >&2
  exit 70
fi
# Refuse a branch that already has a row in the queue (exit 4): guard "dup" mode, after the runner checks so a missing corepack still exits 70.
if [ -z "$replace" ]; then
  mq_bg mq_root_tsx tools/ci/mq-add-guard.ts dup "$branch" ${fixfield:+--fix "$subject"}
  drc=$?
  # 100 = the queued row was upgraded to --fix in place (guard dup --fix): done, nothing more to queue.
  [ "$drc" = 100 ] && exit 0
  [ "$drc" = 0 ] || exit "$drc"
fi
ahead=$(git rev-list --count "main..$branch" -- 2>/dev/null || echo 0)
if [ "$ahead" = 0 ]; then
  echo "mq-add: $branch is 0 commits ahead of main (or missing); commit first" >&2
  exit 69
fi
# Guard (tools/ci/mq-add-guard.ts): refuses stray base commits. Run via corepack pnpm exec tsx (bare tsx is not on PATH);
# it must NOT fail open: a missing runner, missing file or crash exits non-zero and nothing is queued.
# Merge main into a behind branch first (tools/ci/mq-add-merge-main.ts): a stale branch would fail the runner with rc=20.
# A conflict or a dirty worktree aborts and queues nothing (exit 4). Never touches the main checkout.
mq_bg mq_root_tsx tools/ci/mq-add-merge-main.ts "$branch" "$mq_cwd"
mrc=$?
[ "$mrc" = 0 ] || exit "$mrc"
mq_bg mq_root_tsx tools/ci/mq-add-guard.ts guard "$branch" "$repo"
grc=$?
if [ "$grc" != 0 ]; then
  echo "mq-add: guard failed (exit $grc) for $branch; it is NOT queued" >&2
  exit "$grc"
fi
# Stale-base check (after the guard so a missing runner still exits 70): rc 74 when the fork point is too far behind main.
mq_bg mq_root_tsx tools/ci/mq-add-stale-base.ts "$branch" "$repo"
src=$?
[ "$src" = 0 ] || exit "$src"
# Own checks (guard "checks"): multi-commit warning, files outside the brief, eslint and touched tests (exit 78 refuses).
mq_bg mq_root_tsx tools/ci/mq-add-guard.ts checks "$branch" "$repo" "$subject"
crc=$?
if [ "$crc" != 0 ]; then
  echo "mq-add: checks failed (exit $crc) for $branch; it is NOT queued" >&2
  exit "$crc"
fi
if [ -z "$subject" ]; then
  tip=$(git log -1 --format=%s "$branch" --) || exit 1
  subject="Merge $tip"
fi
# Queue-time idea checks (tools/ci/mq-add-queue-checks.ts): exit 19 when the subject's (slug) idea is still in ideas/brainstorm/ on the branch, exit 7 when an ideas/done file has status other than done.
# MQ_ADD_SKIP_CHECKS=1 skips it, like the guard checks above.
irc=0
[ "${MQ_ADD_SKIP_CHECKS:-}" = 1 ] || { mq_bg mq_root_tsx tools/ci/mq-add-queue-checks.ts ideas "$branch" "$repo" "$subject"; irc=$?; }
if [ "$irc" != 0 ]; then
  echo "mq-add: $branch is NOT queued (queue-time idea check, rc=$irc)" >&2
  exit "$irc"
fi
# --replace: rewrite the already-queued row's subject in place (same position), print old and new, queue nothing new.
if [ -n "$replace" ]; then
  mq_bg mq_root_tsx tools/ci/mq-add-queue-checks.ts replace "$branch" "$subject"
  exit $?
fi
# Refuse (exit 9, the runner's rc) when the branch deletes test files and the tip subject lacks split/delete/remove/drop/move: the runner would drop the row with rc=9.
tipsub=$(git log -1 --format=%s "$branch" --)
git diff --diff-filter=D --name-only "main...$branch" -- 2>/dev/null | grep '\.test\.ts$' | (cd "$(dirname "$0")/../.." && corepack pnpm -s exec tsx tools/ci/mq-add-test-delete-hint.ts "$branch" "$tipsub")
[ "$?" = 0 ] || exit 9
# Refuse a branch whose tests/repo test runs git init without the identity helper (rc=21 after merge otherwise).
if [ -f "$root/tools/ci/mq-add-identity-precheck.ts" ]; then (cd "$repo" && "$root/node_modules/.bin/tsx" "$root/tools/ci/mq-add-identity-precheck.ts" "$branch") || exit 3; fi
# Refuse (exit 82, MQ_ADD_ORPHAN_SPEC, tools/ci/mq-add-orphan-precheck.ts) a branch that adds an e2e spec no touched-specs.json rule reaches (rc=7 "has few orphans" otherwise).
if [ -f "$root/tools/ci/mq-add-orphan-precheck.ts" ]; then (cd "$repo" && "$root/node_modules/.bin/tsx" "$root/tools/ci/mq-add-orphan-precheck.ts" "$branch") || exit $?; fi
# Refuse (exit 83, MQ_ADD_ROLLED_BACK_CARRY, tools/ci/mq-add-rolled-back-carry.ts) a branch whose diff still holds file content from a merge the queue rolled back (MQ_ADD_ALLOW_ROLLED_BACK_CARRY=1 overrides).
if [ -f "$root/tools/ci/mq-add-rolled-back-carry.ts" ]; then (cd "$repo" && "$root/node_modules/.bin/tsx" "$root/tools/ci/mq-add-rolled-back-carry.ts" "$branch") || exit $?; fi
# Refuse (exit 85, MQ_ADD_TOUCHED_GUARDS, tools/ci/mq-add-guards-precheck.ts) when a tests/repo guard mapped to the changed files is red (rc=7 after hours in the queue otherwise).
if [ -f "$root/tools/ci/mq-add-guards-precheck.ts" ]; then (cd "$repo" && "$root/node_modules/.bin/tsx" "$root/tools/ci/mq-add-guards-precheck.ts" "$branch") || exit $?; fi
# Queue write below: clear the trap just before it, so a signal during the write cannot claim "NOT queued" for a row that may exist.
trap - TERM INT HUP
if [ -n "$front" ]; then
  before=$([ -f "$queue" ] && grep -c . "$queue" || echo 0)
  if ! (cd "$root" && corepack pnpm -s exec tsx tools/ci/mq-queue-front.ts "$queue" "$branch" "$subject$fixfield" >/dev/null); then
    echo "mq-add: FAILED to insert $branch at the front of $queue; the branch is NOT queued" >&2
    exit 1
  fi
  after=$(grep -c . "$queue")
  if [ "$after" != "$((before + 1))" ]; then
    echo "mq-add: line count went $before -> $after after --front for $branch (expected +1); check $queue" >&2
    exit 1
  fi
elif ! printf '%s\t%s%s\n' "$branch" "$subject" "$fixfield" >> "$queue"; then
  echo "mq-add: FAILED to append $branch to $queue; the branch is NOT queued" >&2
  exit 1
fi
rowinfo=$(cd "$root" && corepack pnpm -s exec tsx tools/ci/mq-add-guard.ts row "$branch" 2>/dev/null)
if [ -z "$rowinfo" ]; then
  pos=$(wc -l < "$queue" | tr -d ' ')
  rowinfo="row $pos of $pos, oldest ?m"
fi
echo "mq-add: queued $branch ($rowinfo, subject: $subject)"
# Latest recorded `e2e ran on:` line (tools/ci/mq-add-ran-on.ts); best effort, never fails the add.
(cd "$root" && corepack pnpm -s exec tsx tools/ci/mq-add-ran-on.ts "$mq_cwd" 2>/dev/null) || echo "mq-add: no ran-on line found"
# Freeze note (tools/ci/mq-freeze-note.ts): said at queue time under a PC gate freeze only (no clock window); best effort.
(cd "$root" && corepack pnpm -s exec tsx tools/ci/mq-freeze-note.ts 2>/dev/null)
# Result grep line and requeue warning (tools/ci/mq-add-report.ts); best effort, never fails the add.
head=$(git rev-parse "$branch" 2>/dev/null)
[ -n "$head" ] && (cd "$(dirname "$0")/../.." && corepack pnpm -s exec tsx tools/ci/mq-add-report.ts "$branch" "$head" --record 2>/dev/null | grep -v 'queue position')
exit 0
