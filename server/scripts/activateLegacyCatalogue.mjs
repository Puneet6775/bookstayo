// Makes captured public property pages browsable. Does not approve inventory or payments.
import '../config/env.js';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Hotel,WebsiteSettings} from '../models/index.js';
import {defaultWebsite} from '../../shared/websiteDefaults.mjs';
import {normalizePlace,normalizeAmenity} from '../../shared/catalogue.mjs';
const apply=process.argv.includes('--apply');
const base=path.resolve(import.meta.dirname,'../../migration-data/bookstayo-2026-11-30');
await mongoose.connect(process.env.MONGODB_URI);
try {
 const hotels=await Hotel.find({'sourceData.legacyHotelId':{$exists:true}}).select('hotelId name site sourceData.publishedDescription sourceData.raw.hotel.status sourceData.raw.hotel.base_price sourceData.galleryCategories').lean();
 const settings=await WebsiteSettings.findOne({key:'main'}).lean();
 const patches=hotels.filter(h=>Number(h.sourceData.raw?.hotel?.status)===1&&h.site?.slug&&h.site?.cover).map(h=>{
  const patch={'site.published':true};
  if(h.site.startingPrice==null&&Number(h.sourceData.raw?.hotel?.base_price)>0)patch['site.startingPrice']=Number(h.sourceData.raw.hotel.base_price);
  if(!h.site.destination){
   const collection=defaultWebsite.collection.find(p=>p.slug===h.site.slug);
   const description=h.site.description||h.sourceData.publishedDescription||'';
   const city=collection?.destination||['Mussoorie','Manali','Jim Corbett','Udaipur'].find(c=>description.toLowerCase().includes(c.toLowerCase()));
   if(city)patch['site.destination']=city;
  }
  const dining=(h.sourceData.galleryCategories||[]).filter(g=>/cafe|café|restaurant|dining/i.test(g.name)).map(g=>normalizeAmenity(g.name));
  if(dining.length)patch['site.amenities']=[...new Set([...(h.site.amenities||[]),...dining])];
  return {hotelId:h.hotelId,patch};
 });
 const destinations=[...new Map([...(settings?.published?.destinations||defaultWebsite.destinations),...(settings?.draft?.destinations||[])].map(d=>[normalizePlace(d.name),{...d,name:normalizePlace(d.name)==='nainital'?'Nainital':d.name}])).values()];
 if(apply){
  const dir=path.join(base,'catalogue-activation');await fs.mkdir(dir,{recursive:true,mode:0o700});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  await fs.writeFile(path.join(dir,`${stamp}-before.ejson`),mongoose.mongo.BSON.EJSON.stringify({hotels:hotels.map(({hotelId,site})=>({hotelId,site})),settings},{relaxed:false}),{mode:0o600});
  for(const {hotelId,patch} of patches)await Hotel.updateOne({hotelId},{$set:patch});
  await WebsiteSettings.updateOne({key:'main'},{$set:{'published.destinations':destinations,'draft.destinations':destinations,publishedAt:new Date()}},{upsert:true});
  await fs.writeFile(path.join(dir,`${stamp}-result.json`),JSON.stringify({patches,destinations:destinations.map(d=>d.name)},null,2),{mode:0o600});
 }
 console.log(JSON.stringify({apply,properties:patches.length,destinationCorrections:patches.filter(p=>p.patch['site.destination']).length,destinations:destinations.length,inventoryReview:'unchanged',paymentSettings:'unchanged'}));
} finally {await mongoose.disconnect();}
