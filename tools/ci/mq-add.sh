#!/bin/sh
# usage: mq-add.sh <branch> ["<subject>"]
# Appends "<branch><TAB><subject>" to the merge queue ($MQ_QUEUE_FILE, default ~/claudetmp/mq.queue).
# Without a subject it uses "Merge <subject of the branch tip commit>".
branch="$1"
subject="$2"
if [ -z "$subject" ]; then
  tip=$(git log -1 --format=%s "$branch" --) || exit 1
  subject="Merge $tip"
fi
printf '%s\t%s\n' "$branch" "$subject" >> "${MQ_QUEUE_FILE:-$HOME/claudetmp/mq.queue}"
