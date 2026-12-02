#!/usr/bin/env bash
# Pipeline complet, 100 % local et gratuit.
#   build.sh <dossier_projet> <dossier_build> [--preview "t1,t2,..."]
# Le dossier projet contient story.json + scenes.js.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PROJECT="$(cd "$1" && pwd)"; BUILD="$2"; shift 2
VOICES="${VOICES:-$BUILD/../voices}"
mkdir -p "$BUILD" "$VOICES"

# 1. Outils (une seule fois)
python3 -c "import piper" 2>/dev/null || pip install -q piper-tts
VOICE=$(python3 -c "import json;print(json.load(open('$PROJECT/story.json'))['voice'])")
if [ ! -f "$VOICES/$VOICE.onnx" ]; then
  LANG_DIR=$(echo "$VOICE" | cut -d_ -f1); LOC=$(echo "$VOICE" | cut -d- -f1); NAME=$(echo "$VOICE" | cut -d- -f2); Q=$(echo "$VOICE" | cut -d- -f3)
  for ext in onnx onnx.json; do
    curl -sfL -o "$VOICES/$VOICE.$ext" "https://huggingface.co/rhasspy/piper-voices/resolve/main/$LANG_DIR/$LOC/$NAME/$Q/$VOICE.$ext"
  done
fi

# 2. Voix + minutage, 3. musique, 4. images ou vidéo
python3 "$HERE/tts.py" "$PROJECT/story.json" "$BUILD" "$VOICES"
[ -f "$BUILD/music.wav" ] && [ "$BUILD/music.wav" -nt "$BUILD/timeline.json" ] || python3 "$HERE/music.py" "$BUILD/timeline.json" "$BUILD/music.wav"
node "$HERE/render.mjs" "$PROJECT" "$BUILD" "$@"
