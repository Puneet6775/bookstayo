// Compatibility exports for the existing CRM; all data now comes from this MongoDB database.
// The old website API is deliberately not imported or contacted.
import { Booking, Invoice, Guest } from '../models/index.js';
import { inventory, localHotels, stayWindow } from './localInventory.js';
import { deriveGuests, deriveInvoices } from './bookstayoMappers.js';
export const resolveStayWindow = stayWindow;
export function invalidateLiveOpsCache() {}
export function invalidateDecoratedOpsCache() {}
export async function getMappedBookings() { return Booking.find().sort({createdAt:-1}).lean(); }
export async function getMappedBookingById(id) {
  const value = String(id);
  return Booking.findOne({ $or: [{ id: value }, { code: value }] }).lean();
}
export async function getMappedHotels() { return localHotels(); }
export async function getMappedRooms(dates={}) { return inventory(dates); }
export async function getMappedHotelRooms(id,dates={}) { return (await inventory(dates)).filter(r=>r.hotelId===Number(id)); }
export async function getMappedHotel(id,dates={}) { return (await localHotels(dates)).find(h=>h.hotelId===Number(id)) || null; }
export async function getMappedHotelGallery(id) { const h=await getMappedHotel(id);return {hotelId:Number(id),images:h?.gallery||[],categories:[]}; }
export async function getMappedHotelAvailability(id,dates={}) { const rooms=await getMappedHotelRooms(id,dates);return {hotelId:Number(id),...stayWindow(dates),roomTypes:rooms.map(r=>({...r,name:r.type}))}; }
export async function getLiveOpsData(dates={}) {
 const [bookings,hotels,rooms]=await Promise.all([getMappedBookings(),localHotels(dates),inventory(dates)]);
 return {bookings,hotels,rooms,guests:deriveGuests(bookings),invoices:deriveInvoices(bookings),stayWindow:stayWindow(dates)};
}
export async function getMappedGuests(hotelId = null) {
  const [bookings, mongoGuests] = await Promise.all([
    getMappedBookings(),
    Guest.find().lean().catch(() => [])
  ]);

  const derived = deriveGuests(bookings);
  const map = new Map();
  derived.forEach(g => map.set(g.id || `${g.hotelId}_${g.email || g.phone}`, g));
  mongoGuests.forEach(mg => {
    map.set(mg.id, {
      ...mg,
      hotelId: mg.hotelId != null ? Number(mg.hotelId) : null,
      tenantId: mg.tenantId || (mg.hotelId ? `HTL-${String(mg.hotelId).padStart(3, '0')}` : '')
    });
  });

  let guestsList = Array.from(map.values());
  if (hotelId != null) {
    guestsList = guestsList.filter(g => g.hotelId != null && Number(g.hotelId) === Number(hotelId));
  }
  return guestsList;
}

export async function getMappedInvoices(hotelId = null) {
  const [bookings, mongoInvoices] = await Promise.all([
    getMappedBookings(),
    Invoice.find().lean().catch(() => [])
  ]);

  const codes = new Map(bookings.map((booking) => [booking.id, booking.code || booking.id]));
  const derived = deriveInvoices(bookings);
  const invoiceMap = new Map();

  // 1. Populate derived invoices from BookStayo/local bookings
  derived.forEach(inv => {
    invoiceMap.set(inv.id, inv);
  });

  // 2. Override with MongoDB Invoices (containing manual folios or edits)
  mongoInvoices.forEach(mInv => {
    const doc = {
      ...mInv,
      hotelId: mInv.hotelId != null ? Number(mInv.hotelId) : null,
      tenantId: mInv.tenantId || (mInv.hotelId ? `HTL-${String(mInv.hotelId).padStart(3, '0')}` : ''),
      bookingCode: codes.get(mInv.bookingId) || mInv.bookingId
    };
    invoiceMap.set(doc.id, doc);
  });

  let list = Array.from(invoiceMap.values());
  if (hotelId != null) {
    list = list.filter(inv => inv.hotelId != null && Number(inv.hotelId) === Number(hotelId));
  }
  return list;
}

export function filterBookings(bookings, { status, source, search, hotel, paymentStatus } = {}) {
  return bookings.filter((booking) => {
    if (status && status !== 'ALL' && String(booking.status).toUpperCase() !== String(status).toUpperCase()) {
      return false;
    }
    if (source && source !== 'ALL' && !String(booking.source || '').toLowerCase().includes(String(source).toLowerCase())) {
      return false;
    }
    if (hotel && hotel !== 'ALL'
      && String(booking.hotelName || '').toLowerCase() !== String(hotel).toLowerCase()
      && String(booking.hotelId || '') !== String(hotel)) {
      return false;
    }
    if (paymentStatus && paymentStatus !== 'ALL' && String(booking.paymentStatus).toUpperCase() !== String(paymentStatus).toUpperCase()) {
      return false;
    }
    if (search) {
      const q = String(search).toLowerCase();
      const haystack = [
        booking.guest,
        booking.id,
        booking.code,
        booking.roomNumber,
        booking.phone,
        booking.email,
        booking.hotelName,
        booking.roomType,
        booking.txnId
      ].map((v) => String(v || '').toLowerCase()).join(' ');
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
