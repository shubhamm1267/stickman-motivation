import {readFileSync} from 'node:fs';
import {randomInt} from 'node:crypto';
export const directorBlueprints=JSON.parse(readFileSync(new URL('./director-blueprints.json',import.meta.url),'utf8'));
export function nextBlueprint(history){
 const recent=new Set(history.slice(0,12).map(s=>s.narrativeBlueprint));
 const eligible=directorBlueprints.filter(b=>!recent.has(b.id));
 const count=b=>history.filter(s=>s.narrativeBlueprint===b.id).length;
 const least=Math.min(...eligible.map(count)),pool=eligible.filter(b=>count(b)===least);
 return pool[randomInt(pool.length)];
}
export function directorGuidance(id){
 const blueprint=directorBlueprints.find(b=>b.id===id);
 return `Local code direction adapted from Stickman Video Director's B6 studio and B10 contact study:
 ${blueprint?`Use the dramatic structure ${blueprint.title}: ${blueprint.arc}`:'Build a causal visual story with a readable attempt, contact, reaction and result.'}
 This is only a dramatic structure: invent a new fictional task story. Do not copy upstream sample plots, names, wording, external facts, statistics, brands or economic/history claims. Translate the dramatic arc into the implemented physical interactions; omit unsupported mechanics.
 Keep every mission objective, stage objective, obstacle and payoff under 90 characters; every beat under 65. Return characterDesign={style:"studio",shirt:"#648b96"} (choose one restrained, readable six-digit shirt colour for the same cast throughout). The live rig has a round head, spherical ink facial features, short clothed torso, long articulated limbs, hands and feet. Return 3-6 sparse actingCues [{at,duration,lane,mood,gazeX,gazeY,intensity}] using GLOBAL seconds, duration .5-3, mood calm/focus/strain/doubt/surprise/relief/smile/angry/sad/determined, gazeX/gazeY -1..1, intensity .4..1. These control facial expression and gaze, never arm gestures, dancing or a new body action. Time looks, strain and reactions to an actual visible event. Do not make every character grin throughout effort. No overlapping acting cues on the same lane.
 Return cameraPath with 3-5 ordered GLOBAL keys {at,x,y,distance}, starting at=0. x=-.9.. .9, y=-.25.. .25, distance=25..28. These are actual bounded world-camera positions with a shared aim, not fake moving background pictures. Establish a full-body view, make one motivated movement toward a reveal, then let the result settle. Preserve all actors and their contacts. Section shots are separate protected close-ups. Zoom-only background rescaling is not a new environment. Use anticipation, effort, contact and aftermath; earlier work must visibly matter. A climb stage uses an anchored ROPE beside rock, never free-climbing a cliff. A cart repair affects its wheels; do not invent unrendered repairs. A desired asset does not imply a new actor capability.`;
}
