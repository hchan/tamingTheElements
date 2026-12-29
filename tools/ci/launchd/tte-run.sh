#!/bin/sh
# tte-run.sh --label L --timeout SEC -- cmd args...
# Start beat, own process group, external timeout (TERM, then KILL after 10 s, exit 124), end beat.
# Beats: <git common dir>/tte-gate/beats/<label>.json. The command's exit code passes through unchanged.
# First, a job log over 20 MB is cut to its last 1 MB (see trim_log below).
label=""; timeout=""
usage() { echo "usage: tte-run.sh --label L --timeout SEC -- cmd args..." >&2; exit 2; }
while [ $# -gt 0 ]; do
  case "$1" in
    --label|--timeout)
      if [ $# -lt 2 ]; then echo "tte-run.sh: $1 needs a value" >&2; usage; fi
      if [ "$1" = "--label" ]; then label="$2"; else timeout="$2"; fi
      shift 2 ;;
    --) shift; break ;;
    *) echo "tte-run.sh: unknown argument $1" >&2; exit 2 ;;
  esac
done
if [ -z "$label" ] || [ -z "$timeout" ] || [ $# -eq 0 ]; then
  usage
fi
case "$timeout" in *[!0-9]*) echo "tte-run.sh: --timeout must be a positive integer" >&2; usage ;; esac
if [ "$timeout" -le 0 ]; then echo "tte-run.sh: --timeout must be a positive integer" >&2; usage; fi
case "$label" in *[!A-Za-z0-9._-]*) echo "tte-run.sh: bad label" >&2; exit 2 ;; esac

# launchd never rotates a job log. The log is whatever is open as stdout, found by device and inode among
# ~/Library/Logs/dev.tte.*.log, so no list of paths is kept here and no other file (nor a symlink's target) can be cut.
# It is shrunk in place, and only when stdout is O_APPEND (launchd's is): any other writer would keep its old offset
# and leave a run of NULs. Best effort: its exit status is ignored.
trim_log='
  use Fcntl qw(F_GETFL O_APPEND O_RDWR O_NOFOLLOW);
  my ($dir, $max, $keep) = @ARGV;
  my @out = stat(STDOUT) or exit;
  exit unless -f _ && $out[7] > $max && (fcntl(STDOUT, F_GETFL, 0) & O_APPEND);
  my $mine = sub { @_ && -f _ && $_[0] == $out[0] && $_[1] == $out[1] };
  opendir(my $d, $dir) or exit;
  for my $path (map { "$dir/$_" } grep { /^dev\.tte\..*\.log\z/ } readdir $d) {
    next unless $mine->(lstat $path);
    sysopen(my $log, $path, O_RDWR | O_NOFOLLOW) or exit;
    exit unless $mine->(stat $log);
    sysseek($log, -$keep, 2) or exit;
    (sysread($log, my $tail, $keep) // -1) == $keep or exit;
    my $nl = index($tail, "\n");
    substr($tail, 0, $nl + 1) = "" if $nl >= 0 && $nl < $keep - 1; # start on a whole line
    sysseek($log, 0, 0) or exit;
    (syswrite($log, $tail) // -1) == length($tail) or exit;
    truncate($log, length($tail));
    exit;
  }
'
[ -n "${HOME:-}" ] && perl -e "$trim_log" "$HOME/Library/Logs" 20971520 1048576

if [ -n "${TTE_BEATS_DIR:-}" ]; then
  dir="$TTE_BEATS_DIR"
else
  common=$(git rev-parse --path-format=absolute --git-common-dir) || exit 2
  dir="$common/tte-gate/beats"
fi
mkdir -p "$dir" || exit 2
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }
started=$(now)
beat() { printf '%s\n' "$1" > "$dir/$label.json.tmp.$$" && mv "$dir/$label.json.tmp.$$" "$dir/$label.json"; }

marker="$dir/$label.timeout.$$"
rm -f "$marker"
# Own session and process group (pgid = pid) without `set -m`: dash (Linux sh) refuses job control without a tty.
perl -e 'use POSIX (); POSIX::setsid(); exec @ARGV or exit 127' "$@" &
pid=$!
beat "{\"label\":\"$label\",\"startedAt\":\"$started\",\"pid\":$pid}"
perl -e 'use POSIX (); POSIX::setsid(); exec @ARGV or exit 127' \
  sh -c 'sleep "$1"; : > "$2"; kill -TERM "-$3" 2>/dev/null' sh "$timeout" "$marker" "$pid" &
wd=$!

wait "$pid"; code=$?
kill -TERM "-$wd" 2>/dev/null; kill -TERM "$wd" 2>/dev/null
wait "$wd" 2>/dev/null
if [ -e "$marker" ]; then
  rm -f "$marker"
  i=0
  while [ $i -lt 10 ] && kill -0 "-$pid" 2>/dev/null; do sleep 1; i=$((i + 1)); done
  kill -KILL "-$pid" 2>/dev/null
  code=124
fi
beat "{\"label\":\"$label\",\"startedAt\":\"$started\",\"endedAt\":\"$(now)\",\"exit\":$code}"
exit "$code"
