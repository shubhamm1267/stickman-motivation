#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ -e node_modules || -L node_modules ]]; then
  echo "node_modules already exists; leaving your dependencies unchanged."
  exit 0
fi
# Prebuilt Angular/Three.js UI is included; no native desktop tools are needed to run it.
npm install --prefix "$PWD/.termux-runtime" --omit=dev --ignore-scripts --no-audit --no-fund dotenv@16.6.1 express@5.3.0 multer@2.5.0 zod@4.6.7
ln -s .termux-runtime/node_modules node_modules
printf '\nDependencies ready. Run: bash start-termux.sh\n'
