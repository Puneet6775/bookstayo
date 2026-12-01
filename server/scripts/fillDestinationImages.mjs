// Backed-up, non-destructive CMS repair: fill empty destination images only.
import '../config/env.js';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import path from 'node:path';
import {WebsiteSettings} from '../models/index.js';
import {destinationImage} from '../../shared/destinationImages.mjs';
const apply=process.argv.includes('--apply'),root=path.resolve(import.meta.dirname,'../..');
await mongoose.connect(process.env.MONGODB_URI);
try {
 const settings=await WebsiteSettings.findOne({key:'main'}).lean();
 if(!settings)throw new Error('Website settings were not found.');
 const patches=[];
 for(const section of ['draft','published'])for(const [index,destination]of (settings[section]?.destinations||[]).entries()){
  if(destination.image?.trim())continue;
  const image=destinationImage(destination.name);await fs.access(path.join(root,'client/public',image));
  patches.push({field:`${section}.destinations.${index}.image`,name:destination.name,image});
 }
 if(apply&&patches.length){
  const dir=path.join(root,'migration-data/destination-image-repair');await fs.mkdir(dir,{recursive:true,mode:0o700});
  await fs.writeFile(path.join(dir,new Date().toISOString().replace(/[:.]/g,'-')+'.json'),JSON.stringify({before:{draft:settings.draft?.destinations,published:settings.published?.destinations},patches},null,2),{mode:0o600});
  await WebsiteSettings.updateOne({_id:settings._id},{$set:Object.fromEntries(patches.map(p=>[p.field,p.image]))});
 }
 console.log(JSON.stringify({apply,updatedFields:patches.length,destinations:[...new Set(patches.map(p=>p.name))]}));
}finally{await mongoose.disconnect();}
