// One-time, read-only capture. This is not imported by the running CRM.
import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..');
const source=process.argv.find(arg=>arg.startsWith('--source='))?.slice(9);
if(!source)throw new Error('Historical capture is disabled by default. Supply --source=https://your-authorized-source/api and, if required, LEGACY_CAPTURE_API_KEY. This utility never reads the CRM server environment.');
const sourceURL=new URL(source);
if(!['https:','http:'].includes(sourceURL.protocol)||sourceURL.username||sourceURL.password)throw new Error('Use an HTTP(S) source URL without embedded credentials.');
const directory=path.resolve(process.argv.slice(2).find(arg=>!arg.startsWith('--'))||path.join(root,'migration-data/bookstayo-2026-11-30'));
const base=source.replace(/\/$/,'');
const key=process.env.LEGACY_CAPTURE_API_KEY||'';
await fs.mkdir(path.join(directory,'api'),{recursive:true,mode:0o700});
let manifest;try{manifest=JSON.parse(await fs.readFile(path.join(directory,'api-manifest.json'),'utf8'));}catch{manifest={capturedAt:new Date().toISOString(),requests:[],failures:[],hotels:[],orders:[]};}
let lastRequest=0;
async function save(){await fs.writeFile(path.join(directory,'api-manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});}
async function get(endpoint,query={},filename){
 const url=new URL(base+endpoint);if(key)url.searchParams.set('api_key',key);for(const [k,v]of Object.entries(query))url.searchParams.set(k,String(v));
 const hit=manifest.requests.find(r=>r.endpoint===endpoint&&JSON.stringify(r.query)===JSON.stringify(query));if(hit){try{return JSON.parse(await fs.readFile(path.join(directory,hit.file),'utf8'));}catch{}}
 const relative=filename||endpoint.replace(/^\//,'').replaceAll('/','-')+'.json';
 for(let attempt=0;attempt<5;attempt++){
  try{const delay=Math.max(0,1150-(Date.now()-lastRequest));if(delay)await new Promise(r=>setTimeout(r,delay));lastRequest=Date.now();const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(30000)});const raw=await response.text();
   if((response.status===429||response.status>=500)&&attempt<4){const retryAfter=Number(response.headers.get('retry-after'));await new Promise(r=>setTimeout(r,Number.isFinite(retryAfter)&&retryAfter>0?Math.min(retryAfter*1000,60000):20000));continue;}
   await fs.writeFile(path.join(directory,'api',relative),raw,{mode:0o600});let data;try{data=JSON.parse(raw);}catch{throw new Error('Non-JSON response');}
   if(!response.ok||data?.status===false)throw new Error(`HTTP ${response.status}: request unsuccessful`);
   manifest.failures=manifest.failures.filter(f=>!(f.endpoint===endpoint&&JSON.stringify(f.query)===JSON.stringify(query)));manifest.requests.push({endpoint,query,status:response.status,file:'api/'+relative});await save();return data;
  }catch(error){if(attempt<4){await new Promise(r=>setTimeout(r,1000));continue;}manifest.failures.push({endpoint,query,error:error.name==='TimeoutError'?'Timeout':String(error.message).replaceAll(key||'__no_key__','[redacted]')});await save();return null;}
 }
}
for(const category of ['hotels','orders']){
 manifest[category]=[];let last=1;
 for(let page=1;page<=last&&page<=1000;page++){
  const data=await get('/'+category,{page},`${category}-page-${page}.json`);if(!data)break;
  const rows=data[category]||data.data?.[category]||[];manifest[category].push(...rows);last=Number(data.pagination?.last_page||1);await save();
 }
 console.log(`${category}: ${manifest[category].length} records captured`);
}
const ids=[...new Set(manifest.hotels.map(p=>p?.hotel?.hotel?.hotel_id??p?.hotel?.hotel_id??p?.hotel_id).filter(Boolean))];
let cursor=0;await Promise.all(Array.from({length:1},async()=>{while(cursor<ids.length){const id=ids[cursor++];for(const suffix of ['', '/gallery','/availability'])await get(`/hotels/${id}${suffix}`,suffix==='/availability'?{checkin:'2026-11-30',checkout:'2026-12-01'}:{},`hotel-${id}${suffix.replaceAll('/','-')}.json`);console.log(`Hotel ${id}: detail and gallery capture attempted`);}}));
await save();console.log(JSON.stringify({hotels:manifest.hotels.length,orders:manifest.orders.length,hotelDetails:ids.length,failures:manifest.failures.length}));
