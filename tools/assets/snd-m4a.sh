#!/bin/sh
# AAC (.m4a) twins of public/assets/{snd,audio}/*.ogg: Safari before 18.4 cannot play Ogg Vorbis. Run on macOS after a sound changes.
set -eu
assets="$(dirname "$0")/../../public/assets"
for ogg in "$assets"/snd/*.ogg "$assets"/audio/*.ogg; do
  afconvert -f m4af -d aac "$ogg" "${ogg%.ogg}.m4a"
done
