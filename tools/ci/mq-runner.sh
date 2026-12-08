#!/bin/sh
# usage: nohup sh tools/ci/mq-runner.sh   (from any directory)
# Launcher for the single serial merge runner (tools/ci/mq-runner.ts). It runs from the repo root found from this
# file's own path, so it works from the main checkout. The queue and log live in $TTE_MQ_DIR (default ~/claudetmp).
root=$(cd "$(dirname "$0")/../.." && pwd) || exit 1
cd "$root" || exit 1
mkdir -p "${TTE_MQ_DIR:-$HOME/claudetmp}"
exec corepack pnpm exec tsx tools/ci/mq-runner.ts "${TTE_MQ_DIR:-$HOME/claudetmp}/mq.queue"
