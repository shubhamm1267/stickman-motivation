#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export FFMPEG_PATH=ffmpeg FFPROBE_PATH=ffprobe PYTHON=python
command -v node >/dev/null || { echo "Install Node.js in Termux first."; exit 1; }
command -v ffmpeg >/dev/null || { echo "Run: pkg install ffmpeg"; exit 1; }
if command -v termux-wake-lock >/dev/null; then termux-wake-lock || true; fi
trap 'if command -v termux-wake-unlock >/dev/null; then termux-wake-unlock || true; fi' EXIT
printf '\nOpen Chrome on this phone: http://127.0.0.1:3001\nKeep Chrome visible during recording. Ctrl+C stops the server.\n\n'
node server/index.mjs
