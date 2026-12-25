import {readFileSync} from 'node:fs';
export const roleProfiles=JSON.parse(readFileSync(new URL('../src/studio/role-catalog.json',import.meta.url),'utf8'));
export const roles=Object.keys(roleProfiles);

// Least-used roles get the next screen time; ties rotate randomly in the caller.
export function rolePool(history){
 const counts=Object.fromEntries(roles.map(r=>[r,0]));
 for(const story of history)for(const lane of story.lanes||[])if(lane.trait in counts)counts[lane.trait]++;
 return roles.map(role=>({role,count:counts[role],tie:Math.random()})).sort((a,b)=>a.count-b.count||a.tie-b.tie).map(v=>v.role);
}
