import { randomUUID } from 'node:crypto';
import { Hotel, Room, Booking, InventoryLock, Payment } from '../models/index.js';
import { applyControlToRoom, findControl, eachNight, stayRate } from './roomControls.js';
import { RoomControl } from '../models/index.js';
import { todayISO } from './bookstayoMappers.js';
export const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
export function stayWindow(input = {}) {
  const checkin = String(input.checkin || todayISO());
  const checkout = String(input.checkout || new Date(Date.parse(checkin) + 86400000).toISOString().slice(0, 10));
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!valid(checkin) || !valid(checkout) || checkout <= checkin || (Date.parse(checkout) - Date.parse(checkin)) / 86400000 > 60) throw fail('Choose valid dates for a stay of 1–60 nights.');
  return { checkin, checkout };
}
export function typeId(name) {
  let hash = 2166136261;
  for (const c of String(name)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return (hash >>> 0) || 1;
}
const holdStillOpen = booking => booking.paymentStatus === 'PENDING' && booking.holdExpiresAt && new Date(booking.holdExpiresAt).getTime() > Date.now();
const holdLapsed = booking => booking.paymentStatus === 'PENDING' && booking.holdExpiresAt && !holdStillOpen(booking);
export async function releaseExpiredHolds() {
  const stale = await Booking.find({ source: 'BookStayo Website', paymentStatus: 'PENDING', holdExpiresAt: { $lte: new Date() } }).select('id').lean();
  if (!stale.length) return 0;
  const ids = stale.map(row => row.id);
  await Booking.updateMany({ id: { $in: ids }, paymentStatus: 'PENDING' }, { $set: { status: 'CANCELLED', paymentStatus: 'FAILED' }, $unset: { websiteRequestKey: 1, holdExpiresAt: 1 } });
  await Payment.updateMany({ bookingId: { $in: ids }, status: 'created' }, { $set: { status: 'failed' } });
  return ids.length;
}
export function shapeInventory(hotels, rawRooms, controls, bookings, dates) {
  const window = stayWindow(dates);
  const output = [];
  for (const hotel of hotels) {
    const groups = new Map();
    for (const room of rawRooms.filter(r => Number(r.hotelId) === Number(hotel.hotelId) && !r.retired)) {
      const group = groups.get(room.type) || []; group.push(room); groups.set(room.type, group);
    }
    for (const [type, members] of groups) {
      const optionValueId = members[0].optionValueId ?? typeId(type);
      const control = findControl(controls, hotel.hotelId, optionValueId, type);
      const quantity = members.reduce((n,r) => n + (r.quantity ?? 1), 0);
      const relevant = bookings.filter(b => Number(b.hotelId) === Number(hotel.hotelId) && !['CANCELLED','CHECKED OUT','NO SHOW'].includes(b.status) && !holdLapsed(b)
        && (b.roomType === type || members.some(r=>r.number === b.roomNumber)) && b.checkIn < window.checkout && b.checkOut > window.checkin);
      // A dirty or cleaning room stays on sale. Maintenance, a manual block, or a guest still in house is what removes a unit.
      const blocked = members.reduce((n, r) => {
        const qty = r.quantity ?? 1;
        if (['Blocked', 'Maintenance'].includes(r.status)) return n + qty;
        const turnsOver = r.currentOccupant?.checkOut && r.currentOccupant.checkOut <= window.checkin;
        const covered = relevant.some((b) => b.roomNumber === r.number || b.roomType === type);
        if (r.status === 'Occupied' && !covered && !turnsOver) return n + qty;
        return n;
      }, 0);
      // Compute peak occupied inventory per night, so successive reservations don't add together.
      const peak = Math.max(0, ...eachNight(window.checkin, window.checkout).map(n => relevant.filter(b => b.checkIn <= n.date && n.date < b.checkOut && (!control?.inventorySetAt || new Date(b.createdAt) > new Date(control.inventorySetAt))).reduce((sum,b)=>sum+Math.max(1,Number(b.quantity)||1),0)));
      const shaped = applyControlToRoom({ ...members[0], number:`H${hotel.hotelId}-R${optionValueId}`, hotelId:hotel.hotelId,
        hotelName:hotel.name, tenantId:`HTL-${String(hotel.hotelId).padStart(3,'0')}`, type, optionValueId,
        quantity, blocked, available:Math.max(0,quantity-blocked), status:'Available', tax:hotel.taxRate }, control,
        {checkIn:window.checkin,checkOut:window.checkout}, []);
      shaped.blocked=Math.max(shaped.blocked||0,blocked);
      shaped.available = Math.max(0,Math.min(shaped.available,shaped.quantity-shaped.blocked)-peak);
      shaped.capacityVerified=members.every(r=>!r.sourceData?.importReviewPending || r.sourceData?.capacityVerified===true);
      shaped.importReviewPending=members.every(r=>r.sourceData?.importReviewPending===true);
      shaped.booked = Math.max(0,shaped.quantity-shaped.available-(shaped.blocked||0));
      shaped.openAvailable = shaped.available;
      shaped.status = shaped.available ? 'Available' : 'Sold Out'; shaped.soldOut = shaped.available === 0;
      shaped.taxRate = hotel.taxRate ?? 12;
      const priced = stayRate(control?.weekdayRate, control?.weekendRate, members[0].basePrice,window.checkin,window.checkout);
      const discount=Math.min(99.99,Math.max(0,Number(control?.discountPercent)||0));
      shaped.discountPercent=discount;
      shaped.nightlyBeforeDiscount=priced.nightly;
      shaped.stayBeforeDiscount=priced.total??members[0].basePrice*eachNight(window.checkin,window.checkout).length;
      shaped.basePrice = Math.round(priced.nightly*(1-discount/100)*100)/100;
      shaped.staySubtotal = Math.round(shaped.stayBeforeDiscount*(1-discount/100)*100)/100;
      shaped.taxAmount = Math.round(shaped.basePrice * shaped.taxRate / 100);
      shaped.totalPrice = shaped.basePrice + shaped.taxAmount; shaped.priceWithTax=shaped.totalPrice;
      shaped.memberNumbers = members.map(r=>r.number);
      const stayFor = (resId) => bookings.find((stay) => stay.id === resId);
      if (shaped.currentOccupant?.resId) {
        const stay = stayFor(shaped.currentOccupant.resId);
        if (stay?.code) shaped.currentOccupant = { ...shaped.currentOccupant, code: stay.code };
      }
      if (shaped.nextStay?.resId) {
        const stay = stayFor(shaped.nextStay.resId);
        if (stay?.code) shaped.nextStay = { ...shaped.nextStay, code: stay.code };
      }
      const caps = members.map((r) => Number(r.maxOcc) || 0);
      // The old site's room radio stored data-max-guests="1" on every type, including chalets.
      const scrapedSingleGuest = caps.every((n) => n === 1) && members.every((r) => String(r.sourceData?.quickFacts?.['data-max-guests'] ?? '') === '1');
      shaped.maxOcc = scrapedSingleGuest ? null : Math.min(...caps.map((n) => n || 2));
      output.push(shaped);
    }
  }
  return output;
}
export function peakOccupancy(bookings) {
  const events=new Map();for(const b of bookings){const quantity=Math.max(1,Number(b.quantity)||1);events.set(b.checkIn,(events.get(b.checkIn)||0)+quantity);events.set(b.checkOut,(events.get(b.checkOut)||0)-quantity);}
  let count=0,peak=0;for(const [,delta] of [...events].sort(([a],[b])=>a.localeCompare(b))){count+=delta;peak=Math.max(peak,count);}return peak;
}
export async function inventory(dates = {}) {
  const window = stayWindow(dates);
  await releaseExpiredHolds();
  const [hotels, rooms, controls, bookings] = await Promise.all([
    Hotel.find({hotelId:{$ne:null}}).lean(), Room.find({retired:{$ne:true}}).lean(), RoomControl.find().lean(),
    Booking.find({status:{$nin:['CANCELLED','CHECKED OUT','NO SHOW']},checkIn:{$lt:window.checkout},checkOut:{$gt:window.checkin}}).lean()
  ]);
  return shapeInventory(hotels,rooms,controls,bookings,window);
}
export async function localHotels(dates = {}) {
  const [hotels, rooms] = await Promise.all([Hotel.find({hotelId:{$ne:null}}).sort({hotelId:1}).lean(),inventory(dates)]);
  // Explicit projection: never expose banking, SMTP secrets or private finance settings.
  return hotels.map(h=>({id:h.hotelId,hotelId:h.hotelId,tenantId:h.tenantId,name:h.name,address:h.address,phone:h.phone,email:h.email,gstin:h.gstin||'',
    taxRate:h.taxRate,checkInTime:h.checkInTime,checkOutTime:h.checkOutTime,slug:h.site?.slug||`hotel-${h.hotelId}`,
    city:h.site?.destination||'',listedTotalRooms:Number(h.sourceData?.listedTotalRooms)>0?Number(h.sourceData.listedTotalRooms):null,active:h.site?.published===true,site:h.site||{},gallery:h.site?.gallery?.length?h.site.gallery:[h.site?.cover].filter(Boolean),
    galleryCategories:(h.site?.galleryCategories??h.sourceData?.galleryCategories??[]).map(g=>({name:g.name,images:g.images})),
    roomTypes:rooms.filter(r=>r.hotelId===h.hotelId).map(r=>({...r,name:r.type,price:r.basePrice,images:r.images?.length?r.images:[h.site?.cover].filter(Boolean)}))}));
}
export async function withInventoryLock(hotelId, action) {
  if (!Number.isSafeInteger(Number(hotelId)) || Number(hotelId)<=0) throw fail('Choose a valid hotel.');
  const owner=randomUUID(); const key=`hotel:${hotelId}`; const deadline=Date.now()+5000;
  while(true) {
    try {
      const row=await InventoryLock.findOneAndUpdate({_id:key,$or:[{until:{$lt:new Date()}},{owner}]},{$set:{owner,until:new Date(Date.now()+60000)}},{upsert:true,returnDocument:'after'});
      if(row?.owner===owner) break;
    } catch(error) { if(error.code!==11000) throw error; }
    if(Date.now()>deadline) throw fail('Another booking is being processed. Please try again.',409);
    await new Promise(resolve=>setTimeout(resolve,80));
  }
  const heartbeat=setInterval(()=>InventoryLock.updateOne({_id:key,owner},{$set:{until:new Date(Date.now()+60000)}}).catch(()=>{}),15000);
  try {return await action();} finally {clearInterval(heartbeat);await InventoryLock.deleteOne({_id:key,owner});}
}
