/**
 * Wait lines of the generated job.sh (pc-wait-line-names-real-holder-1229): name what really blocks a queued job. The
 * `<lock>.holder` files are never removed, so a name counts only while the lock is held and that job has not reported done
 * (tools/dev/remote-run.sh takes full.lock without writing one). Needs $BASE.
 */
export const WAIT_SH = `tte_owner() {
  local id
  if flock -n "$1" true 2>/dev/null; then echo "nobody (lock just freed)"; return; fi
  id=$(cat "$1.holder" 2>/dev/null)
  if [ -z "$id" ] || grep -qs '"state":"done"' "$BASE/jobs/$id/status.json"; then echo "an unnamed holder"; else echo "$id"; fi
}
tte_blocked() { # LOAD MAX_LOAD MEM_KB MIN_KB REASON
  if [ "$1" -gt "$2" ]; then echo "waiting: load $1 > $2"
  elif [ "$3" -lt "$4" ]; then echo "waiting: MemAvailable $3 kB < $4 kB"
  elif [ "$5" = "full lane held" ]; then echo "queued behind $(tte_owner "$BASE/locks/full.lock") (full lane held)"
  else echo "waiting: $5"; fi
}`;

/** The concurrent unit loop's line; needs VIEW_SH and $LOCK = slot a's lock. $1 = why slot b refused, $2 = fresh gate-pending marker or empty. */
export const WAIT_UNIT_SH = `tte_wait_unit() {
  local a
  if [ "$1" = "full lane held" ]; then echo "queued behind $(tte_owner "$BASE/locks/full.lock") (full lane held)"
  elif ! flock -n "$LOCK" true 2>/dev/null; then echo "queued behind $(tte_owner "$LOCK") (slot b: $1)"
  elif [ -n "$2" ]; then echo "waiting: unit lane reserved for the gate job (slot b: $1)"
  else a=$(tte_try unit-a); echo "waiting: slot a: $a (slot b: $1)"; fi
}`;
