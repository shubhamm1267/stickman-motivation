# Continuous start and example selection

The default generation request contains `exampleCount: 1`. The mission must contain one stage covering the entire film. The optional **2 examples in one video** checkbox sends `exampleCount: 2`; the server then requires exactly two stages. Layout, obstacles, expressions, weather and camera direction can still vary within a single continuous example. Older saved multi-stage stories remain readable.

During preparation, the canvas is hidden independently of the loading overlay. Recorder pre-roll renders frame zero with a calibration marker, rather than advancing the scene silently and rewinding when music starts. Encoding also hides the live canvas. The finished player has normal controls with no autoplay or loop.

The audio graph is primed silently before capture. Music is scheduled exactly once; repeated calls to start return the same start promise. The visible animation reads the monotonic AudioContext clock, so a delayed audio start cannot leave the story advancing on a separate wall clock. The recorder calibration trims the private preparation frames from the final MP4. Long quiet intros are detected across both audio channels, without removing pauses within a track.

Validation: the production build and 71 automated tests pass. A fresh UI-generated single-example video, `RUINED BARS` (`24fdcbee-4304-479e-a126-b19b55f9c62c`), stayed in the pull-up scene throughout. Browser instrumentation observed one music start, one live-preview entry, zero visible preparation frames and no backwards live timer. Live capture averaged 59.98 FPS, and the opening raw frame gap was at most 25 ms. The fully decoded MP4 is 720x1280 at 60 FPS with audio.

The actual reference-2 waveform matched the encoded opening with correlation 0.9973 and a 9 ms music delay from the first video frames. This check identifies the reference mix itself; an early unrelated sound effect cannot pass it. Browser playback had no rebuffer event. Technical checks and sampled visual review are distinct from a full human listening review or testing on Android hardware.
