#!/usr/bin/env bash
# Start the game locally and open it. Usage: tools/dev/play-local.sh [dev|preview] [port] [query]
# Headless by default (owner 2026-12-17): never opens a browser. OPEN_BROWSER=1 opens a tab (owner use only; agents never set it).
# Prints one line: URL and PID. Stop with: kill <pid>. Never uses reserved e2e ports.
set -u
usage="Usage: tools/dev/play-local.sh [dev|preview] [port] [query]"
case "${1:-}" in -h|--help) echo "$usage"; exit 0;; esac
mode="${1:-dev}"; port="${2:-5173}"; query="${3:-}"
case "$mode" in dev|preview) ;; *) echo "$usage" >&2; exit 2;; esac
case "$port" in ''|*[!0-9]*) echo "port must be numeric" >&2; echo "$usage" >&2; exit 2;; esac
cd "$(dirname "$0")/../.." || exit 1
case "$port" in 4173|4373|4473|4573|4673|4773) echo "reserved port $port" >&2; exit 2;; esac
if pid=$(lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null | head -1) && [ -n "$pid" ]; then
  echo "already running: http://localhost:$port/$query (pid $pid)"; [ -n "${OPEN_BROWSER:-}" ] && open "http://localhost:$port/$query"; exit 0
fi
mkdir -p ~/claudetmp; log="${PLAY_LOCAL_LOG:-$HOME/claudetmp/play-local.log}"
if [ "$mode" = preview ]; then
  corepack pnpm build >"$log" 2>&1 || { tail -20 "$log"; exit 1; }
  nohup corepack pnpm preview --port "$port" --strictPort >>"$log" 2>&1 &
else
  nohup corepack pnpm dev --port "$port" --strictPort >"$log" 2>&1 &
fi
answered=
for _ in $(seq 1 "${PLAY_LOCAL_POLLS:-60}"); do
  curl -fs --max-time 2 "http://localhost:$port/" >/dev/null 2>&1 && { answered=1; break; }; sleep 0.5
done
[ -n "$answered" ] || { echo "server on port $port never answered HTTP; log tail:" >&2; tail -20 "$log" >&2; exit 1; }
pid=$(lsof -ti tcp:"$port" -sTCP:LISTEN | head -1)
[ -n "$pid" ] || { tail -20 "$log" >&2; exit 1; }
[ -n "${OPEN_BROWSER:-}" ] && open "http://localhost:$port/$query"
echo "up: http://localhost:$port/$query (pid $pid, log $log)"
