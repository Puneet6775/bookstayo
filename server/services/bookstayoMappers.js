import { BOOKSTAYO_SITE_ORIGIN } from '../config/bookstayo.js';

export function todayISO(timeZone = 'Asia/Kolkata') {
  return new Date().toLocaleDateString('en-CA', { timeZone });
}

export function parseBookStayoOrderId(id) {
  if (id == null) return null;
  const value = String(id).trim();
  if (/^\d+$/.test(value)) return Number(value);
  const match = value.match(/^BST-(\d+)$/i);
  return match ? Number(match[1]) : null;
}

export function bookingIdFromOrderId(orderId) {
  return `BST-${orderId}`;
}

export function absoluteAssetUrl(path) {
  if (path == null || path === '') return '';
  if (typeof path !== 'string') return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${BOOKSTAYO_SITE_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}

export function addDays(isoDate, days) {
  const [year, month, day] = String(isoDate).split('-').map(Number);
  const utc = new Date(Date.UTC(year, (month || 1) - 1, (day || 1) + Number(days || 0)));
  return utc.toISOString().slice(0, 10);
}

export function normalizeName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(room|rooms|view|snug|large|medium|small|homestay)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function namesMatch(a, b) {
  const left = normalizeName(a);
  const right = normalizeName(b);
  if (!left || !right) return false;
  if (left === right) return true;
  return left.includes(right) || right.includes(left);
}

export function flattenGallery(gallery) {
  if (!gallery) return [];
  const urls = [];
  const seen = new Set();

  const push = (path) => {
    const url = absoluteAssetUrl(path);
    if (url && !seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  };

  const walk = (node) => {
    if (!node) return;
    if (typeof node === 'string') {
      push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') {
      if (Array.isArray(node.images)) walk(node.images);
      else if (typeof node.url === 'string') push(node.url);
      else if (typeof node.image === 'string') push(node.image);
      else if (typeof node.path === 'string') push(node.path);
    }
  };

  walk(gallery);
  return urls;
}

export function mapGalleryCategories(gallery) {
  if (!Array.isArray(gallery)) return [];
  return gallery
    .filter((entry) => entry && typeof entry === 'object' && (entry.category || Array.isArray(entry.images)))
    .map((entry) => ({
      category: entry.category || 'Gallery',
      images: flattenGallery(entry.images || [])
    }))
    .filter((entry) => entry.images.length);
}

export function mapGallery(payload, hotelId = null) {
  const gallery = payload?.gallery || [];
  const categories = mapGalleryCategories(gallery);
  return {
    hotelId: payload?.hotel_id ?? hotelId,
    categories,
    images: categories.length ? categories.flatMap((cat) => cat.images) : flattenGallery(gallery)
  };
}

export function imagesForRoomType(hotel, typeName) {
  const categories = hotel?.galleryCategories || [];
  const match = categories.find((cat) => namesMatch(cat.category, typeName));
  if (match?.images?.length) return match.images;
  return hotel?.gallery || [];
}

function unwrapOrderPayload(payload) {
  if (!payload) return {};
  if (payload.order && payload.customer) return payload;
  if (payload.order && payload.order.order) return payload.order;
  return payload;
}

function firstRoom(rooms = []) {
  return Array.isArray(rooms) && rooms.length ? rooms[0] : {};
}

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toInt(value, fallback = 0) {
  return Math.round(toNumber(value, fallback));
}

export function mapPaymentStatus(paymentStatus) {
  const value = String(paymentStatus || '').toLowerCase();
  if (value === 'paid') return 'PAID';
  if (value === 'partial') return 'PARTIAL';
  if (value === 'failed') return 'FAILED';
  return 'PENDING';
}

export function deriveStayStatus(order = {}, rooms = [], overlay = null, today = todayISO()) {
  if (overlay?.status) return overlay.status;

  const room = firstRoom(rooms);
  const checkIn = room.checkin_date || '';
  const checkOut = room.checkout_date || '';
  const paid = mapPaymentStatus(order.payment_status) === 'PAID';

  if (checkOut && checkOut < today) return 'CHECKED OUT';
  if (paid && checkIn && checkIn <= today && (!checkOut || checkOut > today)) return 'CHECKED IN';
  return 'EXPECTED';
}

function slugToken(value, fallback = 'ROOM') {
  const token = String(value || fallback)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return token || fallback;
}

export function roomUnitNumber(hotel, roomType, index) {
  const hotelToken = slugToken(hotel?.slug || hotel?.name, 'HOTEL').split('-')[0];
  const typeToken = slugToken(roomType?.name, 'TYPE').split('-')[0];
  return `${hotelToken}-${typeToken}-${index}`;
}

export function mapOrderToBooking(payload, overlay = null, today = todayISO()) {
  const nested = unwrapOrderPayload(payload);
  const order = nested.order || {};
  const customer = nested.customer || {};
  const billing = nested.billing_address || {};
  const rooms = Array.isArray(nested.rooms) ? nested.rooms : [];
  const room = firstRoom(rooms);
  const orderId = order.order_id;
  const paymentStatus = mapPaymentStatus(order.payment_status);
  const amount = toNumber(order.total, toNumber(room.price));
  const paidAmount = paymentStatus === 'PAID' ? amount : 0;

  return {
    id: bookingIdFromOrderId(orderId),
    externalOrderId: orderId,
    txnId: order.txn_id || '',
    guest: customer.name || billing.name || 'Guest',
    guestId: customer.customer_id != null ? `C-${customer.customer_id}` : '',
    email: customer.email || '',
    phone: customer.mobile || '',
    nationality: '',
    idProof: '',
    vip: false,
    hotelName: room.hotel_name || '',
    roomType: room.room_type || 'Unspecified',
    roomNumber: overlay?.roomNumber || 'Unassigned',
    checkIn: room.checkin_date || '',
    checkOut: room.checkout_date || '',
    checkInTime: overlay?.checkInTime || '14:00',
    checkOutTime: overlay?.checkOutTime || '11:00',
    nights: toInt(room.nights, 1) || 1,
    adults: toInt(room.adults, 0),
    children: toInt(room.children, 0),
    quantity: toInt(room.quantity, 1) || 1,
    source: 'BookStayo',
    paymentType: order.payment_type || '',
    orderStatus: order.order_status || '',
    status: deriveStayStatus(order, rooms, overlay, today),
    paymentStatus,
    amount,
    paidAmount,
    balance: Math.max(0, amount - paidAmount),
    tax: toNumber(order.tax),
    subtotal: toNumber(order.subtotal, amount),
    couponDiscount: toNumber(order.coupon_discount),
    currency: order.currency || '₹',
    createdDate: (order.created_at || '').slice(0, 10),
    createdAt: order.created_at || null,
    specialRequests: overlay?.specialRequests || '',
    assignedStaff: overlay?.assignedStaff || 'Front Desk Team',
    notes: overlay?.notes || '',
    billingAddress: billing,
    rooms: rooms.map((line) => ({
      hotelName: line.hotel_name || '',
      roomType: line.room_type || 'Unspecified',
      checkIn: line.checkin_date || '',
      checkOut: line.checkout_date || '',
      nights: toInt(line.nights, 1) || 1,
      adults: toInt(line.adults, 0),
      children: toInt(line.children, 0),
      quantity: toInt(line.quantity, 1) || 1,
      price: toNumber(line.price)
    })),
    hotelId: null,
    optionValueId: null,
    origin: 'bookstayo'
  };
}

function unwrapHotelPayload(payload) {
  if (!payload) return { hotel: {}, room_types: [], gallery: [] };
  if (payload.hotel && payload.hotel.hotel) {
    return {
      hotel: payload.hotel.hotel,
      room_types: payload.hotel.room_types || payload.room_types || [],
      gallery: payload.hotel.gallery || payload.gallery || []
    };
  }
  if (payload.hotel && (payload.room_types || payload.gallery || payload.hotel.hotel_id)) {
    return {
      hotel: payload.hotel,
      room_types: payload.room_types || [],
      gallery: payload.gallery || []
    };
  }
  return { hotel: payload, room_types: payload.room_types || [], gallery: payload.gallery || [] };
}

export function calculateRoomTax(price, rawTax, hotelTaxRate = null) {
  const p = Number(price) || 0;
  if (p <= 0) {
    return {
      tax: rawTax ?? null,
      taxRate: 0,
      taxAmount: 0,
      cgst: 0,
      sgst: 0,
      totalPrice: 0
    };
  }

  let rate = hotelTaxRate != null ? Number(hotelTaxRate) : null;
  let amount = 0;

  if (rawTax !== null && rawTax !== undefined && rawTax !== '') {
    if (typeof rawTax === 'object') {
      rate = Number(rawTax.rate ?? rawTax.percentage ?? rawTax.gst ?? (hotelTaxRate || (p > 7500 ? 18 : 12)));
      amount = rawTax.amount != null ? Number(rawTax.amount) : Math.round(p * (rate / 100));
    } else {
      const num = Number(rawTax);
      if (!isNaN(num)) {
        if (num > 0 && num <= 100) {
          rate = num;
          amount = Math.round(p * (rate / 100));
        } else if (num > 100) {
          amount = Math.round(num);
          rate = Math.round((amount / p) * 100);
        }
      }
    }
  }

  // Fallback tax rate if unresolved: standard Indian GST hospitality slabs (or hotel tax rate)
  if (rate == null) {
    rate = p > 7500 ? 18 : 12;
  }

  if (!amount && rate > 0) {
    amount = Math.round(p * (rate / 100));
  }

  const cgst = Math.round(amount / 2);
  const sgst = amount - cgst;

  return {
    tax: rawTax ?? null,
    taxRate: rate,
    taxAmount: amount,
    cgst,
    sgst,
    totalPrice: p + amount
  };
}

export function mapRatePlans(plans = [], roomPrice = 0, rawTax = null, hotelTaxRate = null) {
  if (!Array.isArray(plans)) return [];
  return plans.map((plan) => {
    const extraPrice = toNumber(plan.extra_price, 0);
    const planBasePrice = toNumber(plan.total_price, roomPrice + extraPrice);
    const taxCalc = calculateRoomTax(planBasePrice, rawTax, hotelTaxRate);
    return {
      name: plan.name || 'Standard Plan',
      extraPrice,
      badge: plan.badge || '',
      items: Array.isArray(plan.items) ? plan.items : [],
      disclaimer: plan.disclaimer || '',
      basePrice: planBasePrice,
      tax: taxCalc.tax,
      taxRate: taxCalc.taxRate,
      taxAmount: taxCalc.taxAmount,
      cgst: taxCalc.cgst,
      sgst: taxCalc.sgst,
      totalPrice: taxCalc.totalPrice
    };
  });
}

export function mapHotel(payload, hotelTaxRate = null) {
  const { hotel, room_types: roomTypes, gallery } = unwrapHotelPayload(payload);
  const galleryCategories = mapGalleryCategories(gallery);
  const images = galleryCategories.length
    ? galleryCategories.flatMap((cat) => cat.images)
    : flattenGallery(gallery);

  const mapped = {
    id: hotel.hotel_id,
    hotelId: hotel.hotel_id,
    name: hotel.name || '',
    slug: hotel.slug || '',
    address: hotel.location_address || '',
    mapEmbed: hotel.map_embed || '',
    active: hotel.status === 1 || hotel.status === true,
    basePrice: toNumber(hotel.base_price),
    baseQuantity: toInt(hotel.base_quantity),
    gallery: images,
    galleryCategories,
    roomTypes: (roomTypes || []).map((type) => {
      const price = toNumber(type.price, toNumber(hotel.base_price));
      const taxCalc = calculateRoomTax(price, type.tax, hotelTaxRate);
      const ratePlans = mapRatePlans(type.rate_plans, price, type.tax, hotelTaxRate);
      return {
        optionValueId: type.option_value_id,
        name: type.name || 'Room',
        price,
        mrp: toNumber(type.mrp),
        quantity: Math.max(0, toInt(type.quantity, 0)),
        tax: type.tax ?? null,
        taxRate: taxCalc.taxRate,
        taxAmount: taxCalc.taxAmount,
        cgst: taxCalc.cgst,
        sgst: taxCalc.sgst,
        totalPrice: taxCalc.totalPrice,
        priceWithTax: taxCalc.totalPrice,
        ratePlans,
        images: imagesForRoomType({ gallery: images, galleryCategories }, type.name)
      };
    })
  };

  if (!mapped.roomTypes.length) {
    const fallbackPrice = mapped.basePrice > 0 ? mapped.basePrice : 2500;
    const taxCalc = calculateRoomTax(fallbackPrice, null, hotelTaxRate);
    mapped.roomTypes = [{
      optionValueId: mapped.hotelId,
      name: 'Standard Room',
      price: fallbackPrice,
      mrp: 0,
      quantity: Math.max(1, mapped.baseQuantity || 1),
      tax: null,
      taxRate: taxCalc.taxRate,
      taxAmount: taxCalc.taxAmount,
      cgst: taxCalc.cgst,
      sgst: taxCalc.sgst,
      totalPrice: taxCalc.totalPrice,
      priceWithTax: taxCalc.totalPrice,
      ratePlans: [],
      images: mapped.gallery || []
    }];
  }

  return mapped;
}

function withFallbackRoomTypes(hotel) {
  if (hotel.roomTypes && hotel.roomTypes.length) return hotel;
  const fallbackPrice = hotel.basePrice > 0 ? hotel.basePrice : 2500;
  const taxCalc = calculateRoomTax(fallbackPrice, null);
  return {
    ...hotel,
    roomTypes: [{
      optionValueId: hotel.hotelId,
      name: 'Standard Room',
      price: fallbackPrice,
      mrp: 0,
      quantity: Math.max(1, hotel.baseQuantity || 1),
      tax: null,
      taxRate: taxCalc.taxRate,
      taxAmount: taxCalc.taxAmount,
      cgst: taxCalc.cgst,
      sgst: taxCalc.sgst,
      totalPrice: taxCalc.totalPrice,
      priceWithTax: taxCalc.totalPrice,
      ratePlans: [],
      images: hotel.gallery || []
    }]
  };
}

function datesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && startB < endA;
}

export function mapAvailability(payload, hotel = null) {
  const types = Array.isArray(payload?.room_types) ? payload.room_types : [];
  const hotelTypes = hotel?.roomTypes || [];
  const byId = new Map(hotelTypes.map((type) => [Number(type.optionValueId), type]));
  const byName = new Map(hotelTypes.map((type) => [normalizeName(type.name), type]));

  const mapped = types.map((type) => {
    const optionValueId = type.option_value_id ?? type.optionValueId ?? null;
    const inventory = (optionValueId != null ? byId.get(Number(optionValueId)) : null)
      || byName.get(normalizeName(type.name))
      || (hotelTypes.length === 1 ? hotelTypes[0] : null);
    const name = type.name || inventory?.name || 'Standard Room';
    const quantity = Math.max(
      0,
      toInt(inventory?.quantity, toInt(type.quantity, hotel?.baseQuantity || 0))
    );
    const available = Math.max(0, toInt(type.available, quantity));
    const booked = Math.max(0, (quantity || available) - available);
    return {
      optionValueId: optionValueId ?? inventory?.optionValueId ?? null,
      name,
      available,
      quantity: quantity || available,
      booked,
      soldOut: available <= 0
    };
  });

  return {
    hotelId: payload?.hotel_id ?? hotel?.hotelId ?? null,
    checkIn: payload?.checkin_date || '',
    checkOut: payload?.checkout_date || '',
    roomTypes: mapped
  };
}

export function attachBookingToInventory(booking, hotels = []) {
  if (!booking) return booking;

  const hotel = hotels.find((item) => namesMatch(item.name, booking.hotelName))
    || hotels.find((item) => booking.hotelId != null && Number(item.hotelId) === Number(booking.hotelId))
    || null;

  if (!hotel) return { ...booking, hotelId: booking.hotelId ?? null, optionValueId: booking.optionValueId ?? null };

  const typeName = booking.roomType && booking.roomType !== 'Unspecified' ? booking.roomType : '';
  const roomType = (hotel.roomTypes || []).find((type) => namesMatch(type.name, typeName))
    || (hotel.roomTypes || [])[0]
    || null;

  const assignedNumber = (booking.roomNumber && booking.roomNumber !== 'Unassigned')
    ? booking.roomNumber
    : (roomType ? `H${hotel.hotelId}-R${roomType.optionValueId ?? slugToken(roomType.name)}` : booking.roomNumber);

  return {
    ...booking,
    hotelId: hotel.hotelId,
    hotelName: booking.hotelName || hotel.name,
    tenantId: hotel ? `HTL-${String(hotel.hotelId).padStart(3, '0')}` : (booking.tenantId || ''),
    roomType: typeName || roomType?.name || booking.roomType,
    optionValueId: roomType?.optionValueId ?? booking.optionValueId ?? null,
    roomNumber: assignedNumber,
    rooms: (booking.rooms || []).map((line) => {
      const lineType = (hotel.roomTypes || []).find((type) => namesMatch(type.name, line.roomType))
        || roomType;
      return {
        ...line,
        hotelId: hotel.hotelId,
        hotelName: line.hotelName || hotel.name,
        optionValueId: lineType?.optionValueId ?? null
      };
    })
  };
}

function findRoomForBooking(rooms, booking) {
  if (booking.roomNumber && booking.roomNumber !== 'Unassigned') {
    const exact = rooms.find((room) => room.number === booking.roomNumber);
    if (exact) return exact;
  }

  if (booking.hotelId != null && booking.optionValueId != null) {
    const byIds = rooms.find((room) =>
      Number(room.hotelId) === Number(booking.hotelId)
      && Number(room.optionValueId) === Number(booking.optionValueId)
    );
    if (byIds) return byIds;
  }

  return rooms.find((room) =>
    namesMatch(room.hotelName, booking.hotelName)
    && namesMatch(room.type, booking.roomType && booking.roomType !== 'Unspecified' ? booking.roomType : room.type)
  ) || rooms.find((room) => namesMatch(room.hotelName, booking.hotelName));
}

function applyAvailabilityToRooms(rooms, availabilityByHotel) {
  if (!availabilityByHotel || availabilityByHotel.size === 0) return rooms;

  rooms.forEach((room) => {
    const availability = availabilityByHotel.get(Number(room.hotelId));
    if (!availability) return;

    const typeAvail = availability.roomTypes.find((type) =>
      (type.optionValueId != null && room.optionValueId != null
        && Number(type.optionValueId) === Number(room.optionValueId))
      || namesMatch(type.name, room.type)
    ) || (availability.roomTypes.length === 1 ? availability.roomTypes[0] : null);

    if (!typeAvail) return;

    room.available = typeAvail.available;
    room.booked = typeAvail.booked;
    room.quantity = typeAvail.quantity || room.quantity;
    room.soldOut = typeAvail.soldOut;
    room.availabilityCheckIn = availability.checkIn;
    room.availabilityCheckOut = availability.checkOut;

    if (room.status === 'Occupied') return;
    if (typeAvail.available <= 0) room.status = 'Occupied';
    else if (typeAvail.booked > 0) room.status = 'Reserved';
  });

  return rooms;
}

export function mapHotelsToRooms(hotels = [], bookings = [], today = todayISO(), availabilityByHotel = new Map()) {
  const rooms = [];

  hotels.forEach((rawHotel) => {
    const hotel = withFallbackRoomTypes(rawHotel);
    (hotel.roomTypes || []).forEach((type) => {
      const qty = Math.max(1, toInt(type.quantity, 1) || 1);
      rooms.push({
        number: `H${hotel.hotelId}-R${type.optionValueId || slugToken(type.name)}`,
        type: type.name,
        category: type.name,
        floor: hotel.name,
        view: hotel.address ? hotel.address.split(',')[0] : hotel.name,
        size: '',
        basePrice: type.price,
        tax: type.tax ?? null,
        taxRate: type.taxRate ?? (type.price > 7500 ? 18 : 12),
        taxAmount: type.taxAmount ?? Math.round(type.price * ((type.taxRate ?? (type.price > 7500 ? 18 : 12)) / 100)),
        cgst: type.cgst ?? Math.round((type.taxAmount ?? 0) / 2),
        sgst: type.sgst ?? ((type.taxAmount ?? 0) - Math.round((type.taxAmount ?? 0) / 2)),
        totalPrice: type.totalPrice ?? (type.price + (type.taxAmount ?? 0)),
        priceWithTax: type.priceWithTax ?? type.totalPrice ?? (type.price + (type.taxAmount ?? 0)),
        ratePlans: type.ratePlans || [],
        quantity: qty,
        available: qty,
        booked: 0,
        soldOut: false,
        status: 'Available',
        cleanliness: 'Clean',
        amenities: [],
        maxOcc: 2,
        assignedAttendant: '',
        currentOccupant: null,
        nextStay: null,
        reservations: [],
        history: [],
        hotelId: hotel.hotelId,
        hotelName: hotel.name,
        optionValueId: type.optionValueId,
        images: (type.images && type.images.length) ? type.images : imagesForRoomType(hotel, type.name),
        address: hotel.address,
        mapEmbed: hotel.mapEmbed
      });
    });
  });

  const active = bookings.filter((booking) =>
    booking.status !== 'CANCELLED' && booking.status !== 'NO SHOW'
  );

  active.forEach((booking) => {
    const room = findRoomForBooking(rooms, booking);
    if (!room) return;

    const reservation = {
      id: booking.id,
      code: booking.code || '',
      guest: booking.guest,
      guestId: booking.guestId,
      phone: booking.phone,
      email: booking.email,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      amount: booking.amount
    };
    room.reservations.push(reservation);

    const inStay = datesOverlap(booking.checkIn, booking.checkOut, today, addDays(today, 1));
    const upcoming = booking.checkIn && booking.checkIn > today;

    if (inStay || booking.status === 'CHECKED IN') {
      room.status = 'Occupied';
      room.currentOccupant = {
        guestId: booking.guestId,
        name: booking.guest,
        phone: booking.phone,
        email: booking.email,
        resId: booking.id,
        code: booking.code || '',
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        vip: Boolean(booking.vip),
        paid: booking.paidAmount,
        balance: booking.balance
      };
    } else if (upcoming || booking.status === 'EXPECTED') {
      if (room.status !== 'Occupied') room.status = 'Reserved';
      if (!room.nextStay) {
        room.nextStay = {
          guest: booking.guest,
          resId: booking.id,
          code: booking.code || '',
          checkIn: booking.checkIn,
          checkOut: booking.checkOut
        };
      }
    }

    if (booking.checkOut && booking.checkOut <= today) {
      room.history.push({
        guest: booking.guest,
        dates: `${booking.checkIn} - ${booking.checkOut}`,
        amount: booking.amount
      });
    }
  });

  return applyAvailabilityToRooms(rooms, availabilityByHotel);
}

export function summarizeRoomInventory(rooms = []) {
  const hasUnits = rooms.some((room) => room.quantity != null || room.available != null);
  if (hasUnits) {
    const total = rooms.reduce((acc, room) => acc + Math.max(0, toInt(room.quantity, 1)), 0);
    const available = rooms.reduce((acc, room) => {
      if (room.available != null) return acc + Math.max(0, toInt(room.available, 0));
      return acc + (room.status === 'Available' ? Math.max(0, toInt(room.quantity, 1)) : 0);
    }, 0);
    const occupied = rooms.reduce((acc, room) => {
      if (room.status !== 'Occupied') return acc;
      if (room.currentOccupant) return acc + Math.max(1, toInt(room.booked, 1) || 1);
      return acc + Math.max(0, toInt(room.booked, toInt(room.quantity, 1)));
    }, 0);
    const reserved = Math.max(0, total - available - occupied);
    const notReady = rooms.filter((room) => room.status === 'Dirty' || room.status === 'Maintenance')
      .reduce((acc, room) => acc + Math.max(1, toInt(room.quantity, 1)), 0);

    return { total, occupied, reserved, available, notReady };
  }

  return {
    total: rooms.length,
    occupied: rooms.filter((room) => room.status === 'Occupied').length,
    reserved: rooms.filter((room) => room.status === 'Reserved').length,
    available: rooms.filter((room) => room.status === 'Available').length,
    notReady: rooms.filter((room) => room.status === 'Dirty' || room.status === 'Maintenance').length
  };
}

export function deriveGuests(bookings = []) {
  const map = new Map();

  bookings.forEach((booking) => {
    const rawKey = booking.guestId || booking.email || booking.phone || booking.guest;
    if (!rawKey) return;
    const hotelId = booking.hotelId != null ? Number(booking.hotelId) : null;
    const key = `${hotelId || '0'}_${rawKey}`;

    if (!map.has(key)) {
      map.set(key, {
        id: booking.guestId || `G-${rawKey}`,
        hotelId,
        hotelName: booking.hotelName || '',
        tenantId: booking.tenantId || (hotelId ? `HTL-${String(hotelId).padStart(3, '0')}` : ''),
        name: booking.guest || 'Guest',
        email: booking.email || '',
        phone: booking.phone || '',
        vip: Boolean(booking.vip),
        tier: 'REGULAR',
        totalStays: 0,
        totalSpent: 0,
        loyaltyPoints: null,
        nationality: booking.nationality || '',
        idDoc: booking.idProof || '',
        address: booking.billingAddress?.city || '',
        preferences: '',
        notes: '',
        lastStay: booking.checkOut || booking.checkIn || 'Active',
        origin: booking.origin || 'bookstayo'
      });
    }

    const guest = map.get(key);
    const paidStay = booking.paymentStatus === 'PAID';
    if (paidStay) {
      guest.totalStays += 1;
      guest.totalSpent += toNumber(booking.amount);
    }
    if (booking.checkOut && (!guest.lastStay || booking.checkOut > guest.lastStay)) {
      guest.lastStay = booking.checkOut;
    }
  });

  return Array.from(map.values()).map((guest) => ({
    ...guest,
    tier: guest.totalStays > 1 ? 'RETURNING' : 'REGULAR'
  }));
}

export function deriveInvoices(bookings = []) {
  return bookings.filter((booking) => booking.paymentStatus === 'PAID').map((booking) => {
    const items = (booking.rooms && booking.rooms.length
      ? booking.rooms
      : [{ roomType: booking.roomType, nights: booking.nights, price: booking.amount }]
    ).map((line) => {
      const lineAmount = toNumber(line.price, booking.amount);
      const nights = Number(line.nights || booking.nights || 1);
      return {
        desc: `${line.roomType || booking.roomType || 'Room Accommodation'} (${nights} Night${nights > 1 ? 's' : ''})`,
        sac: '996311',
        qty: nights,
        rate: Math.round(lineAmount / nights) || lineAmount,
        amount: lineAmount
      };
    });

    const hotelId = booking.hotelId != null ? Number(booking.hotelId) : null;
    return {
      id: booking.origin === 'bookstayo'
        ? `INV-BST-${booking.externalOrderId}`
        : `INV-${booking.id}`,
      bookingId: booking.id,
      bookingCode: booking.code || booking.id,
      hotelId,
      hotelName: booking.hotelName || '',
      tenantId: hotelId ? `HTL-${String(hotelId).padStart(3, '0')}` : '',
      guestName: booking.guest,
      guestEmail: booking.email || '',
      guestPhone: booking.phone || '',
      guestAddress: booking.billingAddress?.city || '',
      guestIdDoc: booking.idProof || 'Aadhaar Card (Verified)',
      roomNumber: booking.roomNumber || '',
      roomType: booking.roomType || '',
      checkIn: booking.checkIn || '',
      checkOut: booking.checkOut || '',
      date: booking.createdDate,
      items,
      subtotal: toNumber(booking.subtotal, booking.amount),
      taxRate: 12,
      tax: toNumber(booking.tax),
      discount: toNumber(booking.couponDiscount),
      total: toNumber(booking.amount),
      paidAmount: toNumber(booking.paidAmount),
      balance: toNumber(booking.balance),
      paymentMethod: booking.paymentType || (booking.paidAmount > 0 ? 'Razorpay' : 'Pending'),
      status: booking.paymentStatus === 'PAID' ? 'Paid' : booking.paymentStatus === 'PARTIAL' ? 'Partial' : 'Unpaid',
      notes: booking.specialRequests ? `Special request: ${booking.specialRequests}` : '',
      origin: booking.origin
    };
  });
}

export function overlayFromBody(body = {}) {
  const overlay = {};
  if (body.roomNumber !== undefined) overlay.roomNumber = body.roomNumber;
  if (body.status !== undefined) overlay.status = body.status;
  if (body.assignedStaff !== undefined) overlay.assignedStaff = body.assignedStaff;
  if (body.salesperson !== undefined && !overlay.assignedStaff) overlay.assignedStaff = body.salesperson;
  if (body.checkInTime !== undefined) overlay.checkInTime = body.checkInTime;
  if (body.checkOutTime !== undefined) overlay.checkOutTime = body.checkOutTime;
  if (body.specialRequests !== undefined) overlay.specialRequests = body.specialRequests;
  if (body.notes !== undefined) overlay.notes = body.notes;
  return overlay;
}
