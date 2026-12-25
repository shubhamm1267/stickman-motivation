import {catalog} from '../server/asset-library.mjs';
const library=await catalog(true);console.log(JSON.stringify({indexed:library.assets.length,models:library.assets.filter(a=>a.kind==='model').length,textures:library.assets.filter(a=>a.kind==='texture').length,hdris:library.assets.filter(a=>a.kind==='hdri').length}));
