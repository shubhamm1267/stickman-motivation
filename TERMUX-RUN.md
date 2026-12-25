# Android / Termux

The ZIP includes your .env with API keys. Keep this private.
Full project source, a ready-built web UI, reference music, motions and usable cached assets are included. node_modules, Windows binaries, old exports, story history, uploaded originals and build caches are excluded. Cached models above the renderer's 22,000-vertex limit are omitted because the current renderer skips them anyway. Asset catalog entries remain available for future downloads.

## Start

Use Termux's private home directory, not /sdcard, for the extracted project and node_modules.

```bash
pkg update
pkg install nodejs-lts npm ffmpeg python unzip
termux-setup-storage
cd ~
unzip ~/storage/downloads/stickman-motivation-termux.zip
cd ~/stickman-motivation
bash install-termux-deps.sh
bash start-termux.sh
```

Open **http://127.0.0.1:3001** in Chrome on the same phone. Tap Generate video. Keep Chrome visible and the screen on while recording. Keep Termux running in the background. Videos are saved in the project's exports folder and can be downloaded from the UI. Ctrl+C stops the server.

`install-termux-deps.sh` is an optional small runtime-only install using four pure-JavaScript server dependencies. The original package.json and package-lock.json are preserved for full source development. You do not need Angular, Remotion CLI, Playwright, clang or a frontend rebuild just to run the included UI. Python/C++ sources remain available; the compiled particle data is already included. Building modified source requires the full development toolchain.

Your original .env is preserved. The start script overrides only the FFmpeg/FFprobe/Python executable paths for Termux, without changing your keys. Existing VoiceStudio/Linux paths are unused by this project's browser recording workflow.

Internet is required for Gemini, Freesound and newly requested assets. API access/quota still applies. MP4 targets 60 FPS; actual recording smoothness depends on the phone's GPU, thermal limits and browser. Android-device execution has not been tested here; desktop browser generation and the packaged file references have been checked.

Official Termux installation: https://github.com/termux/termux-app#installation
Official Node package: https://github.com/termux/termux-packages/tree/master/packages/nodejs-lts
