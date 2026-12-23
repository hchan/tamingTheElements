#!/bin/sh
# usage: nohup sh tools/ci/mq-runner.sh   (from any directory; also run by the LaunchAgent dev.tte.mq-runner)
# Launcher for the single serial merge runner (tools/ci/mq-runner.ts). It runs from the repo root found from this
# file's own path, so it works from the main checkout. The queue and log live in $TTE_MQ_DIR (default ~/claudetmp).
# Single instance: a mkdir lock ($TTE_MQ_DIR/mq-runner.lock, holder pid inside) makes a second copy exit 75 at once;
# a lock whose pid is dead is stale and is taken over. The exec keeps this pid, so the lock stays valid for the runner.
# TTE_MQ_RUNNER_CMD replaces the runner command (test seam).
root=$(cd "$(dirname "$0")/../.." && pwd) || exit 1
cd "$root" || exit 1
dir="${TTE_MQ_DIR:-$HOME/claudetmp}"
mkdir -p "$dir"
lock="$dir/mq-runner.lock"
n=0
until mkdir "$lock" 2>/dev/null; do
  holder=$(cat "$lock/pid" 2>/dev/null)
  if [ -n "$holder" ] && kill -0 "$holder" 2>/dev/null; then
    echo "mq-runner: another runner is already running (pid $holder, lock $lock); exiting" >&2
    exit 75
  fi
  n=$((n + 1))
  if [ "$n" -gt 5 ]; then echo "mq-runner: cannot take lock $lock" >&2; exit 75; fi
  rm -rf "$lock"
done
echo $$ > "$lock/pid"
if [ -n "${TTE_MQ_RUNNER_CMD:-}" ]; then exec $TTE_MQ_RUNNER_CMD; fi
exec corepack pnpm exec tsx tools/ci/mq-runner.ts "$dir/mq.queue"
