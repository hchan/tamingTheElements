#!/bin/zsh
# Night run for the hero art pilot: block-in, 24 SDXL candidates per hero, contact sheets. Heavy: only 23:00-07:00 on AC power.
#   tools/assets/hero-sd/run-night.sh [hero ...]        (default: brazgor zephra; FORCE_WINDOW=1 skips the clock/AC guard)
# Logs to ~/claudetmp/progress/hero-sd.log. Resumable: existing candidates are skipped.
set -u
cd "$(dirname "$0")/../../.." || exit 1
SD=$HOME/claudetmp/sd/.venv/bin/python
RIG=$HOME/claudetmp/venv-rig/bin/python
HEROES=("$@"); [ ${#HEROES[@]} -eq 0 ] && HEROES=(brazgor zephra)
H=$(date +%H)
if [ "${FORCE_WINDOW:-0}" != 1 ]; then
  if [ "$H" -lt 23 ] && [ "$H" -ge 7 ]; then echo "outside the 23:00-07:00 window (hour $H); set FORCE_WINDOW=1 to override"; exit 2; fi
  pmset -g batt | grep -q "AC Power" || { echo "not on AC power"; exit 3; }
fi
for h in "${HEROES[@]}"; do
  $RIG -I tools/assets/hero-sd/blockin.py "$h" || exit 1
  $SD -I tools/assets/hero-sd/paint.py candidates "$h" || exit 1
done
echo "night run finished; look at imgWorkArea/hero-sd/<hero>/cand/contact.png"
