#!/bin/sh
# trim-log.sh <dir> <file-name perl regex>
# launchd never rotates a job log: one over 20 MB is cut to its last 1 MB, starting on a whole line.
# The log is whatever is open as stdout, found by device and inode among the files of <dir> whose whole name matches, so no
# list of paths is kept here and no other file (nor a symlink's target) can be cut.
# It is shrunk in place, and only when stdout is O_APPEND (launchd's is): any other writer would keep its old offset and
# leave a run of NULs. Call it only when the caller's own children are not writing. Best effort: callers ignore the status.
# Callers: tte-run.sh (the wrapped launchd jobs) and mq-runner.ts (mq-runner.log, between merges).
[ $# -eq 2 ] || { echo "usage: trim-log.sh <dir> <name-regex>" >&2; exit 2; }
exec perl -e '
  use Fcntl qw(F_GETFL O_APPEND O_RDWR O_NOFOLLOW);
  my ($dir, $name, $max, $keep) = @ARGV;
  my @out = stat(STDOUT) or exit;
  exit unless -f _ && $out[7] > $max && (fcntl(STDOUT, F_GETFL, 0) & O_APPEND);
  my $mine = sub { @_ && -f _ && $_[0] == $out[0] && $_[1] == $out[1] };
  opendir(my $d, $dir) or exit;
  for my $path (map { "$dir/$_" } grep { /^(?:$name)\z/ } readdir $d) {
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
' "$1" "$2" 20971520 1048576
