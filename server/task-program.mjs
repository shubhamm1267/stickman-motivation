import {z} from 'zod';
import {randomInt} from 'node:crypto';
import {PROGRAM_COUNT,programRecipe,validateProgram} from '../src/studio/task-program-core.mjs';
export {PROGRAM_COUNT,programRecipe,validateProgram};
export const taskProgramSchema=z.object({version:z.literal(1),id:z.number().int().min(0).max(PROGRAM_COUNT-1).optional(),startX:z.number().min(-3.6).max(3.6),facing:z.union([z.literal(1),z.literal(-1)]),objects:z.array(z.object({id:z.string().regex(/^[a-z][a-z0-9_-]{0,23}$/),shape:z.enum(['crate','barrel','stone','parcel','beam','marker']),x:z.number().min(-3.95).max(3.95),y:z.number().min(0).max(1),width:z.number().min(.15).max(1.2),height:z.number().min(.03).max(1),depth:z.number().min(.12).max(.7)})).min(1).max(8),steps:z.array(z.object({kind:z.enum(['walk','lift','carry','place','push','pull','wait']),duration:z.number().min(.8).max(20),object:z.string().max(24).optional(),toX:z.number().min(-3.4).max(3.4).optional()})).min(2).max(16)});
export function nextProgram(history,extraUsed=[]){
 const used=new Set(extraUsed);
 for(const story of history){if(Number.isInteger(story.taskProgram?.id))used.add(story.taskProgram.id);for(const stage of story.mission?.stages||[])if(Number.isInteger(stage.taskProgram?.id))used.add(stage.taskProgram.id);}
 if(used.size>=PROGRAM_COUNT)throw new Error('All 50,000 task configurations have been used. No unused configuration remains.');
 const start=randomInt(PROGRAM_COUNT);for(let n=0;n<PROGRAM_COUNT;n++){const id=(start+n)%PROGRAM_COUNT;if(!used.has(id))return programRecipe(id);}
}
