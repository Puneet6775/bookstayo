import { Booking } from '../models/index.js';

const SHORT_CODE = /^BS\d{8,9}$/;

export function bookingCodePrefix(input = new Date()) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) {
    const [year, month, day] = input.slice(0, 10).split('-');
    return `BS${month}${day}${year.slice(-2)}`;
  }
  const date = input instanceof Date ? input : new Date(input);
  const when = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: '2-digit',
    day: '2-digit',
    year: '2-digit'
  }).formatToParts(when);
  const pick = (type) => parts.find((part) => part.type === type)?.value || '00';
  return `BS${pick('month')}${pick('day')}${pick('year')}`;
}

export function isShortBookingCode(value) {
  return SHORT_CODE.test(String(value || '').trim());
}

export function isBookingReference(value) {
  const text = String(value || '').trim();
  return text.length > 0 && text.length <= 80 && (isShortBookingCode(text) || text.startsWith('WEB-'));
}

export function publicBookingId(booking) {
  return String(booking?.code || booking?.id || '');
}

function sequencePattern(prefix) {
  return new RegExp(`^${prefix}(\\d{2,3})$`);
}

async function highestSequence(prefix) {
  const pattern = sequencePattern(prefix);
  const rows = await Booking.find({ $or: [{ id: pattern }, { code: pattern }] }).select('id code').lean();
  let max = 0;
  for (const row of rows) {
    for (const value of [row.id, row.code]) {
      const match = pattern.exec(String(value || ''));
      if (match) max = Math.max(max, Number(match[1]));
    }
  }
  return max;
}

export async function proposeBookingCode(when = new Date()) {
  const prefix = bookingCodePrefix(when);
  const next = (await highestSequence(prefix)) + 1;
  if (next > 999) {
    const error = new Error('Could not allocate a booking id.');
    error.statusCode = 503;
    throw error;
  }
  const width = next > 99 ? 3 : 2;
  return `${prefix}${String(next).padStart(width, '0')}`;
}

function isCodeCollision(error) {
  if (error?.code !== 11000) return false;
  const key = error.keyPattern || {};
  if (key.id || key.code) return true;
  return /index: id_|index: code_|dup key: \{ id:|dup key: \{ code:/.test(String(error.message || ''));
}

export async function createBookingRecord(fields, when) {
  let lastError;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = await proposeBookingCode(when || fields.createdDate);
    try {
      return await Booking.create({ ...fields, id: code, code });
    } catch (error) {
      lastError = error;
      if (!isCodeCollision(error)) throw error;
    }
  }
  throw lastError;
}

export async function findBookingByReference(reference, extra = {}) {
  const value = String(reference || '').trim();
  if (!value) return null;
  return Booking.findOne({ ...extra, $or: [{ id: value }, { code: value }] });
}

export async function ensureBookingCodes() {
  const rows = await Booking.find({
    $or: [{ code: { $exists: false } }, { code: null }, { code: '' }]
  }).select('_id id createdDate createdAt').sort({ createdAt: 1 }).lean();
  let assigned = 0;
  for (const row of rows) {
    const preferred = isShortBookingCode(row.id) ? row.id : '';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const code = preferred && attempt === 0
        ? preferred
        : await proposeBookingCode(row.createdDate || row.createdAt);
      try {
        const updated = await Booking.updateOne(
          { _id: row._id, $or: [{ code: { $exists: false } }, { code: null }, { code: '' }] },
          { $set: { code } }
        );
        if (updated.modifiedCount) assigned += 1;
        break;
      } catch (error) {
        if (!isCodeCollision(error) || attempt === 5) throw error;
      }
    }
  }
  return assigned;
}
