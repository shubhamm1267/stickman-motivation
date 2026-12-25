import {createWriteStream} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {createGzip} from 'node:zlib';
import {once} from 'node:events';
import {PROGRAM_COUNT,programRecipe,validateProgram} from '../src/studio/task-program-core.mjs';
await mkdir('release',{recursive:true});
const gzip=createGzip({level:9}),output=createWriteStream('release/task-configurations-50000.ndjson.gz');gzip.pipe(output);
for(let id=0;id<PROGRAM_COUNT;id++){const record=programRecipe(id),issues=validateProgram(record.program);if(issues.length)throw Error(`${id}: ${issues.join(', ')}`);if(!gzip.write(JSON.stringify(record)+'\n'))await once(gzip,'drain');}
gzip.end();await once(output,'finish');console.log('Exported 50,000 validated task configurations to release/task-configurations-50000.ndjson.gz');
