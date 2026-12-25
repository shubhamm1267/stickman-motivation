# Stickman Video Director integration

Source: https://github.com/doorlessai/stickman-video-director

Pinned commit: `fe587eb7ffb79d36af65e1d264fb1878eefe3f0a`.

This project keeps its one-button Gemini workflow and real-time browser recording. The upstream project includes multiple distinct production systems, including video-model prompting and an offline native B6 renderer. It is not a motion-capture dataset or one interchangeable animation package. Those offline rendering and paid-provider routes are not enabled by this integration.

## Parts used in the running generator

| Upstream source | Local integration |
| --- | --- |
| B6 `acting.h`, `actors.h`, `wardrobe.h` | Spherical ink facial marks, blinking, gaze, expressions and a short torso on the existing articulated character. This is a Three.js adaptation, not the upstream renderer or an exact reproduction of its cast. |
| B10 window `motion.cjs` | Adapted heel/toe roll and swing in procedural feet, with visible shoe geometry. The existing rope/bar/tool contact solvers remain responsible for those interactions. This is not a complete full-body transplant of the B10 example choreography. |
| `b-code-motion-kit.mjs`, B6 authoring `stage.py` | Smooth keyed world-camera travel in the live renderer. JSON camera keys remain bounded and preserve the wider comparison view. No generated JavaScript/Python is executed. |
| `narrative-blueprints.md` | All 36 dramatic structures indexed and rotated by least recent use. Gemini invents a fictional physical mission using the selected structure; sample scripts and factual claims are not copied. |
| `assets/b-audio-library/catalog.json` | All 696 CC0 SFX records indexed. Suitable effects are selected for stage contacts and sound cues, downloaded on demand, SHA-256 checked, cached and decoded before recording. Only relevant short effects are used; this does not mean all 696 play in each film. |
| `scripts/b-acting.cjs` | Vendored contact/arm helpers used in regression checks against actual rig hand coordinates. |

`actingCues` carry expression, gaze, intensity, actor and timing. They do not invent a new body action or override hand contacts. Global expressions are mapped to local scene clocks when a mission changes stages. The cast design and music remain continuous across those cuts. Saved stories without the new fields still work.

World-camera `cameraPath` keys contain global time, position offsets and distance. Protected section close-ups remain separate; they preserve the other actor sections. Camera travel changes the actual perspective and parallax, rather than rescaling a background image.

Freesound remains the primary selected impact source for the opening task when available. The director library supplies matching later-stage contacts and cue effects, with procedural fallback if a recording is unavailable. The user's existing reference background music is retained.

## Source and verification

Selected source, native engine/authoring source and reference guides are stored under `tools/director-reference`. `PROVENANCE.json` records the actual downloaded paths and hashes. `LICENSE` preserves the upstream MIT notice. The source files are reference material; copying them does not mean every upstream module is executed or has been audited. Upstream reference movies are study material and are omitted from the portable ZIP. Downloaded runtime SFX retain their individual CC0 metadata.

The regression suite checks camera ranges, expression timing, contact preservation, source sound licenses and all 36 structure selections. Browser scene checks exercise the adapted rig in pull-ups, climbing, mining, delivery, river and lava. These checks are not a guarantee of photographic realism, perfect motion on every device or unlimited uniqueness. The automatic physical task families remain bounded by the actual renderer; this repository does not add thousands of contact-safe physical actions by being downloaded.

The production build, TypeScript check and 67 tests pass. A fresh one-button Gemini story, `THE WORKSHOP SHIFT` (export `a34f64fe-752d-4670-8dae-1bc8effb0208`), used the studio character design, four expression cues, four camera keys and delivery/cart stages. Its measured live capture averaged 59.60 FPS; the fully decoded export is 720x1280 at 60 FPS with audio. In the first six seconds, the maximum raw frame gap was 82 ms and the foreground-motion check found no unplanned actor holds longer than 67 ms. Browser playback started with audible audio within 188 ms and no rebuffer event. Visual contact sheets were inspected; these metrics do not establish perfect 60 unique frames every second or a full human listening review. Gemini returned temporary 503 errors before the successful run; generation still depends on provider availability.
