#!/bin/sh
# usage: mq-add.sh <branch> ["<subject>"]
# Appends "<branch><TAB><subject>" to the merge queue ($MQ_QUEUE_FILE, else $TTE_MQ_DIR/mq.queue, default dir ~/claudetmp).
# Without a subject it uses "Merge <subject of the branch tip commit>".
# Refuses (exit 69, same as the mq-add.ts MQ_ADD_NO_COMMITS code) a branch with no commits ahead of main.
branch="$1"
subject="$2"
if [ -z "$branch" ]; then echo "usage: mq-add.sh <branch> [subject]" >&2; exit 64; fi
ahead=$(git rev-list --count "main..$branch" -- 2>/dev/null || echo 0)
if [ "$ahead" = 0 ]; then
  echo "mq-add: $branch is 0 commits ahead of main (or missing); commit first" >&2
  exit 69
fi
if [ -z "$subject" ]; then
  tip=$(git log -1 --format=%s "$branch" --) || exit 1
  subject="Merge $tip"
fi
printf '%s\t%s\n' "$branch" "$subject" >> "${MQ_QUEUE_FILE:-${TTE_MQ_DIR:-$HOME/claudetmp}/mq.queue}"
