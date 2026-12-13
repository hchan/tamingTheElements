#!/bin/sh
# Recreate the ~/claudetmp art venvs the tools/assets scripts and
# .claude/rules/art-efficiency.md expect. Usage:
#   sh tools/assets/setup-venvs.sh [--dry-run] [name ...]
# Names: venv venv-rig v (base.txt), venv-cut venv-rembg (cut.txt),
# sd/.venv venvs/hero-sd (sd.txt). Default: venv venv-rig venv-cut v venv-rembg.
# Existing venvs are left alone. numpy and Pillow pins are measured from
# venvs/hero-sd (Python 3.14.7); the other pins are the latest releases on
# 2026-11-30, install-tested on Python 3.14.7 (cut.txt and sd.txt import and
# freeze to exactly these versions). Heavy sd venvs are opt-in.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root="${CLAUDETMP:-$HOME/claudetmp}"
py="${PYTHON:-python3}"
dry=0
names=""
for a in "$@"; do
  if [ "$a" = "--dry-run" ]; then dry=1; else names="$names $a"; fi
done
[ -n "$names" ] || names="venv venv-rig venv-cut v venv-rembg"
for n in $names; do
  case "$n" in
    venv|venv-rig|v) req=base.txt ;;
    venv-cut|venv-rembg) req=cut.txt ;;
    sd/.venv|venvs/hero-sd) req=sd.txt ;;
    *) echo "unknown venv: $n" >&2; exit 2 ;;
  esac
  dir="$root/$n"
  if [ -x "$dir/bin/python" ]; then echo "keep $dir"; continue; fi
  echo "create $dir from $req"
  [ "$dry" = 1 ] && continue
  mkdir -p "$(dirname "$dir")"
  # Build in "$dir.tmp" and move into place only on success, so a failed pip
  # never leaves a half-built venv that the next run would "keep".
  tmp="$dir.tmp"
  rm -rf "$tmp"
  if "$py" -m venv "$tmp" && "$tmp/bin/python" -m pip install --quiet -r "$here/venvs/$req"; then
    rm -rf "$dir"
    mv "$tmp" "$dir"
  else
    rm -rf "$tmp"
    echo "failed to build $dir" >&2
    exit 1
  fi
done
