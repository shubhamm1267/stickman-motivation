# Generated missions

The Generate video button requests a Gemini-authored mission rather than selecting a caption from a fixed task dictionary. By default it contains one continuous physical example with a single stage covering the whole film. The optional **2 examples in one video** checkbox requests exactly two stages. The server validates the requested count; a default video cannot silently turn into two examples. Older stored multi-stage stories remain readable.

Each stage contains an objective, obstacle, payoff, world, surface, local interaction events and layout parameters. Parameters and events vary within a single example too; dynamic does not require a midpoint task switch.

The renderer changes actual task geometry and animation between stages. Cargo quantity, stepping-stone or bridge-plank count, dune relief, prop scale, workload, architecture and palette affect the scene. Actor identities persist. All scenes load and warm up before recording; one renderer and one global recording/music clock continue through scene changes. Stage ambience and practical-light events use their local scene time.

Recent mission structures and text are checked for repetition. This reduces repetition; it cannot guarantee unlimited uniqueness. Generated missions compose the supported physical task families. Gemini cannot invent a new physics solver or arbitrary interaction merely by naming it. Imported motion recordings are a separate library and are not thousands of distinct contact-safe automatic task implementations.

Zoom crops include character, tool and cargo bounds and leave other actor sections visible. When a requested crop cannot safely contain the subject, the camera keeps the wider view. Background illumination has also been increased.

Validation: 60 automated tests and the production build pass. A real one-button Gemini capture produced `CAVERN STONES`, switching from boulder work to mining. Its average measured capture rate was approximately 59.8 FPS and its scene transition had a 24 ms maximum raw frame gap. An isolated 200 ms raw frame gap occurred around 4.5 seconds: a 60 FPS output file does not guarantee every live-captured frame is unique. Real-time recording performance depends on the device; Android hardware has not been tested.

For Termux installation and recording requirements, see README.md and the supplied start script. The private release ZIP includes the existing .env unchanged, as requested; dependencies are installed separately.

A second fresh one-button Gemini run, `THE RIVER ASCENT`, changed from river crossing to climbing. It exported a fully decodable 720x1280, 32-second, 60 FPS MP4 with audio. Capture averaged 59.74 FPS; the first six seconds had a 34 ms maximum raw frame gap and audible music at 20 ms. Both lanes passed the opening foreground-motion check.


The live scene remains hidden while assets, shaders and recording stabilize, and during MP4 encoding. Recorder pre-roll repeatedly draws frame zero plus its calibration marker; it no longer advances the story and then rewinds it. Music is scheduled once, and visible animation reads the same AudioContext clock. A silent primer prepares the audio graph before the shared start. The first-frame calibration removes the private pre-roll from the finished MP4. `tools/check_music_sync.py` matches the recorded reference waveform so an early sound effect cannot falsely pass the music-start check.
