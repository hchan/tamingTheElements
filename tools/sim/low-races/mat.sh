#!/bin/bash
# usage: mat.sh outfile [flags...]   (env NEW="a b" limits to pairs that include one of those heroes; default: full roster round-robin)
usage() { echo "usage: mat.sh <out> [flags...]   (env NEW=\"a b\" limits pairs)"; }
case "${1-}" in
  -h|--help) usage; exit 0 ;;
  ""|-*) usage >&2; exit 2 ;;
esac
case "$1" in /*) ;; *) set -- "$PWD/$1" "${@:2}" ;; esac
cd "$(dirname "$0")/../../.." || exit 1
out=$1; shift
R=(curomo cyclonius echo fiara ishimi lavax morblass pax rokcore sindarosa treenoc wispera kindrel nykra quarrak hyalia brazgor glimmaw durrok zephra ouroth abyssor vortigal umbrel)
tmp="$out.tmp.$$"
trap 'rm -f "$tmp"' EXIT
: > "$tmp" || exit 1
for i in "${!R[@]}"; do for j in "${!R[@]}"; do
  if [ "$i" -lt "$j" ]; then
    if [ -n "$NEW" ] && [[ " $NEW " != *" ${R[$i]} "* ]] && [[ " $NEW " != *" ${R[$j]} "* ]]; then continue; fi
    corepack pnpm exec tsx tools/sim/low-races/h.mts "${R[$i]}" "${R[$j]}" 12 "$@" >> "$tmp" || { echo "mat.sh: run ${R[$i]} vs ${R[$j]} failed" >&2; exit 1; }
  fi
done; done
mv "$tmp" "$out"
