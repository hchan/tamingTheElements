#!/bin/sh
# usage: mq-drop.sh <branch>
# Removes every row (--fix rows too) for <branch> from the merge queue ($MQ_QUEUE_FILE, else $TTE_MQ_DIR/mq.queue, default dir ~/claudetmp),
# append-safe (rows queued meanwhile survive), logs "mq: drop <branch> (manual, N rows)" to mq-runner.log and prints "dropped N".
# Unknown flags or extra arguments exit 2 with a usage line. Implementation: tools/ci/mq-drop.ts.
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root" && exec corepack pnpm -s exec tsx tools/ci/mq-drop.ts "$@"
