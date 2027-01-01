#!/usr/bin/env bash
# Downloads the approved track from Mixkit and cuts it to the two templates. Runs by itself from new-video.sh.
# bash get-music.sh <assets-folder> [local.mp3]
set -euo pipefail
D="${1:?assets folder}"; T="${2:-}"; TMP=""
if [ -z "$T" ]; then TMP="$(mktemp -d)"; T="$TMP/track.mp3"; curl -fsSL --max-time 60 -A "Mozilla/5.0" https://assets.mixkit.co/music/33/33.mp3 -o "$T"; fi
ffmpeg -y -v error -ss 2.593 -t 22 -i "$T" -af "volume=-4dB,afade=t=in:d=0.15,afade=t=out:st=20.6:d=1.4" -c:a aac -b:a 192k "$D/music-22s.m4a"
ffmpeg -y -v error -ss 0.193 -t 29 -i "$T" -af "volume=-4dB,afade=t=in:d=0.15,afade=t=out:st=27.4:d=1.6" -c:a aac -b:a 192k "$D/music-29s.m4a"
[ -n "$TMP" ] && rm -rf "$TMP"; echo "music ready"
