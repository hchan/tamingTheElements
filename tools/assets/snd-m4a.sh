#!/bin/sh
# AAC (.m4a) twins of public/assets/snd/*.ogg: Safari before 18.4 cannot play Ogg Vorbis. Run on macOS after a sound changes.
set -eu
dir="$(dirname "$0")/../../public/assets/snd"
for ogg in "$dir"/*.ogg; do
  afconvert -f m4af -d aac "$ogg" "${ogg%.ogg}.m4a"
done
