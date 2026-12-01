// Read-only, resumable public-site archive. Never imported by the running application.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'../..');
const directory=path.resolve(process.argv[2]||path.join(root,'migration-data/bookstayo-2026-11-30'));
const origin='https://bookstayo.com';
const publicDirectory=path.join(root,'client/public/imported/bookstayo');
await Promise.all(['pages','assets','offline'].map(d=>fs.mkdir(path.join(directory,d),{recursive:true,mode:0o700})));
await fs.mkdir(publicDirectory,{recursive:true});
let manifest;try{manifest=JSON.parse(await fs.readFile(path.join(directory,'website-manifest.json'),'utf8'));}catch{manifest={source:origin,capturedAt:new Date().toISOString(),pages:[],assets:[],failures:[],externalReferences:[]};}
const pageSeen=new Set(manifest.pages.map(p=>p.url)),assetSeen=new Set(manifest.assets.map(p=>p.url)),pageQueue=[],assetQueue=[],external=new Set(manifest.externalReferences);
const decode=s=>s.replaceAll('&amp;','&').replaceAll('&#039;',"'").replaceAll('&quot;','"').replaceAll('&#x2F;','/');
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
function address(raw,base=origin){try{const u=new URL(decode(raw.trim()),base);if(!['http:','https:'].includes(u.protocol))return null;u.hash='';if(u.hostname==='www.bookstayo.com')u.hostname='bookstayo.com';if(u.hostname==='bookstayo.com')u.protocol='https:';return u;}catch{return null;}}
function queuePage(raw,base){const u=address(raw,base);if(!u)return;if(u.origin!==origin){external.add(u.href);return;}
 if(/\/(?:api|admin|checkout|cart|logout|wishlist|account|orders?|bookings?|book)(?:\/|$)/i.test(u.pathname))return;
 const page=u.searchParams.get('page');u.search='';if(page&&/^\d+$/.test(page))u.searchParams.set('page',page);if(u.pathname!=='/')u.pathname=u.pathname.replace(/\/$/,'');
 if(pageSeen.has(u.href))return;pageSeen.add(u.href);pageQueue.push(u.href);
}
function queueAsset(raw,base){const u=address(raw,base);if(!u)return;if(!['bookstayo.com','fonts.googleapis.com','fonts.gstatic.com','images.unsplash.com'].includes(u.hostname)){external.add(u.href);return;}if(assetSeen.has(u.href))return;assetSeen.add(u.href);assetQueue.push(u.href);}
function discover(text,base,css=false){
 if(css){for(const m of text.matchAll(/url\(\s*["']?([^\)"']+)["']?\s*\)/g))if(!m[1].startsWith('data:'))queueAsset(m[1],base);return;}
 for(const m of text.matchAll(/<(a|img|script|link|source|video|audio|iframe)\b([^>]+)>/gi)){
  const tag=m[1].toLowerCase(),attrs={};for(const a of m[2].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))attrs[a[1].toLowerCase()]=a[2]??a[3]??a[4];
  if(tag==='a'&&attrs.href){if(/\.(?:pdf|png|jpe?g|webp|gif|avif|svg|mp4|webm|woff2?|ttf)(?:\?|$)/i.test(attrs.href))queueAsset(attrs.href,base);else queuePage(attrs.href,base);}
  if(tag==='link'&&attrs.href&&/(?:stylesheet|icon|preload)/i.test(attrs.rel||''))queueAsset(attrs.href,base);
  if(['img','script','source','video','audio'].includes(tag))for(const key of ['src','data-src','data-lazy-src','poster'])if(attrs[key])queueAsset(attrs[key],base);
  if(attrs.srcset)for(const value of attrs.srcset.split(','))queueAsset(value.trim().split(/\s+/)[0],base);
  if(tag==='iframe'&&attrs.src){const u=address(attrs.src,base);if(u)external.add(u.href);}
 }
 for(const m of text.matchAll(/url\(\s*["']?([^\)"']+)["']?\s*\)/g))if(!m[1].startsWith('data:'))queueAsset(m[1],base);
 for(const m of text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g))queuePage(m[1],base);
 for(const m of text.matchAll(/^Sitemap:\s*(\S+)/gmi))queuePage(m[1],base);
}
async function checkpoint(){manifest.externalReferences=[...external].sort();await fs.writeFile(path.join(directory,'website-manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});}
async function fetchURL(url,kind){
 for(let attempt=0;attempt<3;attempt++)try{
  const response=await fetch(url,{headers:{'User-Agent':'BookStayo-Content-Migration/1.0','Accept':kind==='page'?'text/html,application/xml,text/plain,*/*':'*/*'},signal:AbortSignal.timeout(kind==='page'?30000:60000)});
  if((response.status===429||response.status>=500)&&attempt<2){await new Promise(r=>setTimeout(r,(attempt+1)*1500));continue;}
  if(!response.ok)throw Object.assign(new Error(`HTTP ${response.status}`),{status:response.status});
  const bytes=Buffer.from(await response.arrayBuffer());const type=response.headers.get('content-type')||'';
  if(kind==='page'){
   const html=bytes.toString('utf8'),file=`pages/${digest(url).slice(0,16)}${type.includes('xml')?'.xml':type.includes('plain')?'.txt':'.html'}`;
   await fs.writeFile(path.join(directory,file),bytes,{mode:0o600});manifest.pages.push({url,finalUrl:response.url,status:response.status,type,file,bytes:bytes.length,sha256:digest(bytes)});discover(html,response.url);
  }else{
   const parsed=new URL(url);let extension=path.extname(parsed.pathname).toLowerCase();if(!/^\.[a-z0-9]{1,6}$/.test(extension))extension=type.includes('image/jpeg')?'.jpg':type.includes('image/png')?'.png':type.includes('text/css')?'.css':'.bin';
   const name=`${digest(url).slice(0,16)}${extension}`,file='assets/'+name;await fs.writeFile(path.join(directory,file),bytes,{mode:0o600});
   const record={url,status:response.status,type,file,bytes:bytes.length,sha256:digest(bytes)};
   if(/^image\/(?:jpeg|png|webp|gif|avif|x-icon)/i.test(type)){await fs.copyFile(path.join(directory,file),path.join(publicDirectory,name));record.publicPath='/imported/bookstayo/'+name;}
   manifest.assets.push(record);if(type.includes('text/css'))discover(bytes.toString('utf8'),response.url,true);
  }
  return;
 }catch(error){if(attempt<2&&error.status!==404){await new Promise(r=>setTimeout(r,700*(attempt+1)));continue;}manifest.failures.push({url,kind,error:error.name==='TimeoutError'?'Timeout':error.message});return;}
}
// Existing home capture and the API export also reveal images and unlinked detail pages.
for(const seed of ['/', '/hotels','/destinations','/about-us','/contact','/gallery','/restaurants','/sitemap.xml','/sitemap_index.xml','/robots.txt'])queuePage(seed,origin);
try{discover(await fs.readFile(path.join(directory,'home.html'),'utf8'),origin);}catch{}
async function scanApi(){
 try{for(const file of await fs.readdir(path.join(directory,'api'))){if(!file.endsWith('.json'))continue;let data;try{data=JSON.parse(await fs.readFile(path.join(directory,'api',file),'utf8'));}catch{continue;}
  function scan(value,key=''){if(Array.isArray(value)){for(const item of value)scan(item,key);return;}if(value&&typeof value==='object'){for(const [k,v]of Object.entries(value))scan(v,k);return;}if(typeof value!=='string')return;
   if(key==='slug'&&file.startsWith('hotel'))queuePage('/hotels/'+value,origin);
   if(/\.(?:png|jpe?g|webp|gif|avif|svg|mp4|webm|pdf)(?:\?|$)/i.test(value)&&!value.includes('<'))queueAsset(value,origin);
   if(value.includes('<img')||value.includes('href='))discover(value,origin);
  }scan(data);
 }}catch{}
}
await scanApi();
let rounds=0;
while((pageQueue.length||assetQueue.length)&&rounds++<10000){
 const pages=pageQueue.splice(0,4);await Promise.all(pages.map(url=>fetchURL(url,'page')));
 const assets=assetQueue.splice(0,8);await Promise.all(assets.map(url=>fetchURL(url,'asset')));
 await checkpoint();
 if(rounds%5===0)console.log(JSON.stringify({pages:manifest.pages.length,assets:manifest.assets.length,pagesQueued:pageQueue.length,assetsQueued:assetQueue.length,failures:manifest.failures.length}));
 if(manifest.pages.length>700||manifest.assets.length>15000){manifest.failures.push({kind:'limit',error:'Capture safety limit reached; inspect queued URLs.'});break;}
 await new Promise(r=>setTimeout(r,100));
}
await scanApi();while(assetQueue.length){await Promise.all(assetQueue.splice(0,8).map(url=>fetchURL(url,'asset')));await checkpoint();}
await checkpoint();console.log(JSON.stringify({done:true,pages:manifest.pages.length,assets:manifest.assets.length,failures:manifest.failures.length}));
