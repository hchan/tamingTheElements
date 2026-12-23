#!/bin/sh
# usage: sh tools/ci/mq-runner-stop.sh
# Graceful stop of the serial merge runner: touches $TTE_MQ_DIR/mq-runner.stop (default ~/claudetmp). The runner sees it at the top of its
# next pass (never mid-merge), deletes it, logs "mq: runner stopped by stop file" and exits 0.
d="${TTE_MQ_DIR:-$HOME/claudetmp}"
mkdir -p "$d" && touch "$d/mq-runner.stop" || exit 1
echo "mq-runner-stop: requested; the runner exits after its current merge. Restart: nohup sh tools/ci/mq-runner.sh >> ~/claudetmp/mq-runner.log 2>&1 &"
