// Adapted from shakeAt in nispa/stickman-video assets/engine/fx.tsx (MIT).
// Copyright (c) 2026 nispa. Full notice: public/assets/motions/licenses/stickman-video-MIT.txt.
export function hitEnvelope(age:number,length:number){return age>=0&&age<length?(1-age/length)**2:0;}
