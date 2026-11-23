import { Booking, BookingOverlay, Invoice, Guest, Hotel } from '../models/index.js';
import {
  fetchAllOrders,
  fetchHotel,
  fetchHotelAvailability,
  fetchHotelGallery,
  fetchHotels,
  fetchOrder
} from './bookstayoClient.js';
import {
  addDays,
  attachBookingToInventory,
  deriveGuests,
  deriveInvoices,
  imagesForRoomType,
  mapAvailability,
  mapGallery,
  mapHotel,
  mapHotelsToRooms,
  mapOrderToBooking,
  parseBookStayoOrderId,
  todayISO
} from './bookstayoMappers.js';
import {
  applyControlsToRoomList,
  decorateAvailability,
  decorateHotels
} from './roomControls.js';

export function resolveStayWindow({ checkin, checkout } = {}) {
  const inDate = /^\d{4}-\d{2}-\d{2}$/.test(String(checkin || '')) ? String(checkin) : todayISO();
  let outDate = /^\d{4}-\d{2}-\d{2}$/.test(String(checkout || '')) ? String(checkout) : addDays(inDate, 1);
  if (outDate <= inDate) outDate = addDays(inDate, 1);
  return { checkin: inDate, checkout: outDate };
}

async function fetchAvailabilityByHotel(hotels = [], { checkin, checkout } = {}) {
  const window = resolveStayWindow({ checkin, checkout });
  const results = await Promise.allSettled(
    hotels.map((hotel) => fetchHotelAvailability(hotel.hotelId, window))
  );
  const map = new Map();
  hotels.forEach((hotel, index) => {
    const result = results[index];
    if (result.status === 'fulfilled' && result.value) {
      map.set(Number(hotel.hotelId), mapAvailability(result.value, hotel));
    }
  });
  return map;
}

async function withInventoryRefs(bookings) {
  try {
    const hotels = await getMappedHotels();
    return bookings.map((booking) => attachBookingToInventory(booking, hotels));
  } catch (err) {
    console.error('Booking hotel mapping skipped:', err.message);
    return bookings;
  }
}

let cachedHotels = null;
let cachedHotelsTime = 0;
const HOTELS_CACHE_TTL = 60000; // 60s

const cachedLiveOps = new Map();
const LIVE_OPS_CACHE_TTL = 15000; // 15s

export function invalidateLiveOpsCache() {
  cachedLiveOps.clear();
  cachedHotels = null;
  cachedHotelsTime = 0;
}

// Room controls are painted on top of the cached catalog. Drop the decorated
// snapshot only, so Sold Out / Save does not wait on a fresh BookStayo download.
export function invalidateDecoratedOpsCache() {
  cachedLiveOps.clear();
}

export async function getLiveOpsData(dates = {}, options = {}) {
  const { skipAvailability = false, forceRefresh = false } = options;
  const window = resolveStayWindow(dates);
  const cacheKey = `${skipAvailability ? 'no-avail' : 'with-avail'}_${window.checkin}_${window.checkout}`;

  if (!forceRefresh) {
    const hit = cachedLiveOps.get(cacheKey);
    if (hit && Date.now() - hit.time < LIVE_OPS_CACHE_TTL) {
      return hit.data;
    }
  }

  const [bookings, hotels] = await Promise.all([
    getMappedBookings(),
    getMappedHotels(forceRefresh)
  ]);

  const availabilityByHotel = skipAvailability
    ? new Map()
    : await fetchAvailabilityByHotel(hotels, window);

  const rooms = await applyControlsToRoomList(
    mapHotelsToRooms(hotels, bookings, todayISO(), availabilityByHotel),
    window
  );
  const data = {
    bookings,
    hotels,
    rooms,
    guests: deriveGuests(bookings),
    invoices: deriveInvoices(bookings),
    stayWindow: window
  };

  cachedLiveOps.set(cacheKey, { time: Date.now(), data });
  return data;
}

async function overlaysByOrderId() {
  const rows = await BookingOverlay.find();
  const map = new Map();
  rows.forEach((row) => map.set(Number(row.orderId), row.toObject()));
  return map;
}

function localBookingToCms(doc) {
  const booking = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const hotelId = booking.hotelId != null ? Number(booking.hotelId) : null;
  return {
    ...booking,
    hotelId,
    hotelName: booking.hotelName || '',
    tenantId: booking.tenantId || (hotelId ? `HTL-${String(hotelId).padStart(3, '0')}` : ''),
    origin: booking.origin || 'local',
    adults: booking.adults ?? 2,
    children: booking.children ?? 0,
    quantity: booking.quantity ?? 1,
    rooms: booking.rooms || [{
      hotelId,
      hotelName: booking.hotelName || '',
      roomType: booking.roomType,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      adults: booking.adults ?? 2,
      children: booking.children ?? 0,
      quantity: 1,
      price: booking.amount
    }]
  };
}

export async function getMappedBookings() {
  const today = todayISO();
  const [{ orders }, overlays, localBookings] = await Promise.all([
    fetchAllOrders(),
    overlaysByOrderId(),
    Booking.find().sort({ createdAt: -1 })
  ]);

  const remote = (orders || []).map((payload) => {
    const orderId = payload?.order?.order_id;
    return mapOrderToBooking(payload, overlays.get(Number(orderId)) || null, today);
  });

  const local = localBookings.map(localBookingToCms);
  return withInventoryRefs([...remote, ...local]);
}

export async function getMappedBookingById(id) {
  const today = todayISO();
  const orderId = parseBookStayoOrderId(id);

  if (orderId) {
    const [payload, overlay] = await Promise.all([
      fetchOrder(orderId),
      BookingOverlay.findOne({ orderId })
    ]);
    if (!payload || (!payload.order && !payload.order_id && !payload.customer)) {
      return null;
    }
    const mapped = mapOrderToBooking(payload, overlay ? overlay.toObject() : null, today);
    const [linked] = await withInventoryRefs([mapped]);
    return linked;
  }

  const local = await Booking.findOne({ id });
  if (!local) return null;
  const [linked] = await withInventoryRefs([localBookingToCms(local)]);
  return linked;
}

export async function getMappedHotels(forceRefresh = false) {
  if (!forceRefresh && cachedHotels && (Date.now() - cachedHotelsTime < HOTELS_CACHE_TTL)) {
    return decorateHotels(cachedHotels);
  }

  const [payloads, dbHotels] = await Promise.all([
    fetchHotels(),
    Hotel.find().lean().catch(() => [])
  ]);
  const dbHotelMap = new Map();
  dbHotels.forEach((h) => {
    if (h.hotelId != null) dbHotelMap.set(Number(h.hotelId), h);
  });

  const hotels = (payloads || []).map((p) => {
    const rawId = p?.hotel?.hotel?.hotel_id || p?.hotel?.hotel_id || p?.hotel_id;
    const dbH = rawId != null ? dbHotelMap.get(Number(rawId)) : null;
    return mapHotel(p, dbH?.taxRate != null ? dbH.taxRate : null);
  });

  await Promise.all(hotels.filter((hotel) => !hotel.gallery.length).map(async (hotel) => {
    try {
      const mapped = mapGallery(await fetchHotelGallery(hotel.hotelId), hotel.hotelId);
      if (mapped.images.length) hotel.gallery = mapped.images;
      if (mapped.categories.length) hotel.galleryCategories = mapped.categories;
    } catch (err) {
      console.error(`Gallery fetch skipped for hotel ${hotel.hotelId}:`, err.message);
    }
  }));

  cachedHotels = hotels;
  cachedHotelsTime = Date.now();
  return decorateHotels(cachedHotels);
}

export async function getMappedHotel(id, dates = {}) {
  const [payload, galleryPayload, dbHotel] = await Promise.all([
    fetchHotel(id),
    fetchHotelGallery(id).catch(() => null),
    Hotel.findOne({ hotelId: Number(id) }).lean().catch(() => null)
  ]);
  if (!payload) return null;

  const hotel = mapHotel(payload, dbHotel?.taxRate != null ? dbHotel.taxRate : null);
  if (galleryPayload) {
    const mappedGallery = mapGallery(galleryPayload, hotel.hotelId);
    if (mappedGallery.images.length) hotel.gallery = mappedGallery.images;
    if (mappedGallery.categories.length) {
      hotel.galleryCategories = mappedGallery.categories;
      hotel.roomTypes = (hotel.roomTypes || []).map((type) => ({
        ...type,
        images: imagesForRoomType(hotel, type.name)
      }));
    }
  }

  try {
    const window = resolveStayWindow(dates);
    const availabilityPayload = await fetchHotelAvailability(id, window);
    hotel.availability = mapAvailability(availabilityPayload, hotel);
  } catch (err) {
    hotel.availability = null;
  }

  const [controlled] = await decorateHotels([hotel]);
  if (hotel.availability) {
    controlled.availability = await decorateAvailability(hotel.availability, resolveStayWindow(dates));
  }
  return controlled;
}

export async function getMappedHotelGallery(id) {
  const payload = await fetchHotelGallery(id);
  return mapGallery(payload, Number(id));
}

export async function getMappedHotelAvailability(id, dates = {}) {
  const window = resolveStayWindow(dates);
  const [hotel, payload] = await Promise.all([
    getMappedHotels().then((hotels) => hotels.find((item) => Number(item.hotelId) === Number(id)) || null),
    fetchHotelAvailability(id, window)
  ]);
  const availability = mapAvailability(payload, hotel);
  return decorateAvailability(availability, window);
}

export async function getMappedRooms(dates = {}) {
  const window = resolveStayWindow(dates);
  const hotels = await getMappedHotels();
  let bookings = [];
  try {
    bookings = await getMappedBookings();
  } catch (err) {
    console.error('Room occupancy skipped:', err.message);
  }
  const availabilityByHotel = await fetchAvailabilityByHotel(hotels, window);
  return applyControlsToRoomList(
    mapHotelsToRooms(hotels, bookings, todayISO(), availabilityByHotel),
    window
  );
}

export async function getMappedHotelRooms(hotelId, dates = {}) {
  const rooms = await getMappedRooms(dates);
  return rooms.filter((room) => Number(room.hotelId) === Number(hotelId));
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
      tenantId: mInv.tenantId || (mInv.hotelId ? `HTL-${String(mInv.hotelId).padStart(3, '0')}` : '')
    };
    invoiceMap.set(doc.id, doc);
  });

  let list = Array.from(invoiceMap.values());
  if (hotelId != null) {
    list = list.filter(inv => inv.hotelId != null && Number(inv.hotelId) === Number(hotelId));
  }
  return list;
}

export async function upsertBookingOverlay(orderId, patch, hotelContext = {}) {
  const overlay = await BookingOverlay.findOneAndUpdate(
    { orderId },
    {
      $set: {
        orderId,
        ...(hotelContext.hotelId != null ? { hotelId: Number(hotelContext.hotelId) } : {}),
        ...(hotelContext.hotelName ? { hotelName: hotelContext.hotelName } : {}),
        ...(hotelContext.tenantId ? { tenantId: hotelContext.tenantId } : {}),
        ...patch
      }
    },
    { new: true, upsert: true }
  );
  return overlay.toObject();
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
