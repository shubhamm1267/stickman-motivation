import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {candidates,installModel} from '../server/asset-library.mjs';
test('catalog has over 500 real models and matching world props',async()=>{const {assets}=JSON.parse(await readFile('public/assets/catalog.json','utf8'));assert(assets.filter(a=>a.kind==='model').length>=500);for(const world of ['forest','river','quarry','desert','glacier','volcano','ruins','nightgym'])assert(candidates(assets,world).length>0);assert(!candidates(assets,'forest').some(a=>a.id==='wooden_bowl_01'));assert(assets.every(a=>a.license==='CC0'&&a.source.startsWith('https://polyhaven.com/a/')));});
test('model imports reject invalid paths before network access',async()=>{await assert.rejects(installModel({kind:'model',id:'../escape'}),/Invalid model/);});
