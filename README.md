# After Hours — One-click Stickman Video Studio

The UI has one **Generate video** button and an optional **2 examples in one video** checkbox. The default is one continuous physical example for the full film; checking the box requests exactly two. Click it: Gemini creates a fresh storyboard, the app builds the animated scene, selects the reference music and matching CC0 sound, records in real time, and finishes an MP4. No prompt, editor or manual recording steps are required.

The [Director integration](DIRECTOR-INTEGRATION.md) adds expressive characters, keyed camera travel, 36 narrative structures and an on-demand CC0 effects catalog to [dynamic missions](DYNAMIC-MISSIONS.md).

See [continuous startup and example selection](STARTUP-AND-EXAMPLES.md) for the shared audio/video clock, hidden preparation and one/two-example validation.

## Open the project

Double-click **`start-studio.cmd`**, then open **http://127.0.0.1:3001** in Chrome or Edge.

Dependencies, Poly Haven assets, reference soundtracks and the C++ particle bank are already installed in this checkout. To rebuild:

```powershell
npm install
npm run assets
node scripts/import-reference-audio.mjs
npm run build
npm start
```

Development: `npm run dev`, then http://127.0.0.1:4200. The start script puts temporary files on the project drive. Production uses one small Node process; Angular development mode uses more memory.

## Automatic workflow

1. Select a new action world, avoiding the four most recently used: mining, pull-ups, sprint, river crossing, lava stepping stones, dunes, climbing, rope bridge, cargo-cart repair, shaping a boulder, or parcel delivery.
2. Ask the configured Gemini model for an original 32-second narrative. Validate the storyboard, captions, lane behavior and beat times. Compare narrative fingerprints with saved history; reject exact repeats.
3. Build Three.js figures, tools and scenery with a new visual seed; load Poly Haven textures and studio environment lighting.
4. Select original reference audio: the mining reference for mining/running, the pull-up reference for exercise. Fetch a matching CC0 Freesound impact when available; use a procedural impact if Freesound fails. Mix extra impacts quietly over the reference soundtrack.
5. Record the live scene and mixed sound at a **60 FPS target**, then transcode the recorded WebM to a **720 × 1280, 60 FPS H.264/AAC MP4** with FFmpeg.
6. Show the completed video and download link. Click **Generate video** again for another story.

Keep the tab visible while recording. Recording takes approximately the 32-second film duration plus planning and MP4 encoding. There is no animation-to-PNG sequence, screenshot-per-frame process, or offline Remotion frame renderer in the production export pipeline.

The studio measures actual rendered-frame intervals and flags capture rates below 58 FPS. Hardware load, a slow GPU or a background tab can reduce unique captured frames. FFmpeg may duplicate captured frames to make a constant 60 FPS file; 60 FPS metadata alone is not proof of 60 unique motion frames. Capture metrics and original WebMs are preserved alongside finished files.

## Music from the supplied videos

Both reference audio tracks were extracted to `data/music/`. The original audio mix includes any music and SFX already in the source: it is **not** a separated music-only stem. Tracks begin with the generated film and loop if needed. No paid voice service is called.

To replace the reference tracks:

```powershell
node scripts/import-reference-audio.mjs "C:/path/mining.mp4" "C:/path/pullups.mp4"
```

## Originality and supported scenes

Full story history is saved locally. Recent stories are included in Gemini's avoid list; exact fingerprints, strongly repeated wording and repeated scene/event patterns are rejected. Automatic briefs avoid the last ten action families and vary actor counts and outcomes. New seeds vary scenery, particles, weather and timing. This prevents exact local repeats but cannot guarantee that every idea is globally unprecedented or that stories will never be similar.

The engine implements **eleven action families** and quarry, desert, glacier, volcano, river, forest, ruins and night-gym environments. Gemini directs narrative, behavior, camera shots, supported props, scene design and timed events within that vocabulary. Scene design varies ridges, arcades, terraces, industrial structures and streets with amber, teal or moonlight palettes. Cart repair changes square wheels to round; working a block rounds its geometry; delivery compares bounded and growing parcel loads. It does not model arbitrary objects from an unrestricted prompt. The visual direction is cinematic 2.5D stick animation, with 3D materials and lighting rather than photorealistic human characters.

The CC0 Quaternius/KinemIQ skeleton drives a generated 66-bone rigged stickman with 35 imported animation clips. Balanced mode uses 60 Hz joint trajectories baked from those actual skeleton clips and rounded instanced limbs, reducing runtime bone evaluation. High mode loads the skinned GLB and AnimationMixer. Automatic storyboard cues allow walk, jog, sprint, crouch, jump, get-up, carry, dodge and hit. Unrelated dance, wave, balance and sitting clips are blocked. Mining, pull-ups and rope climbing use contact choreography; pushing scenes preserve their hand contacts. Rebuild with `python tools/install_motions.py`; source/license is in `public/assets/motions/LICENSE-README.txt`.

Bulbs use local point lights with persistent on/off cues and temporary flicker, feathered light shafts, a bulb halo and visible floor illumination. Impact/collapse events cause short deterministic camera shake that returns to exactly zero; the UI text stays stable. Sparse storyboard soundCues add whoosh, impact, click, chime, creak and splash accents using procedural audio over the reference soundtrack. No claim is made that these are separated stems from the new references.

Fire uses animated flame shaders, three.quarks (MIT) batched smoke/embers, warm flickering light and procedural fire ambience. Gemini may request ignite/extinguish, sparks and steam events. These are real-time visual effects, not combustion simulation.

Camera plans include smooth push-ins, action closeups and returns to wide comparison. New characters use fixed-length two-link limb IK, tool grip positions, staged mining anticipation/contact/recovery, anchored pull-up hands and stance/swing foot trajectories. Mining fractures a solid cutaway wall on the same contact threshold as the tool and SFX. Grains, dust and chips fall, bounce and settle; sand walls shed an additional stream. River surfaces animate flow, ripples and splashes; lava surfaces animate molten crust with safe stone routes. Story events support a temporary stumble/fall and recovery, bridge-plank collapse and a small scraped-hand mark/drops. No dismemberment is implemented.

The initial downloaded library contains **30 asset entries**, including seven material families and six actual Poly Haven 3D props: boulder, crate, barrel, tree stump, lantern and moss rocks. Models and their glTF dependencies are stored locally with source receipts. `node scripts/download-worlds.mjs` refreshes this additional library. Only relevant materials and a bounded number of story props are loaded for a film. Runtime permits at most 22,000 vertices per prop and 26,000 total prop vertices before per-lane cloning; heavier decorative models are skipped with a warning. The catalog indexes **522 models, 877 textures and 1,004 HDRIs**. These are available entries, not all downloaded models or distinct animations. Generation prioritizes Gemini assetRequests by literal catalog match, downloads up to four relevant models and one requested material family with glTF dependencies and CC0 source receipts. Asset preparation has a shared 60-second budget; installed props remain usable when downloads fail. Refresh with `node scripts/index-assets.mjs`. Search `/api/assets/catalog?q=rock&kind=model`.

The scene compiles shaders and warms up before recording. Actors move immediately instead of waiting 1.2 seconds. Recorder startup stays behind an opaque preparation overlay until the encoder has started and emitted data, then starts the visible story clock once. A small calibration marker exists only in hidden pre-roll; the server locates its final frame in the recorded stream and trims at the actual encoded story boundary, rather than estimating from wall time. no black opening fade is added. This is trimming recorded footage, not offline animation rendering. Closeups stay inside the selected section, preserving the other comparison lanes. Zoom is constrained by actor height. Balanced mode renders at native output resolution with antialiasing and omits expensive shadow maps and bloom while retaining lighting, normal maps, animated surfaces and particles; captions stay at full output resolution. High mode supports multisampling, shadows and bloom through the engine API. Encoding uses two worker threads to limit memory pressure. This is real-time visual approximation, not a full fluid or granular solver. There is no claim that every generated story or action will match an animator-directed reference perfectly.

## Assets: build first, PNG occasionally

Characters, pickaxes, diamonds, bars, lights, mountains and track furniture use original Three.js geometry. [Poly Haven](https://polyhaven.com/our-api) concrete textures and HDRI are CC0; download receipts and provider credit are included. C++ bakes deterministic debris trajectories consumed by the live renderer. Barlow Condensed is SIL OFL; its license is included in `public/assets/`.

PNG fallback remains available through the backend for an occasional special prop, without adding setup controls to the one-button UI:

- `POST /api/props/pngimg`: JSON `{url,name}` using a direct `https://pngimg.com/uploads/.../...png` URL.
- `POST /api/props/upload`: multipart `image` and optional `name`.
- `StudioEngine.setProps()` accepts the cached prop URL, world position and scale.

PNG files are validated and cached locally so they do not taint the recording canvas. [PNGImg terms](https://pngimg.com/about) state CC BY-NC 4.0, requiring attribution and non-commercial use. For monetized videos, use your own or commercially licensed PNGs. The current automatic worlds have all required objects built in and do not need external PNGs.

Freesound search is filtered to CC0. Cached sounds retain their author, source URL and license. Reference audio is recorded as user-provided media in the export metadata.

## Configuration

`.env` remains server-side and is ignored by Git. Keys are never included in browser bundles or status output.

```dotenv
GEMINI_API_KEY=...
GEMINI_STORY_MODEL=gemini-3.5-flash-lite
GEMINI_REQUEST_TIMEOUT_MS=300000
FREESOUND_APIKEY=...
PORT=3001
FFMPEG_PATH=ffmpeg
FFPROBE_PATH=ffprobe
```

Existing Fish/VoiceStudio settings are preserved but not invoked. The supplied Linux `/workspace/...` Python paths are not used by this Windows project. Local Python tools use the installed `python` command.

No paid asset store, voice API, cloud renderer or hosting service is called. Gemini and Freesound use the supplied accounts and available quota; the app does not buy credits or change billing. Remotion timing functions drive live captions. Its optional editorial sandbox is available with `npm run remotion`; it does not render production frames. Remotion's [free license](https://www.remotion.dev/pricing) applies to individuals and companies of up to three people; larger organizations must check eligibility.

## Files and validation

| Path | Purpose |
| --- | --- |
| `src/app.*`, `src/simple.css` | One-button UI and automatic orchestration |
| `src/studio/engine.ts` | Camera direction, renderer, shader warmup and captions |
| `src/studio/rig.ts`, `motion.ts` | Fixed-length limb IK, foot trajectories, staged tool strokes and event envelopes |
| `src/studio/worlds.ts`, `effects.ts` | Eleven action families, 3D asset loading, fracture walls, debris and animated water/lava |
| `src/studio/audio.ts`, `recorder.ts` | Web Audio reference/SFX mixer, live capture and frame metrics |
| `server/automatic.mjs` | New story briefs and world rotation |
| `server/` | Gemini, Freesound, validation, PNG imports, local storage and FFmpeg encoding |
| `native/particles.cpp` | C++ particle baker; its JSON is used by the live scene |
| `tools/media.py` | Every-frame reference scan and finished-video verification |
| `data/` | Private stories, reference audio, cached SFX and PNGs |
| `exports/` | MP4s, original WebMs, metrics and source/license metadata |
| `artifacts/` | Screenshots, reference analysis and recording QA reports |

```powershell
npm run doctor
node scripts/doctor.mjs --services
npm run check
npm test
npm run build
python tools/media.py verify exports/RECORDING-ID.mp4
node scripts/browser-check.mjs --record
```

Browser QA uses installed Microsoft Edge in headless mode and tests the actual **Generate video** click, Gemini story, reference music, live recording, MP4 export and mobile layout. The Python verifier fully decodes the finished file and checks portrait dimensions, audio and 60 FPS metadata.

The native baker can be rebuilt with `npm run native:build`. A local Zig toolchain is already installed under ignored `tools/.vendor/`; system clang++ or g++ is also supported. Compiler caches stay on the project drive. Runtime needs only the generated `public/assets/particles.json`; a JavaScript debris fallback is available if it is absent.

Both references were reviewed visually across their timelines and in dense action windows. Every frame was also decoded computationally: 2,999 pull-up frames and 1,920 mining frames. The reports distinguish computational scans from visual inspection.

If MP4 encoding fails, a recovery link preserves the browser's original recording. Original files uploaded to the server remain in `exports/`. The server binds only to `127.0.0.1` and rejects unexpected hosts and cross-site mutations. Keep it local.

Motion repositories, licences, six additional CMU actions, timed weather, rebuild commands and dataset limits are documented in [REFERENCE-INTEGRATION.md](REFERENCE-INTEGRATION.md).

Finish flags are opt-in through the story props; arenas do not add them automatically.

Audio preparation runs while the scene is hidden. Reference music skips only its quiet leading edge (at most 0.5 seconds), and music plus animation share a scheduled start. Live capture requests a frame after drawing completes, with automatic capture as a compatibility fallback. The finished-video preview preloads media and uses frame zero as its poster. `node scripts/playback-check.mjs` checks six seconds of actual browser playback, audio onset and rebuffering; `python tools/check_av_start.py exports/ID.mp4` checks encoded timing and foreground motion.
# Expanded activity support

Automatic generation supports 27 task families, including the new contact-based exercise, boat, bicycle, climbing-wall and balance tasks. See [ACTIVITY-EXPANSION.md](ACTIVITY-EXPANSION.md) for the exact list, physical parameters and limits. Downloaded assets do not automatically add new actions.


The Generate Video flow alternates existing arenas with [composable task programs](TASK-PROGRAMS.md): 50,000 physically distinct configurations built from seven supported commands. This count is configurations, not movement families or unlimited capabilities.
