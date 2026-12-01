import { Booking, RoomControl } from '../models/index.js';
import { calculateRoomTax } from './bookstayoMappers.js';

export const OTA_SOURCES = ['MakeMyTrip', 'Goibibo'];

// Friday, Saturday, and Sunday count as weekend nights.
export function isWeekendNight(dateStr) {
  const day = new Date(`${dateStr}T00:00:00`).getDay();
  return day === 0 || day === 5 || day === 6;
}

function localISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function eachNight(checkIn, checkOut) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(checkIn || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(checkOut || ''))) {
    return [];
  }
  const nights = [];
  const cursor = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  while (cursor < end && nights.length < 370) {
    const iso = localISO(cursor);
    nights.push({ date: iso, weekend: isWeekendNight(iso) });
    cursor.setDate(cursor.getDate() + 1);
  }
  return nights;
}

export function stayRate(weekdayRate, weekendRate, fallback, checkIn, checkOut) {
  const wd = weekdayRate != null ? Number(weekdayRate) : null;
  const we = weekendRate != null ? Number(weekendRate) : null;
  if (wd == null && we == null) {
    return { nightly: Number(fallback) || 0, total: null };
  }
  const nights = eachNight(checkIn, checkOut);
  if (!nights.length) {
    const nightly = wd ?? we ?? (Number(fallback) || 0);
    return { nightly, total: nightly };
  }
  const total = nights.reduce((sum, night) => {
    const rate = night.weekend ? (we ?? wd ?? fallback) : (wd ?? we ?? fallback);
    return sum + (Number(rate) || 0);
  }, 0);
  return { nightly: Math.round(total / nights.length), total };
}

export function clampAvailable(current, delta, total, blocked) {
  const next = Math.max(0, Number(current) + Number(delta));
  if (total == null || total === '') return next;
  const cap = Math.max(0, Number(total) - (Number(blocked) || 0));
  return Math.min(next, cap);
}

export function isOtaSource(source) {
  return OTA_SOURCES.includes(source);
}

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export function parseCount(value, label) {
  if (value == null || value === '') throw httpError(`${label} is required`);
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) {
    throw httpError(`${label} must be a whole number, 0 or more`);
  }
  return n;
}

export function parseRate(value, label) {
  if (value == null || value === '') throw httpError(`${label} is required`);
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw httpError(`${label} must be greater than 0`);
  return Math.round(n);
}

export function findControl(controls, hotelId, optionValueId, roomType) {
  const hid = Number(hotelId);
  const id = optionValueId != null && optionValueId !== '' ? Number(optionValueId) : null;
  const name = String(roomType || '').trim().toLowerCase();
  const sameHotel = (controls || []).filter((control) => Number(control.hotelId) === hid);
  if (id != null) {
    const byId = sameHotel.find((control) => control.optionValueId != null && Number(control.optionValueId) === id);
    if (byId) return byId;
  }
  if (!name) return null;
  return sameHotel.find((control) => String(control.roomType || '').trim().toLowerCase() === name) || null;
}

export function holdFor(holds, hotelId, optionValueId, roomType, stay, inventorySetAt) {
  return (holds || []).reduce((sum, row) => {
    if (Number(row.hotelId) !== Number(hotelId)) return sum;
    const idMatch = optionValueId != null && row.optionValueId != null
      && Number(row.optionValueId) === Number(optionValueId);
    const nameMatch = String(row.roomType || '').trim().toLowerCase() === String(roomType || '').trim().toLowerCase();
    if (!idMatch && !nameMatch) return sum;
    if (stay?.checkIn && stay?.checkOut) {
      if (!(row.checkIn < stay.checkOut && stay.checkIn < row.checkOut)) return sum;
    }
    if (inventorySetAt && row.createdAt && new Date(row.createdAt) <= new Date(inventorySetAt)) return sum;
    return sum + Math.max(1, Number(row.quantity) || 1);
  }, 0);
}

export function todayStay(now = new Date()) {
  const start = localISO(now);
  const endDate = new Date(now);
  endDate.setDate(endDate.getDate() + 1);
  return { checkIn: start, checkOut: localISO(endDate) };
}

export function applyControlToRoom(room, control, stay = null, holds = []) {
  const roomTypeName = room.type || room.name || '';
  const hold = holdFor(
    holds,
    room.hotelId,
    room.optionValueId,
    roomTypeName,
    stay,
    control?.inventorySetAt
  );

  if (!control && hold === 0) {
    return {
      ...room,
      blocked: room.blocked || 0,
      soldOutManual: Boolean(room.soldOutManual),
      openAvailable: room.openAvailable != null ? room.openAvailable : room.available
    };
  }

  const total = control?.totalRooms != null ? Number(control.totalRooms) : Number(room.quantity) || 0;
  const blocked = control?.blockedRooms != null ? Number(control.blockedRooms) : (Number(room.blocked) || 0);
  const manual = Boolean(control?.soldOut);
  // Sold Out means every room is booked: available 0. Open stores available = total.
  const baseAvailable = manual
    ? 0
    : (control?.availableRooms != null
      ? Number(control.availableRooms)
      : Math.max(0, Number(room.available) || 0));
  const openAvailable = manual ? 0 : Math.max(0, baseAvailable - hold);
  const booked = Math.max(0, total - openAvailable - blocked);
  const available = openAvailable;

  const next = {
    ...room,
    quantity: total,
    blocked,
    booked,
    available,
    openAvailable,
    soldOutManual: manual,
    soldOut: manual || available <= 0,
    weekdayRate: control?.weekdayRate != null ? Number(control.weekdayRate) : (room.weekdayRate ?? null),
    weekendRate: control?.weekendRate != null ? Number(control.weekendRate) : (room.weekendRate ?? null)
  };

  if (available <= 0) next.status = 'Sold Out';
  else if (control?.soldOut === false || control?.availableRooms != null || control?.totalRooms != null) {
    next.status = 'Available';
  }

  if (control?.weekdayRate != null || control?.weekendRate != null) {
    const priced = stay
      ? stayRate(control.weekdayRate, control.weekendRate, room.basePrice, stay.checkIn, stay.checkOut)
      : { nightly: control.weekdayRate ?? control.weekendRate ?? room.basePrice };
    const nightly = Number(priced.nightly) || 0;
    const tax = calculateRoomTax(nightly, room.tax);
    next.basePrice = nightly;
    next.taxRate = tax.taxRate;
    next.taxAmount = tax.taxAmount;
    next.cgst = tax.cgst;
    next.sgst = tax.sgst;
    next.totalPrice = tax.totalPrice;
    next.priceWithTax = tax.totalPrice;
  }

  return next;
}

export function applyControlsToAvailability(availability, controls, holds = [], stay = null) {
  if (!availability) return availability;
  return {
    ...availability,
    roomTypes: (availability.roomTypes || []).map((type) => {
      const control = findControl(controls, availability.hotelId, type.optionValueId, type.name);
      const shaped = applyControlToRoom({
        hotelId: availability.hotelId,
        optionValueId: type.optionValueId,
        type: type.name,
        name: type.name,
        quantity: type.quantity,
        available: type.available,
        booked: type.booked,
        blocked: type.blocked || 0,
        soldOut: type.soldOut,
        status: 'Available',
        basePrice: 0,
        tax: null
      }, control, stay, holds);
      if (!control && !(holds || []).length) return type;
      return {
        ...type,
        quantity: shaped.quantity,
        available: shaped.available,
        booked: shaped.booked,
        blocked: shaped.blocked || 0,
        soldOut: shaped.soldOut
      };
    })
  };
}

export function overlayHotels(hotels, controls, holds = [], stay = null) {
  const window = stay || todayStay();
  return (hotels || []).map((hotel) => ({
    ...hotel,
    roomTypes: (hotel.roomTypes || []).map((type) => {
      const control = findControl(controls, hotel.hotelId, type.optionValueId, type.name);
      const shaped = applyControlToRoom({
        ...type,
        hotelId: hotel.hotelId,
        type: type.name,
        quantity: type.quantity,
        available: control?.availableRooms != null ? control.availableRooms : type.quantity,
        basePrice: type.price,
        status: 'Available',
        tax: type.tax
      }, control, window, holds);
      if (!control && holdFor(holds, hotel.hotelId, type.optionValueId, type.name, window, null) === 0) {
        return type;
      }
      return {
        ...type,
        price: shaped.basePrice,
        quantity: shaped.quantity,
        soldOut: shaped.soldOut,
        available: shaped.available,
        booked: shaped.booked,
        blocked: shaped.blocked || 0,
        weekdayRate: shaped.weekdayRate ?? null,
        weekendRate: shaped.weekendRate ?? null,
        totalPrice: shaped.totalPrice ?? type.totalPrice,
        taxAmount: shaped.taxAmount ?? type.taxAmount,
        taxRate: shaped.taxRate ?? type.taxRate
      };
    })
  }));
}

export async function listRoomControls(hotelId = null) {
  const query = hotelId != null && hotelId !== '' && hotelId !== 'ALL' ? { hotelId: Number(hotelId) } : {};
  return RoomControl.find(query).lean();
}

export async function loadOtaHolds() {
  return Booking.find({
    source: { $in: OTA_SOURCES },
    status: { $nin: ['CANCELLED', 'NO SHOW'] }
  }).select('hotelId optionValueId roomType quantity checkIn checkOut createdAt source status').lean();
}

async function controlsAndHolds() {
  const [controls, holds] = await Promise.all([
    listRoomControls().catch(() => []),
    loadOtaHolds().catch(() => [])
  ]);
  return { controls, holds };
}

export async function applyControlsToRoomList(rooms, stay = null) {
  const { controls, holds } = await controlsAndHolds();
  return (rooms || []).map((room) => {
    const control = findControl(controls, room.hotelId, room.optionValueId, room.type || room.name);
    return applyControlToRoom(room, control, stay, holds);
  });
}

export async function decorateHotels(hotels) {
  const { controls, holds } = await controlsAndHolds();
  return overlayHotels(hotels, controls, holds, todayStay());
}

export async function decorateAvailability(availability, stay = null) {
  const { controls, holds } = await controlsAndHolds();
  return applyControlsToAvailability(availability, controls, holds, stay || todayStay());
}

function controlFilter(input) {
  const hotelId = Number(input.hotelId);
  if (!hotelId) throw httpError('Hotel is required');
  const optionValueId = input.optionValueId != null && input.optionValueId !== ''
    ? Number(input.optionValueId)
    : null;
  if (input.optionValueId != null && input.optionValueId !== '' && !Number.isFinite(optionValueId)) {
    throw httpError('Room type id is invalid');
  }
  return {
    hotelId,
    optionValueId,
    roomType: String(input.roomType || '').trim()
  };
}

export async function saveRoomControl(input) {
  const filter = controlFilter(input);
  const set = {
    hotelName: input.hotelName || '',
    roomNumber: input.roomNumber || ''
  };

  if (input.soldOut != null) set.soldOut = Boolean(input.soldOut);

  const touchesInventory = input.totalRooms != null || input.availableRooms != null || input.blockedRooms != null;
  if (touchesInventory) {
    const totalRooms = parseCount(input.totalRooms, 'Total rooms');
    const availableRooms = parseCount(input.availableRooms, 'Available rooms');
    const blockedRooms = parseCount(input.blockedRooms, 'Blocked rooms');
    if (availableRooms + blockedRooms > totalRooms) {
      throw httpError('Available + blocked cannot be more than total rooms');
    }
    set.totalRooms = totalRooms;
    set.availableRooms = availableRooms;
    set.blockedRooms = blockedRooms;
    set.inventorySetAt = new Date();
  }

  if (input.weekdayRate != null || input.weekendRate != null) {
    set.weekdayRate = parseRate(input.weekdayRate, 'Weekday rate');
    set.weekendRate = parseRate(input.weekendRate, 'Weekend rate');
  }
  if(input.discountPercent!=null){
    const discount=Math.round(Number(input.discountPercent)*100)/100;
    if(!Number.isFinite(discount)||discount<0||discount>=100)throw httpError('Discount must be between 0 and less than 100%.');
    set.discountPercent=Math.round(discount*100)/100;
  }

  if (Object.keys(set).every((key) => key === 'hotelName' || key === 'roomNumber') && input.soldOut == null) {
    throw httpError('Nothing to update');
  }

  const doc = await RoomControl.findOneAndUpdate(
    filter,
    { $set: set },
    { returnDocument:'after', upsert: true, setDefaultsOnInsert: true }
  );
  return doc.toObject();
}
