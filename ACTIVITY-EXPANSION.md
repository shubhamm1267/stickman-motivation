# Physical activity expansion

Automatic generation now rotates across **27 task families**: the previous 11 and 16 new contact-choreographed activities. Recorded `practice` remains a separate manual/research workflow, so it is not counted as an automatic task family.

New tasks: parallel-bar dips, push-ups, rowing a boat, deadlift, jump rope, stationary bicycle trainer, climbing wall, balance beam, step-touch dance practice, padded-target kicking, bar hang, squats, split-stance lunges, high plank, step-ups, overhead press.

The existing mining task supplies the tool-strike action with selectable hammer/pickaxe geometry. Rope climbing and wall climbing are separate tasks.

## What actually varies

`src/studio/activity-catalog.json` is shared by the server and renderer. The automatic brief chooses a task not yet seen in history before reusing a task, including tasks used as the second example. After all families have been seen, it excludes recent families where possible. It rotates the supported environments, roles and narrative structures.

Gemini supplies the story, objective, obstacle, payoff, world layout, lighting, weather, camera and acting. New tasks additionally use validated `challenge` parameters: target repetitions, tempo, movement range and controlled/paused/endurance timing. These change the rendered movement. They are carried into each mission stage, not discarded at the midpoint. Dance is its own purposeful routine; it cannot appear as an unrelated overlay during lifting or climbing.

`activities.ts` calculates the actual limb targets. `activity-props.ts` places the parallel bars, weights, bicycle/pedals, boat/oars, rope, climbing holds, beam, step and padded target. Moving equipment uses the same hand/foot targets as the actor. These props are procedural geometry; they do not need a download. Decorative Poly Haven downloads remain available and do not replace contact geometry.

The bicycle is a stationary trainer. The dance routine is step-touch, not arbitrary choreography. The boat is a stylized rowboat with animated oars and water, not a fluid-dynamics simulation. These new poses are procedural IK, not newly downloaded mocap recordings. In-progress repetitions may stop while an actor takes a recovery pause. No arbitrary fall/injury event may detach an actor from these new task contacts.

## Limits

This expands the engine rather than making it unlimited. A new unsupported action still needs its own choreography, props, contact validation and review. Downloading a model or adding a catalog name alone cannot implement an action. There is no guarantee of a never-before-seen video forever. Task rotation and recent-story checks reduce repetition; supported action families and their motion models remain finite.

## Verification

Activity tests sweep all 16 tasks through complete cycles and all three timing variants, checking finite geometry, continuous poses, fixed limb lengths and planted contacts. Tests also check moving equipment targets, challenge validation and rotation through all 27 families. `scripts/review-activities.mjs` renders four timeline samples for every new activity in the actual browser engine and saves a visual overview under `artifacts/activity-review/`. This is a diagnostic preview, not the production recording path.

Production video generation still uses the UI button, a live 60 FPS recording target and the existing single audio clock. Actual FPS depends on the recording device. Android-device testing is still outstanding.
