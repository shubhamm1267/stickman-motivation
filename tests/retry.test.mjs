import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geminiRequest} from '../server/services.mjs';
test('temporary Gemini 503 is retried, authentication rejection is not',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async()=>new Response('{}',{status:++calls===1?503:200});const r=await geminiRequest('https://example.invalid',{},5000);assert.equal(r.status,200);assert.equal(calls,2);calls=0;globalThis.fetch=async()=>{calls++;return new Response('{}',{status:401});};assert.equal((await geminiRequest('https://example.invalid',{})).status,401);assert.equal(calls,1);}finally{globalThis.fetch=original;}
});
