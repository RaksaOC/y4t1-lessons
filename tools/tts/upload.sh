#!/usr/bin/env bash
# Step 3: copy the recordings into the MinIO bucket the site plays from (public read).
# Streams each voice's files over SSH into the MinIO container and mirrors them with its own `mc`
# (alias `local`), so no storage key is kept on this computer.
#   tools/tts/upload.sh                 # all voices
#   tools/tts/upload.sh af_heart        # some voices
set -euo pipefail
cd "$(dirname "$0")/../.."
HOST="${TTS_SSH:-raksa}"
CONTAINER="${TTS_MINIO_CONTAINER:-minio-zgab4gjw47tvkzvf07u4cs80}"
BUCKET="${TTS_BUCKET:-study-hub-tts}"
VOICES=("$@")
[ ${#VOICES[@]} -gt 0 ] || VOICES=(af_heart af_bella bf_emma bf_isabella am_michael am_fenrir bm_george bm_fable)
PAGES=$(python3 -c 'import json;print(" ".join(json.load(open(".tts-audio/units.json"))))')
export COPYFILE_DISABLE=1
for v in "${VOICES[@]}"; do
  d=".tts-audio/$v"
  [ -d "$d" ] || { echo "skip $v: not recorded"; continue; }
  n=$(ls "$d" | grep -c '^[0-9a-z]*\.mp3$' || true)
  echo "$v: $n files, $(du -sh "$d" | cut -f1)"
  ssh "$HOST" "docker exec $CONTAINER sh -c 'rm -rf /tmp/up && mkdir -p /tmp/up'"
  ( cd "$d" && { ls | grep '^[0-9a-z]*\.mp3$'; for p in $PAGES; do [ -f "$p.json" ] && echo "$p.json"; done; } | tar --no-xattrs --no-mac-metadata --no-acls -cf - -T - ) \
    | ssh "$HOST" "docker cp - $CONTAINER:/tmp/up"
  ssh "$HOST" "docker exec $CONTAINER sh -c '
    mc mirror --quiet --overwrite --exclude \"*.json\" --attr \"Cache-Control=public, max-age=31536000, immutable\" /tmp/up local/$BUCKET/$v &&
    mc mirror --quiet --overwrite --exclude \"*.mp3\" --attr \"Cache-Control=no-cache\" /tmp/up local/$BUCKET/$v;
    s=\$?; rm -rf /tmp/up; exit \$s'"
done
ssh "$HOST" "docker exec $CONTAINER mc du local/$BUCKET"
