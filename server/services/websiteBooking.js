import { randomUUID } from 'node:crypto';
import { Booking, Guest, Invoice, Hotel, Notification, AuditLog, Payment } from '../models/index.js';
import { inventory, stayWindow, withInventoryLock, fail } from './localInventory.js';
import { todayISO } from './bookstayoMappers.js';
import { createRazorpayOrder, verifyPaymentSignature } from './razorpayService.js';
import { sendBookingConfirmationEmail } from './emailService.js';
import { createBookingRecord, findBookingByReference, publicBookingId } from './bookingCode.js';
import { textGuest } from './msg91.js';
import { ENV } from '../config/env.js';
export function guestDetails(body, { address = false } = {}) {
  const name=String(body.name||'').trim(), email=String(body.email||'').trim().toLowerCase(),phone=String(body.phone||'').trim();
  if(!name||name.length>150||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||!/^[+\d\s()-]{7,25}$/.test(phone))throw fail('Enter your name, a valid email and phone number.');
  const details={name,email,phone};
  if(address){
    details.address=String(body.address||'').trim();
    if(details.address.length<5||details.address.length>500)throw fail('Enter the address for your confirmation and invoice.');
  }
  return details;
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
    return existing?{reference:publicBookingId(existing),property:existing.hotelName,roomType:existing.roomType,rooms:existing.quantity,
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
    const guestId=`G-${randomUUID()}`, invoiceId=`INV-${randomUUID()}`;
    let booking;
    let id;
    try {
      booking=await createBookingRecord({websiteRequestKey:key,guest:guest.name,guestId,email:guest.email,phone:guest.phone,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,
        tenantId:`HTL-${String(q.hotel.hotelId).padStart(3,'0')}`,roomNumber:q.selected.number,roomType:q.selected.type,optionValueId:q.selected.optionValueId,
        quantity:q.quantity,adults:q.adults,children:q.children,checkIn:q.dates.checkin,checkOut:q.dates.checkout,nights:q.nights,
        checkInTime:q.hotel.checkInTime,checkOutTime:q.hotel.checkOutTime,source:'BookStayo Website',origin:'local',status:'EXPECTED',
        paymentStatus:'PENDING',amount:q.total,paidAmount:0,balance:q.total,specialRequests:String(body.message||'').slice(0,3000),assignedStaff:'',createdDate:todayISO()});
      id=booking.id;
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
    textGuest({kind:'booking',phone:guest.phone,name:guest.name,hotelName:q.hotel.name,hotelId:q.hotel.hotelId,tenantId:booking.tenantId,bookingId:id,reference:id,checkIn:q.dates.checkin,checkOut:q.dates.checkout,room:q.selected.type,amount:q.total});
    return {reference:publicBookingId(booking),...quoteView(q),status:'EXPECTED',paymentStatus:'PENDING',amountDue:q.total};
  });
}

const HOLD_MS = 20 * 60 * 1000;
function paymentView(booking, payment, order) {
  return {reference:publicBookingId(booking),property:booking.hotelName,roomType:booking.roomType,rooms:booking.quantity,
    checkin:booking.checkIn,checkout:booking.checkOut,checkInTime:booking.checkInTime,checkOutTime:booking.checkOutTime,
    status:booking.status,paymentStatus:booking.paymentStatus,total:booking.amount,amountDue:booking.balance,
    orderId:payment?.razorpayOrderId||order?.id||'',keyId:ENV.RAZORPAY_KEY_ID||'',
    amount:order?.amount||Math.round(Number(booking.amount)*100),currency:order?.currency||payment?.currency||'INR',
    simulated:Boolean(order?.isSimulated),guestName:booking.guest,guestEmail:booking.email,guestPhone:booking.phone};
}

async function createHeldBooking(q, guest, key, message) {
  const guestId=`G-${randomUUID()}`, invoiceId=`INV-${randomUUID()}`;
  const booking=await createBookingRecord({websiteRequestKey:key,guest:guest.name,guestId,email:guest.email,phone:guest.phone,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,
    tenantId:`HTL-${String(q.hotel.hotelId).padStart(3,'0')}`,roomNumber:q.selected.number,roomType:q.selected.type,optionValueId:q.selected.optionValueId,
    quantity:q.quantity,adults:q.adults,children:q.children,checkIn:q.dates.checkin,checkOut:q.dates.checkout,nights:q.nights,
    checkInTime:q.hotel.checkInTime,checkOutTime:q.hotel.checkOutTime,source:'BookStayo Website',origin:'local',status:'EXPECTED',
    paymentStatus:'PENDING',amount:q.total,paidAmount:0,balance:q.total,specialRequests:String(message||'').slice(0,3000),assignedStaff:'',createdDate:todayISO(),holdExpiresAt:new Date(Date.now()+HOLD_MS)});
  const id=booking.id;
  const invoice=await Invoice.create({id:invoiceId,bookingId:id,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,tenantId:booking.tenantId,
    guestName:guest.name,guestEmail:guest.email,guestPhone:guest.phone,guestAddress:guest.address||'',roomNumber:q.selected.number,roomType:q.selected.type,
    checkIn:q.dates.checkin,checkOut:q.dates.checkout,subtotal:q.subtotal,taxRate:q.hotel.taxRate,tax:q.tax,total:q.total,paidAmount:0,balance:q.total,
    paymentMethod:'Razorpay',status:'Unpaid',terms:q.hotel.site.policies,
    items:[{desc:`${q.selected.type} · ${q.quantity} room(s) · ${q.nights} night(s)`,qty:q.quantity*q.nights,rate:q.subtotal/(q.quantity*q.nights),amount:q.subtotal}]});
  await Promise.allSettled([
    Guest.create({id:guestId,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,name:guest.name,email:guest.email,phone:guest.phone,address:guest.address||'',totalStays:0,totalSpent:0}),
    Notification.create({id:randomUUID(),hotelId:q.hotel.hotelId,hotelName:q.hotel.name,category:'Bookings',title:'Website booking started',desc:`${guest.name} · ${q.hotel.name} · ${q.quantity} room(s)`,unread:true}),
    AuditLog.create({id:randomUUID(),hotelId:q.hotel.hotelId,user:'BookStayo Website',action:'WEBSITE BOOKING',target:id})
  ]);
  return {booking,invoice};
}

export async function startWebsitePayment(body) {
  const guest=guestDetails(body,{address:true});
  const key=String(body.requestKey||'');
  if(!/^[a-f0-9-]{36}$/i.test(key))throw fail('Refresh checkout and try again.');
  if(body.acceptPolicies!==true)throw fail('Accept the property and booking terms before reserving.');
  const release=async booking=>{if(!booking||booking.paymentStatus==='PAID')return;await Booking.updateOne({_id:booking._id,paymentStatus:'PENDING'},{$set:{status:'CANCELLED',paymentStatus:'FAILED'},$unset:{websiteRequestKey:1,holdExpiresAt:1}});await Payment.updateMany({bookingId:booking.id,status:'created'},{$set:{status:'failed'}});};
  const existing=await Booking.findOne({websiteRequestKey:key,email:guest.email});
  if(existing?.paymentStatus==='PAID')return paymentView(existing);
  const sameRequest=existing&&existing.checkIn===String(body.checkin)&&existing.checkOut===String(body.checkout)&&Number(existing.optionValueId)===Number(body.roomTypeId)&&existing.quantity===Number(body.rooms)&&Number(body.acceptedTotal)===existing.amount;
  if(existing?.paymentStatus==='PENDING'&&sameRequest&&existing.holdExpiresAt&&new Date(existing.holdExpiresAt)>new Date()){
    const payment=await Payment.findOne({bookingId:existing.id,status:'created'});
    if(payment)return paymentView(existing,payment);
  }
  if(existing?.paymentStatus==='PENDING')await withInventoryLock(existing.hotelId,async()=>release(existing));
  const initial=await publicQuote(body);
  const sameStay=booking=>booking&&booking.checkIn===initial.dates.checkin&&booking.checkOut===initial.dates.checkout&&Number(booking.optionValueId)===Number(initial.selected.optionValueId)&&booking.quantity===initial.quantity&&booking.amount===initial.total;
  return withInventoryLock(initial.hotel.hotelId,async()=>{
    const duplicate=await Booking.findOne({websiteRequestKey:key,email:guest.email});
    if(duplicate?.paymentStatus==='PAID')return paymentView(duplicate);
    if(duplicate?.paymentStatus==='PENDING'&&sameStay(duplicate)&&new Date(duplicate.holdExpiresAt)>new Date()){
      const payment=await Payment.findOne({bookingId:duplicate.id,status:'created'});
      if(payment)return paymentView(duplicate,payment);
    }
    if(duplicate?.paymentStatus==='PENDING')await release(duplicate);
    const q=await publicQuote(body);
    if(Number(body.acceptedTotal)!==q.total)throw fail('The price changed. Review the updated total before paying.',409);
    const {booking,invoice}=await createHeldBooking(q,guest,key,body.message);
    const discardHold=()=>Promise.all([
      Booking.deleteOne({id:booking.id}),Invoice.deleteOne({id:invoice.id}),Guest.deleteOne({id:booking.guestId}),Notification.deleteMany({target:booking.id})
    ]);
    try {
      const order=await createRazorpayOrder({amount:q.total,currency:'INR',receipt:booking.id.replace(/[^a-zA-Z0-9_]/g,'').slice(0,40),notes:{bookingId:booking.id,invoiceId:invoice.id,guestName:guest.name}});
      if(order.isSimulated||String(order.id||'').startsWith('order_test_')){
        await discardHold();
        throw fail('Razorpay rejected the payment keys, so this stay was not booked.');
      }
      const payment=await Payment.create({id:`PAY-${randomUUID()}`,hotelId:q.hotel.hotelId,hotelName:q.hotel.name,tenantId:booking.tenantId,
        razorpayOrderId:order.id,bookingId:booking.id,invoiceId:invoice.id,guestName:guest.name,guestEmail:guest.email,guestPhone:guest.phone,
        amount:q.total,amountInPaise:order.amount,currency:order.currency||'INR',status:'created',method:'razorpay',receipt:order.receipt||booking.id,
        notes:{address:guest.address}});
      return paymentView(booking,payment,order);
    } catch(error) {
      await discardHold();
      const description=String(error?.error?.description||error?.message||'');
      if(/access denied|authentication failed/i.test(description))throw fail('Razorpay rejected the payment keys, so this stay was not booked.');
      throw error.statusCode?error:fail(description||'Payment could not be started.');
    }
  });
}

export async function confirmWebsitePayment(body) {
  const razorpay_order_id=String(body.razorpay_order_id||''),razorpay_payment_id=String(body.razorpay_payment_id||''),razorpay_signature=String(body.razorpay_signature||'');
  if(!verifyPaymentSignature({razorpay_order_id,razorpay_payment_id,razorpay_signature}))throw fail('Payment could not be verified.',400);
  const payment=await Payment.findOne({razorpayOrderId:razorpay_order_id});
  if(!payment)throw fail('This payment order was not found.',404);
  const booking=await Booking.findOne({id:payment.bookingId,source:'BookStayo Website'});
  if(!booking)throw fail('This booking was not found.',404);
  if(booking.status==='CANCELLED'&&booking.paymentStatus!=='PAID')throw fail('This room hold ended before payment finished. Check the dates and book again.',409);
  if(booking.paymentStatus!=='PAID'){
    payment.razorpayPaymentId=razorpay_payment_id;
    payment.razorpaySignature=razorpay_signature;
    payment.status='captured';
    payment.verifiedAt=new Date();
    await payment.save();
    booking.paymentStatus='PAID';
    booking.paidAmount=booking.amount;
    booking.balance=0;
    booking.holdExpiresAt=undefined;
    await booking.save();
    const invoice=await Invoice.findOne({bookingId:booking.id});
    if(invoice){
      invoice.paidAmount=invoice.total;
      invoice.balance=0;
      invoice.status='Paid';
      invoice.paymentMethod='Razorpay';
      await invoice.save();
      const hotel=await Hotel.findOne({hotelId:booking.hotelId}).select('smtp').lean();
      sendBookingConfirmationEmail({booking,invoice,customConfig:hotel?.smtp?.user?hotel.smtp:null}).catch(error=>console.error('Booking confirmation email failed:',error.message));
    }
    textGuest({kind:'booking',phone:booking.phone,name:booking.guest,hotelName:booking.hotelName,hotelId:booking.hotelId,tenantId:booking.tenantId,bookingId:booking.id,invoiceId:invoice?.id||'',reference:publicBookingId(booking),checkIn:booking.checkIn,checkOut:booking.checkOut,room:booking.roomType,amount:booking.amount});
    Guest.updateOne({id:booking.guestId},{$inc:{totalStays:1,totalSpent:booking.amount}}).catch(()=>{});
  }
  return paymentView(booking,payment);
}

export async function cancelWebsitePayment(body) {
  const reference=String(body.reference||'').trim(),email=String(body.email||'').trim().toLowerCase();
  const booking=await findBookingByReference(reference,{email,source:'BookStayo Website',paymentStatus:'PENDING'});
  if(!booking)return {released:false};
  return withInventoryLock(booking.hotelId,async()=>{
    const current=await Booking.findOne({_id:booking._id,paymentStatus:'PENDING'});
    if(!current)return {released:false};
    await Booking.updateOne({_id:current._id,paymentStatus:'PENDING'},{$set:{status:'CANCELLED',paymentStatus:'FAILED'},$unset:{websiteRequestKey:1,holdExpiresAt:1}});
    await Payment.updateMany({bookingId:current.id,status:'created'},{$set:{status:'failed'}});
    return {released:true,reference:publicBookingId(current)};
  });
}
