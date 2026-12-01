import { randomUUID } from 'node:crypto';
import { Booking, Guest, Invoice, Hotel, Notification, AuditLog } from '../models/index.js';
import { inventory, stayWindow, withInventoryLock, fail } from './localInventory.js';
import { todayISO } from './bookstayoMappers.js';
export function guestDetails(body) {
  const name=String(body.name||'').trim(), email=String(body.email||'').trim().toLowerCase(),phone=String(body.phone||'').trim();
  if(!name||name.length>150||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||!/^[+\d\s()-]{7,25}$/.test(phone))throw fail('Enter your name, a valid email and phone number.');
  return {name,email,phone};
}
export async function publicQuote(body) {
  const hotel=await Hotel.findOne({'site.slug':String(body.slug),'site.published':true}).lean();
  if(!hotel)throw fail('This property is not available.',404);
  const dates=stayWindow(body);
  if(dates.checkin<todayISO())throw fail('Check-in cannot be in the past.');
  const quantity=Number(body.rooms),adults=Number(body.adults),children=Number(body.children||0);
  if(!Number.isInteger(quantity)||quantity<1||quantity>6||!Number.isInteger(adults)||adults<quantity||adults>30||!Number.isInteger(children)||children<0||children>20)throw fail('Choose 1–6 rooms and valid guest counts, with at least one adult per room.');
  const selected=(await inventory(dates)).find(r=>Number(r.hotelId)===hotel.hotelId && Number(r.optionValueId)===Number(body.roomTypeId));
  if(!selected||selected.available<quantity)throw fail('The selected room type is no longer available for these dates.',409);
  if(!(selected.staySubtotal>0))throw fail('This room does not have a published price. Contact the property for a quote.',409);
  if(adults+children>quantity*selected.maxOcc)throw fail('The selected room type does not accommodate this many guests.');
  const nights=(Date.parse(dates.checkout)-Date.parse(dates.checkin))/86400000;
  const subtotal=Math.round(selected.staySubtotal*quantity),tax=Math.round(subtotal*(hotel.taxRate||0)/100);
  return {hotel,selected,dates,quantity,adults,children,nights,subtotal,tax,total:subtotal+tax};
}
export function quoteView(q) {
  return {hotelId:q.hotel.hotelId,property:q.hotel.name,slug:q.hotel.site.slug,roomType:q.selected.type,roomTypeId:q.selected.optionValueId,
    checkin:q.dates.checkin,checkout:q.dates.checkout,checkInTime:q.hotel.checkInTime,checkOutTime:q.hotel.checkOutTime,
    rooms:q.quantity,adults:q.adults,children:q.children,nights:q.nights,subtotal:q.subtotal,tax:q.tax,taxRate:q.hotel.taxRate,total:q.total,
    policies:q.hotel.site.policies,payAtProperty:q.hotel.site.allowPayAtProperty===true};
}
export async function reserveWebsite(body) {
  const guest=guestDetails(body);
  const key=String(body.requestKey||'');
  if(!/^[a-f0-9-]{36}$/i.test(key))throw fail('Refresh checkout and try again.');
  const existingView=async()=>{
    const existing=await Booking.findOne({websiteRequestKey:key,email:guest.email}).lean();
    return existing?{reference:existing.id,property:existing.hotelName,roomType:existing.roomType,rooms:existing.quantity,
      checkin:existing.checkIn,checkout:existing.checkOut,checkInTime:existing.checkInTime,checkOutTime:existing.checkOutTime,
      status:existing.status,paymentStatus:existing.paymentStatus,total:existing.amount,amountDue:existing.balance}:null;
  };
  const already=await existingView();if(already)return already;
  const initial=await publicQuote(body);
  return withInventoryLock(initial.hotel.hotelId,async()=>{
    const duplicate=await existingView();if(duplicate)return duplicate;
    const q=await publicQuote(body);
    if(!q.hotel.site.allowPayAtProperty)throw fail('This property accepts enquiries only. Please contact the team to book.',409);
    if(Number(body.acceptedTotal)!==q.total)throw fail('The price changed. Review the updated quote before reserving.',409);
    if(body.acceptPolicies!==true)throw fail('Accept the property and booking terms before reserving.');
    const id=`WEB-${randomUUID()}`;
    const guestId=`G-${randomUUID()}`, invoiceId=`INV-${randomUUID()}`;
    let booking;
    try {
      booking=await Booking.create({id,websiteRequestKey:key,guest:guest.name,guestId,email:guest.email,phone:guest.phone,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,
        tenantId:`HTL-${String(q.hotel.hotelId).padStart(3,'0')}`,roomNumber:q.selected.number,roomType:q.selected.type,optionValueId:q.selected.optionValueId,
        quantity:q.quantity,adults:q.adults,children:q.children,checkIn:q.dates.checkin,checkOut:q.dates.checkout,nights:q.nights,
        checkInTime:q.hotel.checkInTime,checkOutTime:q.hotel.checkOutTime,source:'BookStayo Website',origin:'local',status:'EXPECTED',
        paymentStatus:'PENDING',amount:q.total,paidAmount:0,balance:q.total,specialRequests:String(body.message||'').slice(0,3000),assignedStaff:'',createdDate:todayISO()});
      await Invoice.create({id:invoiceId,bookingId:id,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,tenantId:booking.tenantId,
        guestName:guest.name,guestEmail:guest.email,guestPhone:guest.phone,roomNumber:q.selected.number,roomType:q.selected.type,
        checkIn:q.dates.checkin,checkOut:q.dates.checkout,subtotal:q.subtotal,taxRate:q.hotel.taxRate,tax:q.tax,total:q.total,paidAmount:0,balance:q.total,
        paymentMethod:'Pay at property',status:'Unpaid',terms:q.hotel.site.policies,
        items:[{desc:`${q.selected.type} · ${q.quantity} room(s) · ${q.nights} night(s)`,qty:q.quantity*q.nights,rate:q.subtotal/(q.quantity*q.nights),amount:q.subtotal}]});
    } catch(error) {
      if(booking)await Booking.deleteOne({id});
      await Invoice.deleteOne({id:invoiceId});
      throw error;
    }
    // The reservation and invoice are durable before optional CRM side effects.
    await Promise.allSettled([
      Guest.create({id:guestId,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,name:guest.name,email:guest.email,phone:guest.phone,totalStays:0,totalSpent:0}),
      Notification.create({id:randomUUID(),hotelId:q.hotel.hotelId,hotelName:q.hotel.name,category:'Bookings',title:'New website reservation',desc:`${guest.name} · ${q.hotel.name} · ${q.quantity} room(s)`,unread:true}),
      AuditLog.create({id:randomUUID(),hotelId:q.hotel.hotelId,user:'BookStayo Website',action:'WEBSITE RESERVATION',target:id})
    ]);
    return {reference:id,...quoteView(q),status:'EXPECTED',paymentStatus:'PENDING',amountDue:q.total};
  });
}
