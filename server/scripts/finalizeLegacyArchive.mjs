import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..'),base=path.resolve(process.argv[2]||path.join(root,'migration-data/bookstayo-2026-11-30'));
const manifest=JSON.parse(await fs.readFile(path.join(base,'website-manifest.json'),'utf8'));
for(const asset of manifest.assets){
 if(asset.publicPath)continue;
 if(/^(?:video\/(?:mp4|webm|quicktime)|application\/pdf)/i.test(asset.type)){
  const name=path.basename(asset.file);await fs.copyFile(path.join(base,asset.file),path.join(root,'client/public/imported/bookstayo',name));asset.publicPath='/imported/bookstayo/'+name;
 }
}
await fs.writeFile(path.join(base,'website-manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});
console.log(JSON.stringify({assets:manifest.assets.length,publicMedia:manifest.assets.filter(a=>a.publicPath).length,videos:manifest.assets.filter(a=>a.type.startsWith('video/')).length,pdfs:manifest.assets.filter(a=>a.type.includes('application/pdf')).length,bytes:manifest.assets.reduce((n,a)=>n+a.bytes,0)}));
