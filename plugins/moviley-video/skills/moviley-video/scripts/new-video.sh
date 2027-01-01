#!/usr/bin/env bash
# bash new-video.sh <newsletter|data> <target-folder>   -> a ready project: index.html, storyboard.json, assets/
set -euo pipefail
T="${1:?newsletter or data}"; D="${2:?target folder}"; H="$(cd "$(dirname "$0")/.." && pwd)"
[ -d "$H/templates/$T" ] || { echo "unknown template: $T" >&2; exit 1; }
[ -e "$D" ] && { echo "already exists: $D" >&2; exit 1; }
mkdir -p "$D"; cp "$H/templates/$T/"* "$D/"; cp -r "$H/assets" "$D/assets"
bash "$H/scripts/get-music.sh" "$D/assets" || echo "NO MUSIC: the download failed. See Music in references/editing.md" >&2
echo "$D"
