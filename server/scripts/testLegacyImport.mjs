// Runs only in an explicitly isolated local test database.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import mongoose from 'mongoose';
import {Hotel,Room,RoomControl,Booking,Guest,Invoice,WebsiteSettings,ImportedContent,MigrationBatch} from '../models/index.js';
const root=path.resolve(import.meta.dirname,'../..'),uri=process.env.MIGRATION_DATABASE_URI;
assert.match(uri||'',/_import_test$/,'Set MIGRATION_DATABASE_URI to an isolated _import_test database');
const directory='/tmp/bookstayo-import-fixture';await fs.mkdir(directory,{recursive:true});
const collections=[Hotel,Room,RoomControl,Booking,Guest,Invoice,WebsiteSettings,ImportedContent,MigrationBatch];
await mongoose.connect(uri);for(const model of collections){await model.deleteMany({});await model.init();}
await Hotel.create({hotelId:1,name:'Keep Existing Hotel',smtp:{pass:'SMTP-SHOULD-STAY'},bankDetails:{accountNumber:'BANK-SHOULD-STAY'},site:{slug:'keep-existing',published:true}});
await Hotel.create({hotelId:2,name:'Existing Lodge',smtp:{pass:'KEEP-SECOND-SECRET'},site:{slug:'existing-lodge',published:true,allowPayAtProperty:true,description:'Keep edited description',policies:'Keep edited policies'}});
await Room.create({hotelId:2,number:'CURRENT-2',type:'Deluxe',optionValueId:22,quantity:3,basePrice:7000,status:'Available',maxOcc:3});
await RoomControl.create({hotelId:2,roomType:'Deluxe',optionValueId:22,weekdayRate:7000,weekendRate:8000,soldOut:true});
await WebsiteSettings.create({key:'main',draft:{heroTitle:'Keep my draft design',pages:[{slug:'custom',title:'Keep custom',body:'Keep custom page'}]},published:{heroTitle:'Keep my public design'}});
const raw=(id,name,slug,roomId)=>({hotel:{hotel_id:id,name,slug,status:1,location_address:'Mussoorie, India'},room_types:[{option_value_id:roomId,name:'Deluxe',price:4000,quantity:2,weekend_price:5000,rate_plans:[{name:'Breakfast',extra_price:500}],seasons:[]}],gallery:[{category:'Room',images:['/photos/test-room.jpg']}]});
const api={capturedAt:'2026-11-30T00:00:00Z',failures:[],hotels:[raw(1,'Imported Lodge','imported-lodge',11),raw(2,'Existing Lodge','existing-lodge',22)],orders:[{order:{order_id:99999,total:8960,tax:960,subtotal:8000,payment_status:'Paid',created_at:'2026-11-01T10:00:00Z'},customer:{customer_id:99,name:'Test Import Guest',email:'import@example.invalid',mobile:'+919876543210'},billing_address:{address:'Test road',city:'Test city'},rooms:[{hotel_name:'Imported Lodge',room_type:'Deluxe',checkin_date:'2099-01-01',checkout_date:'2099-01-03',nights:2,quantity:1,adults:2,children:0,price:8000}]}]};
const pages=[{url:'https://bookstayo.com/hotels/imported-lodge',kind:'hotel',slug:'imported-lodge',headings:[{tag:'h1',text:'Imported Lodge'}],text:'Captured description',description:'Captured description',images:[],backgroundImages:[],metadata:{},videos:[],roomInputs:[{attributes:{value:'11','data-max-guests':'2'}}]},{url:'https://bookstayo.com/destinations/mussoorie',kind:'destination',slug:'mussoorie',headings:[{tag:'h1',text:'Mussoorie'}],links:[],images:[],paragraphs:[],text:'Mussoorie'}];
for(const [name,value] of Object.entries({'api-manifest.json':api,'structured-pages.json':pages,'website-manifest.json':{assets:[{url:'https://bookstayo.com/photos/test-room.jpg',publicPath:'/media/stay-room.jpg'}]}}))await fs.writeFile(path.join(directory,name),JSON.stringify(value));
await mongoose.disconnect();
try{
 const run=()=>{const result=spawnSync(process.execPath,[path.join(root,'server/scripts/importLegacyWebsite.mjs'),`--archive=${directory}`,'--apply'],{cwd:root,env:{...process.env,MIGRATION_DATABASE_URI:uri},encoding:'utf8'});assert.equal(result.status,0,result.stderr);};
 run();
 await mongoose.connect(uri);
 const original=await Hotel.findOne({hotelId:1}).lean();assert.equal(original.name,'Keep Existing Hotel');assert.equal(original.smtp.pass,'SMTP-SHOULD-STAY');assert.equal(original.bankDetails.accountNumber,'BANK-SHOULD-STAY');
 const imported=await Hotel.findOne({hotelId:100001}).lean();assert.equal(imported.name,'Imported Lodge');assert.equal(imported.site.published,false);assert.equal(imported.site.allowPayAtProperty,false);
 const matched=await Hotel.findOne({hotelId:2}).lean();assert.equal(matched.smtp.pass,'KEEP-SECOND-SECRET');assert.equal(matched.site.published,true);assert.equal(matched.site.description,'Keep edited description');
 const oldRoom=await Room.findOne({number:'CURRENT-2'}).lean();assert.equal(oldRoom.basePrice,7000);assert.equal(oldRoom.quantity,3);assert.equal((await RoomControl.findOne({hotelId:2}).lean()).soldOut,true);
 const newRoom=await Room.findOne({hotelId:100001}).lean();assert.equal(newRoom.sourceData.importReviewPending,true);assert.equal(newRoom.sourceData.raw.rate_plans[0].extra_price,500);
 assert.equal(await Booking.countDocuments(),1);assert.equal(await Guest.countDocuments(),1);assert.equal(await Invoice.countDocuments(),1);assert.equal((await Booking.findOne().lean()).hotelId,100001);
 const settings=await WebsiteSettings.findOne().lean();assert.equal(settings.draft.heroTitle,'Keep my draft design');assert.equal(settings.published.heroTitle,'Keep my public design');assert.equal(settings.draft.pages[0].slug,'custom');
 const firstCounts={hotels:await Hotel.countDocuments(),rooms:await Room.countDocuments(),bookings:await Booking.countDocuments(),source:await ImportedContent.countDocuments()};
 await mongoose.disconnect();run();await mongoose.connect(uri);
 assert.deepEqual({hotels:await Hotel.countDocuments(),rooms:await Room.countDocuments(),bookings:await Booking.countDocuments(),source:await ImportedContent.countDocuments()},firstCounts,'Repeat imports must not duplicate records');
 const report=JSON.parse(await fs.readFile(path.join(directory,'import-result.json'),'utf8'));const backup=await fs.readFile(path.join(directory,report.backup,'before-import.ejson'),'utf8');assert.ok(!backup.includes('SMTP-SHOULD-STAY'));assert.ok(!backup.includes('BANK-SHOULD-STAY'));
 console.log('PASS: ID collision handling, private settings, existing room controls, draft-only staging, historical reservations, credential-free field backup and idempotent reruns.');
}finally{if(mongoose.connection.readyState!==1)await mongoose.connect(uri);for(const model of collections)await model.deleteMany({});await mongoose.disconnect();}
