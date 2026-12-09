import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Hotel, Room, Booking, Lead, WebsiteSettings, TravelPackage, AuditLog, RoomControl, ImportedContent, MigrationBatch } from '../models/index.js';
import { requireAuth, requireSuperadmin, requirePermission, isSuperadminRole, resolveHotelScope } from '../middleware/auth.js';
import { inventory, localHotels, typeId, withInventoryLock, fail, stayWindow, peakOccupancy } from '../services/localInventory.js';
import { defaultWebsite, validateWebsite, validateProperty, validatePackage, text, list, image, cleanDestinationName, destinationCatalogue, destinationEntry } from '../services/websiteContent.js';
import { guestDetails, publicQuote, quoteView, reserveWebsite, startWebsitePayment, confirmWebsitePayment, cancelWebsitePayment } from '../services/websiteBooking.js';
import { composeConcierge } from '../services/concierge.js';
import guestAccountRouter from './guestAccount.js';
import { partnerRegistration, partnerLeadFields } from '../services/websiteContact.js';
import { matchesPlace, normalizeAmenity, normalizePlace } from '../../shared/catalogue.mjs';
import { destinationImage } from '../../shared/destinationImages.mjs';
import { textGuest } from '../services/msg91.js';
import { findBookingByReference, isBookingReference, publicBookingId } from '../services/bookingCode.js';
const router=Router();
const run=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(error){next(error);}};
const audit=(req,action,target,hotelId)=>AuditLog.create({id:randomUUID(),user:req.admin.name,action,target,hotelId});
const scoped=(req,id)=>{const scope=resolveHotelScope(req);if(scope!==null&&scope!==Number(id))throw fail('You can only manage your assigned hotel.',403);};
const attempts=new Map();
function throttle(req,res,next) {
  const now=Date.now();for(const [key,value] of attempts)if(value.until<now)attempts.delete(key);
  const key=req.ip, value=attempts.get(key)||{until:now+600000,count:0};value.count++;attempts.set(key,value);
  if(value.count>40||attempts.size>20000)return res.status(429).json({error:'Please wait a few minutes before trying again.'});next();
}
router.get('/website',run(async(req,res)=>{
  const settings=await WebsiteSettings.findOne({key:'main'}).lean();
  res.set('Cache-Control','no-store').json({...defaultWebsite,...settings?.published});
}));
router.get('/website/hotels',run(async(req,res)=>{
  const window=stayWindow(req.query),adults=Number(req.query.adults||2),children=Number(req.query.children||0),count=Number(req.query.rooms||1);
  if(!Number.isInteger(count)||count<1||count>6||!Number.isInteger(adults)||adults<1||adults>30||!Number.isInteger(children)||children<0||children>20)throw fail('Choose valid room and guest counts.');
  const hotels=(await localHotels(window)).filter(h=>h.site.published);
  const destination=String(req.query.destination||'').toLowerCase(),type=String(req.query.type||'');
  const published=hotels.filter(h=>matchesPlace(h,destination)&&(!type||h.site.propertyType===type)).map(h=>{
    const rooms=h.roomTypes.map(r=>({id:r.optionValueId,name:r.name,discountPercent:r.discountPercent,nightlyBeforeDiscount:r.nightlyBeforeDiscount,nightly:r.basePrice>0?r.basePrice:null,staySubtotal:r.staySubtotal,available:r.available,maxOcc:r.maxOcc||null,images:r.images||[],bookingEnabled:r.basePrice>0&&r.available>0,capacityVerified:r.capacityVerified}));
    const suitable=rooms.filter(r=>r.nightly>0&&r.available>=count&&(!r.maxOcc||r.maxOcc*count>=adults+children));
    const priced=rooms.filter(r=>r.nightly>0);
    return {hotelId:h.hotelId,slug:h.slug,name:h.name,destination:h.city,address:h.address,type:h.site.propertyType,description:h.site.description,
      cover:h.site.cover,gallery:h.gallery,galleryCategories:h.galleryCategories,videos:h.site.videos||[],amenities:[...new Set((h.site.amenities||[]).map(normalizeAmenity))],policies:h.site.policies,featured:h.site.featured,
      checkInTime:h.checkInTime,checkOutTime:h.checkOutTime,taxRate:h.taxRate,payAtProperty:h.site.allowPayAtProperty,
      price:priced.length?Math.min(...priced.map(r=>r.nightly)):h.site.startingPrice||null,available:suitable.length>0,roomTypes:rooms};
  });
  res.set('Cache-Control','no-store').json(published);
}));
router.get('/website/trips',run(async(req,res)=>{
  const rows=await TravelPackage.find({published:true}).select('-_id -__v -createdAt -updatedAt').lean();res.json(rows);
}));
router.post('/website/quote',throttle,run(async(req,res)=>res.json(quoteView(await publicQuote(req.body)))));
router.post('/website/reservations',throttle,run(async(req,res)=>res.status(201).json(await reserveWebsite(req.body))));
router.post('/website/payments',throttle,run(async(req,res)=>res.status(201).json(await startWebsitePayment(req.body))));
router.post('/website/payments/confirm',throttle,run(async(req,res)=>res.json(await confirmWebsitePayment(req.body))));
router.post('/website/payments/cancel',throttle,run(async(req,res)=>res.json(await cancelWebsitePayment(req.body))));
router.post('/website/concierge',throttle,run(async(req,res)=>{
  const message=String(req.body.message||'').trim();
  if(!message||message.length>500)throw fail('Ask me in a short sentence.');
  const dates=stayWindow({checkin:req.body.checkin,checkout:req.body.checkout});
  const hotels=(await localHotels(dates)).filter(h=>h.site?.published).map(h=>({
    slug:h.slug,name:h.name,destination:h.city,description:String(h.site?.description||'').replace(/\s+/g,' ').trim().slice(0,280),amenities:[...new Set((h.site?.amenities||[]).map(normalizeAmenity))],
    checkInTime:h.checkInTime,checkOutTime:h.checkOutTime,
    roomTypes:(h.roomTypes||[]).map(r=>({id:r.optionValueId,name:r.name,nightly:r.basePrice>0?r.basePrice:null,available:r.available,maxOcc:r.maxOcc||null})).filter(r=>r.nightly)
  }));
  const [trips,settings]=await Promise.all([
    TravelPackage.find({published:true}).select('title destination price -_id').lean(),
    WebsiteSettings.findOne({key:'main'}).select('published.phone published.email').lean()
  ]);
  const published=settings?.published||{};
  const site={phone:published.phone||defaultWebsite.phone,email:published.email||defaultWebsite.email,address:published.officeAddress||defaultWebsite.officeAddress,about:published.aboutBody||defaultWebsite.aboutBody};
  res.json(composeConcierge({message,memory:req.body.memory,hotels,trips,site,dates}));
}));
router.post('/website/reservations/lookup',throttle,run(async(req,res)=>{
  const reference=String(req.body.reference||'').trim(),email=String(req.body.email||'').trim().toLowerCase();
  if(!isBookingReference(reference)||email.length>254)throw fail('Enter your website reservation reference and email.');
  const b=await findBookingByReference(reference,{email,source:'BookStayo Website'});
  if(!b)throw fail('No matching reservation was found. Check the reference and email.',404);
  res.set('Cache-Control','no-store').json({reference:publicBookingId(b),property:b.hotelName,roomType:b.roomType,rooms:b.quantity,checkin:b.checkIn,checkout:b.checkOut,
    checkInTime:b.checkInTime,checkOutTime:b.checkOutTime,status:b.status,paymentStatus:b.paymentStatus,total:b.amount,amountDue:b.balance});
}));
router.use('/website/account', throttle, guestAccountRouter);
router.post('/website/partners',throttle,run(async(req,res)=>{
  const guest=guestDetails(req.body);
  const details=partnerRegistration(req.body);
  const id=`PARTNER-${randomUUID()}`;
  await Lead.create({id,clientName:guest.name,contact:`${guest.email} | ${guest.phone}`,
    roomsNeeded:0,targetDates:'To be discussed',estBudget:0,status:'New Enquiry',salesperson:'',
    ...partnerLeadFields(details),
    history:[{action:'Website partner registration received',changedBy:'Website',newValue:id}]});
  textGuest({kind:'enquiry',phone:guest.phone,name:guest.name,hotelName:'BookStayo',reference:id,bookingId:id});
  res.status(201).json({reference:id,message:'Your partner registration has reached BookStayo. Our partnerships team will get in touch.'});
}));
router.post('/website/enquiries',throttle,run(async(req,res)=>{
  const guest=guestDetails(req.body);let trip=null,hotel=null;
  if(req.body.slug){hotel=await Hotel.findOne({'site.slug':String(req.body.slug),'site.published':true}).lean();if(!hotel)throw fail('This property is not available.',404);}
  if(req.body.trip) {trip=await TravelPackage.findOne({slug:String(req.body.trip),published:true}).lean();if(!trip)throw fail('This trip is not available.',404);}
  const people=Number(req.body.people||1);if(!Number.isInteger(people)||people<1||people>30)throw fail('Choose 1–30 travellers.');
  const id=`ENQ-${randomUUID()}`;
  await Lead.create({id,hotelId:hotel?.hotelId,hotelName:hotel?.name||'',tenantId:hotel?`HTL-${String(hotel.hotelId).padStart(3,'0')}`:'',clientName:guest.name,contact:`${guest.email} | ${guest.phone}`,roomsNeeded:hotel?Math.min(6,Math.max(1,Number(req.body.rooms)||1)):1,targetDates:String(req.body.date||(hotel&&req.body.checkin&&req.body.checkout?`${req.body.checkin} to ${req.body.checkout}`:'To be discussed')).slice(0,100),
    estBudget:trip?trip.price*people:0,enquiryType:'Inquiry',source:'Website Inquiry',status:'New Enquiry',salesperson:'',
    remarks:`${hotel?`Property: ${hotel.name}. `:''}${trip?`Trip: ${trip.title}. ${people} traveller(s). `:''}${String(req.body.message||'').slice(0,5000)}`,
    history:[{action:'Website enquiry received',changedBy:'Website',newValue:id}]});
  textGuest({kind:'enquiry',phone:guest.phone,name:guest.name,hotelName:hotel?.name||trip?.title||'BookStayo',hotelId:hotel?.hotelId,tenantId:hotel?`HTL-${String(hotel.hotelId).padStart(3,'0')}`:'',reference:id,bookingId:id});
  res.status(201).json({reference:id,message:'Your enquiry has reached BookStayo. Our team will get in touch.'});
}));
router.use('/website-admin',requireAuth);
router.get('/website-admin/imported',requireSuperadmin,run(async(req,res)=>{
  const kind=String(req.query.kind||'');
  const [records,batches]=await Promise.all([ImportedContent.find(kind?{kind}:{}).select('kind slug title sourceUrl capturedAt reviewNotes').sort({kind:1,title:1}).lean(),MigrationBatch.find().select('batchId source capturedAt importedAt summary').sort({importedAt:-1}).lean()]);
  res.json({records,batches});
}));
router.get('/website-admin/imported/:id',requireSuperadmin,run(async(req,res)=>{
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))throw fail('Invalid source record.');
  const record=await ImportedContent.findById(req.params.id).lean();if(!record)throw fail('Source record not found.',404);res.json(record);
}));
router.patch('/website-admin/imported/:id',requireSuperadmin,run(async(req,res)=>{
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))throw fail('Invalid source record.');
  const reviewNotes=text(req.body.reviewNotes||'','Review notes');
  const saved=await ImportedContent.findByIdAndUpdate(req.params.id,{$set:{reviewNotes}},{returnDocument:'after'}).select('reviewNotes').lean();
  if(!saved)throw fail('Source record not found.',404);res.json(saved);
}));
router.get('/website-admin',requirePermission('hotel_settings.view'),run(async(req,res)=>{
  const scope=resolveHotelScope(req);
  const [hotels,rooms,settings,trips,controls]=await Promise.all([Hotel.find(scope===null?{hotelId:{$ne:null}}:{hotelId:scope}).lean(),inventory(),WebsiteSettings.findOne({key:'main'}).lean(),isSuperadminRole(req.admin.role)?TravelPackage.find().lean():[],RoomControl.find(scope===null?{}:{hotelId:scope}).lean()]);
  res.json({hotels:hotels.map(h=>({hotelId:h.hotelId,name:h.name,address:h.address,taxRate:h.taxRate,checkInTime:h.checkInTime,checkOutTime:h.checkOutTime,site:{...h.site,galleryCategories:h.site?.galleryCategories??h.sourceData?.galleryCategories??[]}})),
    rooms:rooms.filter(r=>scope===null||r.hotelId===scope).map(r=>{const control=controls.find(c=>c.hotelId===r.hotelId&&(c.optionValueId===r.optionValueId||c.roomType===r.type));return {hotelId:r.hotelId,number:r.number,type:r.type,optionValueId:r.optionValueId??typeId(r.type),quantity:control?.totalRooms??r.quantity??1,basePrice:control?.weekdayRate??r.basePrice,weekendRate:control?.weekendRate??r.basePrice,maxOcc:r.maxOcc,images:r.images||[],reviewRequired:r.importReviewPending===true};}),
    ...(isSuperadminRole(req.admin.role)?{content:{...defaultWebsite,...settings?.draft},publishedAt:settings?.publishedAt,trips}:{})});
}));
router.get('/website-admin/destinations',requirePermission('hotel_settings.view'),run(async(req,res)=>{
  const [settings,hotels]=await Promise.all([WebsiteSettings.findOne({key:'main'}).select('draft.destinations published.destinations').lean(),Hotel.find({hotelId:{$ne:null}}).select('site.destination').lean()]);
  res.json({destinations:destinationCatalogue(settings,hotels)});
}));
router.post('/website-admin/destinations',requirePermission('hotel_settings.edit'),run(async(req,res)=>{
  const name=cleanDestinationName(req.body?.name);
  if(!name||name.length>80)throw fail('Enter a destination name.');
  if(!/^[\p{L}\p{M}0-9][\p{L}\p{M}0-9 '&.,-]{0,79}$/u.test(name))throw fail('Use letters and numbers for the destination name.');
  const settings=await WebsiteSettings.findOne({key:'main'}).lean();
  const hotels=await Hotel.find({hotelId:{$ne:null}}).select('site.destination').lean();
  const existing=destinationCatalogue(settings,hotels);
  const match=existing.find(item=>normalizePlace(item)===normalizePlace(name));
  if(match)return res.json({name:match,destinations:existing,created:false});
  const entry=destinationEntry(name);
  const draftList=settings?.draft?.destinations||defaultWebsite.destinations;
  const publishedList=settings?.published?.destinations||draftList;
  const nextDraft=[...draftList,entry];
  const nextPublished=[...publishedList,entry];
  if(!settings){
    await WebsiteSettings.create({key:'main',draft:{...defaultWebsite,destinations:nextDraft},published:{...defaultWebsite,destinations:nextPublished},publishedAt:new Date()});
  }else{
    await WebsiteSettings.updateOne({key:'main'},{$set:{'draft.destinations':nextDraft,'published.destinations':nextPublished,publishedAt:new Date()}});
  }
  await audit(req,'DESTINATION ADDED',name);
  const destinations=[...existing,name].sort((a,b)=>a.localeCompare(b));
  res.status(201).json({name,destinations,created:true});
}));
router.put('/website-admin/content',requireSuperadmin,run(async(req,res)=>{
  const draft=validateWebsite(req.body.content),publish=req.body.publish===true;
  await WebsiteSettings.updateOne({key:'main'},{$set:{draft,...(publish?{published:draft,publishedAt:new Date()}:{})}},{upsert:true});
  await audit(req,publish?'WEBSITE PUBLISHED':'WEBSITE DRAFT SAVED','Website content');res.json({saved:true,published:publish});
}));
router.put('/website-admin/hotels/:id',requirePermission('hotel_settings.edit'),run(async(req,res)=>{
  const hotelId=Number(req.params.id);scoped(req,hotelId);
  const fields=validateProperty(req.body);
  if(!Number.isSafeInteger(hotelId)||hotelId<=0)throw fail('Enter a positive hotel ID.');
  const existing=await Hotel.findOne({'site.slug':fields.site.slug,hotelId:{$ne:hotelId}}).lean();if(existing)throw fail('This property URL is already in use.',409);
  if(!isSuperadminRole(req.admin.role)&&!await Hotel.exists({hotelId}))throw fail('Only the owner can create properties.',403);
  const saved=await withInventoryLock(hotelId,async()=>{
    if(fields.site.published&&fields.site.allowPayAtProperty){
      const ready=(await inventory()).filter(r=>Number(r.hotelId)===hotelId&&r.quantity>0&&Number(r.basePrice)>0);
      if(!ready.length) fields.site.allowPayAtProperty=false;
      else await Room.updateMany({hotelId,type:{$in:ready.map(r=>r.type)},retired:{$ne:true}},{$set:{'sourceData.importReviewPending':false}});
    }
    // Whitelist public fields only. Banking, SMTP, staff and invoice settings are untouched.
    return Hotel.findOneAndUpdate({hotelId},{$set:fields,$setOnInsert:{hotelId,tenantId:`HTL-${String(hotelId).padStart(3,'0')}`}},{upsert:true,returnDocument:'after'}).lean();
  });
  await audit(req,'WEBSITE PROPERTY UPDATED',fields.name,hotelId);res.json({hotelId:saved.hotelId,site:saved.site});
}));
router.patch('/website-admin/hotels/:id/visibility',requirePermission('hotel_settings.edit'),run(async(req,res)=>{
  const hotelId=Number(req.params.id);scoped(req,hotelId);
  if(!Number.isSafeInteger(hotelId)||hotelId<=0)throw fail('Choose a valid hotel.');
  if(typeof req.body.published!=='boolean')throw fail('Choose active or inactive.');
  const saved=await withInventoryLock(hotelId,async()=>{
    const hotel=await Hotel.findOne({hotelId}).lean();
    if(!hotel)throw fail('This hotel was not found.',404);
    const published=req.body.published===true;
    const set={'site.published':published};
    if(published&&!String(hotel.site?.cover||'').trim())set['site.cover']=destinationImage(hotel.site?.destination||'');
    return Hotel.findOneAndUpdate({hotelId},{$set:set},{returnDocument:'after'}).lean();
  });
  await audit(req,saved.site?.published?'HOTEL SHOWN ON WEBSITE':'HOTEL HIDDEN FROM WEBSITE',saved.name,hotelId);
  res.json({hotelId:saved.hotelId,published:saved.site?.published===true,cover:saved.site?.cover||''});
}));
router.put('/website-admin/hotels/:id/room-types/:typeId',requirePermission('rooms.edit'),run(async(req,res)=>{
  const hotelId=Number(req.params.id);scoped(req,hotelId);
  if(!await Hotel.exists({hotelId}))throw fail('Save the property first.');
  const optionValueId=Number(req.params.typeId),name=text(req.body.name,'Room type',100),price=Number(req.body.price),quantity=Number(req.body.quantity),maxOcc=Number(req.body.maxOcc);
  if(!Number.isSafeInteger(optionValueId)||optionValueId<=0||!name||!Number.isFinite(price)||price<=0||!Number.isInteger(quantity)||quantity<0||quantity>300||!Number.isInteger(maxOcc)||maxOcc<1||maxOcc>20)throw fail('Add a room name, positive rate, 0–300 rooms and 1–20 guests per room.');
  const images=list(req.body.images||[],'Room images').map(image);
  await withInventoryLock(hotelId,async()=>{
    const previous=(await inventory()).find(r=>r.hotelId===hotelId&&r.optionValueId===optionValueId);
    const previousName=previous?.type;
    if(previousName && previousName!==name && await Booking.exists({hotelId,roomType:previousName,status:{$nin:['CANCELLED','CHECKED OUT','NO SHOW']}}))throw fail('Room types with active reservations cannot be renamed.');
    const active=await Booking.find({hotelId,roomType:previousName||name,status:{$nin:['CANCELLED','CHECKED OUT','NO SHOW']}}).lean();
    if(peakOccupancy(active)>quantity)throw fail('Existing reservations require more rooms than this quantity.');
    if(!previous && await Room.exists({hotelId,type:name,retired:{$ne:true}}))throw fail('That room type already exists. Edit it instead.');
    if(previousName && previousName!==name)await Room.updateMany({hotelId,type:previousName},{$set:{type:name}});
    if(previous) {
      // Preserve existing physical-room records, occupancy and housekeeping state.
      const members=await Room.find({hotelId,type:name,retired:{$ne:true}}).sort({number:1});
      if(members.length===1)await Room.updateOne({_id:members[0]._id},{$set:{type:name,optionValueId,basePrice:price,quantity,maxOcc,images,'sourceData.importReviewPending':false}});
      else await Room.updateMany({hotelId,type:name,retired:{$ne:true}},{$set:{optionValueId,basePrice:price,maxOcc,images,'sourceData.importReviewPending':false}});
    } else await Room.create({hotelId,hotelName:(await Hotel.findOne({hotelId}).lean()).name,number:`H${hotelId}-R${optionValueId}`,type:name,optionValueId,basePrice:price,quantity,maxOcc,images,status:'Available'});
    // CRM rate overrides remain authoritative and visible in this editor; explicitly update them together.
    const stockChanged=!previous||quantity!==previous.quantity;
    const stockFields=stockChanged?{totalRooms:quantity,availableRooms:Math.max(0,quantity-(previous?.blocked||0)),blockedRooms:Math.min(quantity,previous?.blocked||0),soldOut:quantity===0||Boolean(previous?.soldOutManual)}:{};
    await RoomControl.updateOne({hotelId,roomType:previousName||name},{$set:{roomType:name,optionValueId,weekdayRate:price,weekendRate:Number(req.body.weekendRate)||price,...stockFields},...(stockChanged?{$unset:{inventorySetAt:1}}:{})},{upsert:true});
  });
  await audit(req,'ROOM TYPE UPDATED',name,hotelId);res.json({saved:true});
}));
const openStay={status:{$nin:['CANCELLED','CHECKED OUT','NO SHOW']}};
router.delete('/website-admin/hotels/:id',requirePermission('hotel_settings.edit'),run(async(req,res)=>{
  const hotelId=Number(req.params.id);scoped(req,hotelId);
  if(!Number.isSafeInteger(hotelId)||hotelId<=0)throw fail('Choose a valid hotel.');
  const hotel=await Hotel.findOne({hotelId}).lean();
  if(!hotel)throw fail('This hotel was not found.',404);
  if(await Booking.exists({hotelId,...openStay}))throw fail('This hotel has a current reservation. Cancel or check those stays out before deleting it.');
  await withInventoryLock(hotelId,async()=>{
    await Room.deleteMany({hotelId});
    await RoomControl.deleteMany({hotelId});
    await Hotel.deleteOne({hotelId});
  });
  await audit(req,'HOTEL DELETED',hotel.name,hotelId);res.json({deleted:true});
}));
router.delete('/website-admin/hotels/:id/room-types/:typeId',requirePermission('rooms.edit'),run(async(req,res)=>{
  const hotelId=Number(req.params.id);scoped(req,hotelId);
  const optionValueId=Number(req.params.typeId);
  if(!Number.isSafeInteger(optionValueId)||optionValueId<=0)throw fail('Choose a valid room.');
  const listed=(await inventory()).find(r=>Number(r.hotelId)===hotelId&&Number(r.optionValueId)===optionValueId);
  const room=listed||await Room.findOne({hotelId,optionValueId,retired:{$ne:true}}).lean();
  if(!room)throw fail('This room was not found.',404);
  const roomType=room.type;
  if(await Booking.exists({hotelId,roomType,...openStay}))throw fail('This room has a current reservation. Cancel or check those stays out before deleting it.');
  await withInventoryLock(hotelId,async()=>{
    await Room.deleteMany({hotelId,$or:[{optionValueId},{type:roomType}]});
    await RoomControl.deleteMany({hotelId,$or:[{optionValueId},{roomType}]});
  });
  await audit(req,'ROOM TYPE DELETED',roomType,hotelId);res.json({deleted:true});
}));
router.put('/website-admin/trips/:slug',requireSuperadmin,run(async(req,res)=>{
  const trip=validatePackage(req.body);if(trip.slug!==req.params.slug)throw fail('Trip URL cannot be changed.');
  const result=await TravelPackage.findOneAndUpdate({slug:trip.slug},{$set:trip},{upsert:true,returnDocument:'after'}).lean();
  await audit(req,'TRIP UPDATED',trip.title);res.json(result);
}));
export default router;
