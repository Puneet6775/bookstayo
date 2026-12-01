// Offline import only: no requests to the previous website and no application runtime dependency.
import '../config/env.js';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Hotel,Room,RoomControl,Booking,BookingOverlay,Guest,Invoice,WebsiteSettings,ImportedContent,MigrationBatch} from '../models/index.js';
import {buildLegacyPlan,normalizeName,rawHotel} from '../services/legacyImport.js';
import {mapOrderToBooking,todayISO} from '../services/bookstayoMappers.js';
import {defaultWebsite} from '../../shared/websiteDefaults.mjs';
const root=path.resolve(import.meta.dirname,'../..');
const base=path.resolve(process.argv.find(arg=>arg.startsWith('--archive='))?.slice(10)||path.join(root,'migration-data/bookstayo-2026-11-30'));
const apply=process.argv.includes('--apply');
const uri=process.env.MIGRATION_DATABASE_URI||process.env.MONGODB_URI;
if(!uri)throw new Error('Configure a database before preparing an import.');
await mongoose.connect(uri,{serverSelectionTimeoutMS:10000});
const read=async name=>JSON.parse(await fs.readFile(path.join(base,name),'utf8'));
try{
 const [api,pages,media,existingHotels,existingRooms]=await Promise.all([read('api-manifest.json'),read('structured-pages.json'),read('website-manifest.json'),Hotel.find().select('hotelId name address site sourceData taxRate checkInTime checkOutTime tenantId').lean(),Room.find().lean()]);
 if(api.failures.length)throw new Error('API export has unresolved failures. Resume the capture first.');
 const plan=buildLegacyPlan({api,pages,media,existingHotels,existingRooms,contentDefaults:defaultWebsite});
 const batchId=`bookstayo-${api.capturedAt.slice(0,10)}`;
 const report={batchId,...plan.summary,database:mongoose.connection.name,apply,issues:plan.issues,hotelMappings:plan.properties.map(p=>({name:p.name,legacyId:p.legacyId,hotelId:p.hotelId,existing:p.existing})),added:{hotels:0,rooms:0,bookings:0,guests:0,invoices:0,sourceRecords:0},preserved:{hotels:0,rooms:0,bookings:0,invoices:0},bookingIssues:[]};
 await fs.writeFile(path.join(base,'import-plan.json'),JSON.stringify(plan,null,2),{mode:0o600});
 if(!apply){await fs.writeFile(path.join(base,'import-preview.json'),JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify({mode:'preview',database:report.database,...plan.summary,existingHotelMatches:plan.properties.filter(p=>p.existing).length,reviewIssues:plan.issues.length}));process.exitCode=0;}
 else{
  const backupDir=path.join(base,'backups',new Date().toISOString().replace(/[:.]/g,'-'));await fs.mkdir(backupDir,{recursive:true,mode:0o700});
  // Only fields that may change are backed up; banking/SMTP/passwords are never exported or modified.
  const backups={hotels:existingHotels,rooms:existingRooms,roomControls:await RoomControl.find().lean(),websiteSettings:await WebsiteSettings.find().lean(),bookingIds:await Booking.find().select('id').lean(),guestIds:await Guest.find().select('id').lean(),invoiceIds:await Invoice.find().select('id bookingId').lean()};
  await fs.writeFile(path.join(backupDir,'before-import.ejson'),mongoose.mongo.BSON.EJSON.stringify(backups,{relaxed:false}),{mode:0o600});
  const journal={batchId,startedAt:new Date().toISOString(),database:mongoose.connection.name,created:{Hotel:[],Room:[],RoomControl:[],Booking:[],Guest:[],Invoice:[],ImportedContent:[]},backup:path.relative(base,backupDir)};
  const journalPath=path.join(backupDir,'journal.json');
  const checkpoint=()=>fs.writeFile(journalPath,JSON.stringify(journal,null,2),{mode:0o600});await checkpoint();
  for(const p of plan.properties){
   const previous=existingHotels.find(h=>h.hotelId===p.hotelId);
   if(previous){
    const patch={sourceData:p.fields.sourceData};
    for(const [key,value]of Object.entries(p.fields.site))if(previous.site?.[key]===undefined||previous.site?.[key]===null||previous.site?.[key]===''||(Array.isArray(previous.site?.[key])&&!previous.site[key].length))patch[`site.${key}`]=value;
    // Default booleans are not treated as missing, so publication/payment settings cannot be reopened.
    if(!previous.address)patch.address=p.address;
    await Hotel.updateOne({_id:previous._id},{$set:patch});report.preserved.hotels++;
   }else{
    const h=await Hotel.create({hotelId:p.hotelId,tenantId:`HTL-${String(p.hotelId).padStart(3,'0')}`,...p.fields,totalRooms:p.rooms.reduce((n,r)=>n+r.quantity,0),phone:'',email:'',website:'',gstin:'',pan:'',bankDetails:{bankName:'',accountNumber:'',accountName:'',ifsc:'',upiId:''},smtp:{user:'',pass:'',from:''}});
    journal.created.Hotel.push(String(h._id));report.added.hotels++;await checkpoint();
   }
   for(const r of p.rooms){
    const previous=existingRooms.find(room=>room.hotelId===p.hotelId&&(Number(room.optionValueId)===r.optionValueId||normalizeName(room.type)===normalizeName(r.type)));
    if(previous){await Room.updateOne({_id:previous._id},{$set:{sourceData:{...r.sourceData,importReviewPending:previous.sourceData?.importReviewPending===true}}});report.preserved.rooms++;continue;}
    let number=r.number, suffix=1;
    while(await Room.exists({number}))number=`${r.number}-IMPORT-${suffix++}`;
    const created=await Room.create({...r,number,sourceData:{...r.sourceData,importReviewPending:true},assignedAttendant:'',tenantId:`HTL-${String(p.hotelId).padStart(3,'0')}`});journal.created.Room.push(String(created._id));report.added.rooms++;await checkpoint();
    const raw=r.sourceData.raw;
    if(r.basePrice>0 && !await RoomControl.exists({hotelId:p.hotelId,$or:[{optionValueId:r.optionValueId},{roomType:r.type}]})){const control=await RoomControl.create({hotelId:p.hotelId,hotelName:p.name,roomType:r.type,optionValueId:r.optionValueId,weekdayRate:r.basePrice,weekendRate:Number(raw.weekend_price)>0?Number(raw.weekend_price):r.basePrice});journal.created.RoomControl.push(String(control._id));}
   }
   await checkpoint();
  }
  for(const record of plan.archives){
   const exists=await ImportedContent.findOne({sourceUrl:record.sourceUrl}).select('_id').lean();
   if(!exists){const saved=await ImportedContent.create(record);journal.created.ImportedContent.push(String(saved._id));report.added.sourceRecords++;}
  }
  const mappedHotel=sourceName=>plan.properties.find(p=>normalizeName(p.name)===normalizeName(sourceName));
  for(const source of api.orders){
   const oldId=source.order?.order_id;if(oldId==null){report.bookingIssues.push({issue:'Source order without an ID preserved in the raw archive.'});continue;}
   const overlay=await BookingOverlay.findOne({orderId:Number(oldId)}).lean();
   const mapped=mapOrderToBooking(source,overlay,todayISO());
   const lines=source.rooms||[];
   if(!lines.length){report.bookingIssues.push({order:oldId,issue:'No room lines; source evidence retained without fabricating a reservation.'});continue;}
   for(let index=0;index<lines.length;index++){
    const line=lines[index],p=mappedHotel(line.hotel_name);
    if(!p){report.bookingIssues.push({order:oldId,issue:'Hotel name did not match a captured catalogue record.'});continue;}
    const id=lines.length===1?`BST-${oldId}`:`BST-${oldId}-${index+1}`;
    if(await Booking.exists({id})){report.preserved.bookings++;continue;}
    const r=p.rooms.find(r=>normalizeName(r.type)===normalizeName(line.room_type));
    const duplicate=await Booking.findOne({hotelId:p.hotelId,email:mapped.email,checkIn:line.checkin_date,checkOut:line.checkout_date,roomType:r?.type||line.room_type,amount:mapped.amount,source:{$in:['BookStayo','BookStayo Legacy']}}).select('id').lean();
    if(duplicate){report.bookingIssues.push({order:oldId,issue:`Potential existing reservation ${duplicate.id}; kept as source evidence for review instead of duplicating it.`});continue;}
    const lineTotal=lines.reduce((n,l)=>n+(Number(l.price)||0),0);
    const weight=lines.length===1?1:lineTotal>0?(Number(line.price)||0)/lineTotal:1/lines.length;
    const total=lines.length===1?mapped.amount:Math.round(mapped.amount*weight),paid=lines.length===1?mapped.paidAmount:Math.round(mapped.paidAmount*weight);
    const guestId=`LEGACY-G-${source.customer?.customer_id||oldId}-H${p.hotelId}`;
    const booking=await Booking.create({...mapped,id,guestId,hotelId:p.hotelId,hotelName:p.name,tenantId:`HTL-${String(p.hotelId).padStart(3,'0')}`,roomType:r?.type||line.room_type||'Unspecified',roomNumber:r?.number||`LEGACY-UNASSIGNED-${oldId}-${index+1}`,optionValueId:r?.optionValueId??null,quantity:Number(line.quantity)||1,checkIn:line.checkin_date,checkOut:line.checkout_date,nights:Number(line.nights)||1,adults:Number(line.adults)||1,children:Number(line.children)||0,source:'BookStayo Legacy',origin:'local',amount:total,paidAmount:paid,balance:Math.max(0,total-paid),assignedStaff:mapped.assignedStaff==='Front Desk Team'?'':mapped.assignedStaff});
    journal.created.Booking.push(String(booking._id));report.added.bookings++;
    if(!await Guest.exists({id:guestId})){const guest=await Guest.create({id:guestId,hotelId:p.hotelId,hotelName:p.name,tenantId:booking.tenantId,name:mapped.guest,email:mapped.email,phone:mapped.phone,address:[source.billing_address?.address,source.billing_address?.city,source.billing_address?.state,source.billing_address?.country].filter(Boolean).join(', ')});journal.created.Guest.push(String(guest._id));report.added.guests++;}
    if(!await Invoice.exists({bookingId:id})){
     const tax=Math.round((Number(source.order.tax)||0)*weight),subtotal=total-tax;
     const invoice=await Invoice.create({id:`INV-LEGACY-${id}`,bookingId:id,hotelId:p.hotelId,hotelName:p.name,tenantId:booking.tenantId,guestName:mapped.guest,guestEmail:mapped.email,guestPhone:mapped.phone,roomNumber:booking.roomNumber,roomType:booking.roomType,checkIn:booking.checkIn,checkOut:booking.checkOut,date:mapped.createdDate||todayISO(),subtotal,tax,taxRate:subtotal>0?Math.round(tax/subtotal*10000)/100:0,total,paidAmount:paid,balance:Math.max(0,total-paid),paymentMethod:source.order.payment_type||'Legacy website',status:paid>=total?'Paid':paid>0?'Partial':'Unpaid',notes:`Historical source order #${oldId}. Source totals preserved; review tax treatment before reissuing.`,items:[{desc:`${booking.roomType} (historical website booking)`,qty:booking.quantity*booking.nights,rate:subtotal/(booking.quantity*booking.nights),amount:subtotal}]});journal.created.Invoice.push(String(invoice._id));report.added.invoices++;
    }else report.preserved.invoices++;
    await checkpoint();
   }
  }
  for(const guestObjectId of journal.created.Guest){const guest=await Guest.findById(guestObjectId).lean();const bookings=await Booking.find({guestId:guest.id}).lean();await Guest.updateOne({_id:guest._id},{$set:{totalStays:bookings.filter(b=>b.status==='CHECKED OUT').length,totalSpent:bookings.reduce((sum,b)=>sum+(b.paidAmount||0),0)}});}
  const existingSettings=await WebsiteSettings.findOne({key:'main'}).lean();
  const mergedPages=JSON.parse(JSON.stringify(existingSettings?.draft?.pages||defaultWebsite.pages));
  for(const policy of plan.capturedPolicies){const index=mergedPages.findIndex(p=>p.slug===policy.slug);if(index<0)mergedPages.push(policy);else mergedPages[index]=policy;}
  const draft={...defaultWebsite,...existingSettings?.draft,collection:plan.websiteDraft.collection,destinations:plan.websiteDraft.destinations,pages:mergedPages};
  // Only the draft is changed. Published content and current live properties are preserved.
  await WebsiteSettings.updateOne({key:'main'},{$set:{draft}},{upsert:true});
  await MigrationBatch.updateOne({batchId},{$set:{source:plan.source,capturedAt:plan.capturedAt,importedAt:new Date(),summary:{...plan.summary,added:report.added,preserved:report.preserved,reviewIssues:plan.issues.length,bookingIssues:report.bookingIssues}}},{upsert:true});
  journal.completedAt=new Date().toISOString();await checkpoint();
  report.backup=path.relative(base,backupDir);report.completedAt=journal.completedAt;
  await fs.writeFile(path.join(base,'import-result.json'),JSON.stringify(report,null,2),{mode:0o600});
  console.log(JSON.stringify({mode:'applied',database:report.database,added:report.added,preserved:report.preserved,reviewIssues:plan.issues.length,bookingIssues:report.bookingIssues.length,backup:report.backup}));
 }
}finally{await mongoose.disconnect();}
