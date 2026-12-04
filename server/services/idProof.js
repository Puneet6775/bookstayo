import { randomUUID } from 'node:crypto';
import { Booking, Guest, IdProof, WebsiteAccount } from '../models/index.js';
import { fail } from './localInventory.js';

export const ID_KINDS = ['Passport', 'Aadhaar', 'PAN', 'Driving licence', 'Voter ID', 'Other'];
const MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_FILES = 6;

export function phoneTail(value) {
  const digits = String(value || '').replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  return local.length >= 10 ? local.slice(-10) : '';
}

export function hasArrived(booking) {
  return booking?.status === 'CHECKED IN' || booking?.status === 'CHECKED OUT' || (booking?.stayLog || []).some(entry => entry.action === 'check-in');
}

export function inHotelScope(hotelId, scope) {
  if (scope == null) return true;
  if (scope === -1) return false;
  return Number(hotelId) === Number(scope);
}

function sameFile(mime, buffer) {
  if (mime === 'application/pdf') return buffer.subarray(0, 5).toString() === '%PDF-';
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8;
  if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === 'image/webp') return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  return false;
}

export function readIdUpload(body = {}) {
  const kind = String(body.kind || '').trim();
  if (!ID_KINDS.includes(kind)) throw fail('Choose an ID type.');
  const mime = String(body.mime || '').toLowerCase();
  if (!MIMES.has(mime)) throw fail('Upload a JPG, PNG, WEBP, or PDF.');
  const fileName = String(body.fileName || 'id-proof').replace(/[\\/:*?"<>|\r\n]/g, '').trim().slice(0, 120) || 'id-proof';
  const buffer = Buffer.from(String(body.data || ''), 'base64');
  if (!buffer.length || buffer.length > MAX_BYTES) throw fail('The ID file must be under 4 MB.');
  if (!sameFile(mime, buffer)) throw fail('That file does not match a JPG, PNG, WEBP, or PDF.');
  return { kind, mime, fileName, data: buffer, size: buffer.length };
}

export function proofView(doc) {
  return {
    id: doc.id,
    kind: doc.kind,
    fileName: doc.fileName || 'id-proof',
    mime: doc.mime || '',
    size: doc.size || 0,
    source: doc.uploadedBy === 'guest' ? 'profile' : 'hotel',
    bookingId: doc.bookingId || ''
  };
}

async function accountForStay(booking) {
  const email = String(booking?.email || '').trim().toLowerCase();
  const tail = phoneTail(booking?.phone);
  const query = [];
  if (email) query.push({ email });
  if (tail) query.push({ phone: { $regex: `${tail}$` } });
  if (!query.length) return null;
  return WebsiteAccount.findOne({ verified: true, $or: query });
}

async function customersForContact(email, phone) {
  const query = [];
  const normalised = String(email || '').trim().toLowerCase();
  const tail = phoneTail(phone);
  if (normalised) query.push({ email: normalised });
  if (tail) query.push({ phone: { $regex: `${tail}$` } });
  if (!query.length) return [];
  return Guest.find({ $or: query }).limit(20);
}

async function noteKind(guest, kind) {
  const current = String(guest.idDoc || '');
  if (current.split(',').map(part => part.trim()).includes(kind)) return;
  guest.idDoc = current ? `${current}, ${kind}` : kind;
  await guest.save();
}

export function profileDocumentViews(account) {
  return (account?.documents || []).map(item => ({
    kind: String(item?.kind || ''),
    number: String(item?.number || ''),
    nameOnDocument: String(item?.nameOnDocument || ''),
    status: 'On file'
  })).filter(item => item.kind && item.number);
}

export async function listProofViews(accountId) {
  const rows = await IdProof.find({ accountId: String(accountId) }).select('-data').sort({ createdAt: -1 }).limit(MAX_FILES * 2).lean();
  return rows.map(proofView);
}

export async function saveGuestProof(account, body) {
  const upload = readIdUpload(body);
  const accountId = String(account._id);
  const count = await IdProof.countDocuments({ accountId, uploadedBy: 'guest' });
  if (count >= MAX_FILES) throw fail('You can keep up to 6 ID files on your profile.');
  const customers = await customersForContact(account.email, account.phone);
  const saved = await IdProof.create({
    id: randomUUID(), ...upload, accountId, guestId: customers[0]?.id || '', bookingId: '', uploadedBy: 'guest'
  });
  await Promise.all(customers.map(guest => noteKind(guest, upload.kind)));
  return listProofViews(accountId).then(proofs => ({ proof: proofView(saved), proofs }));
}

export async function removeGuestProof(accountId, proofId) {
  const proof = await IdProof.findOne({ id: proofId, accountId: String(accountId), uploadedBy: 'guest' });
  if (!proof) throw fail('That ID file is not on your profile.', 404);
  await proof.deleteOne();
  return listProofViews(accountId);
}

export async function guestProofFile(accountId, proofId) {
  const proof = await IdProof.findOne({ id: proofId, accountId: String(accountId) });
  if (!proof) throw fail('That ID file is not on your profile.', 404);
  return proof;
}

export async function proofsForBooking(booking) {
  const account = await accountForStay(booking);
  const profile = account
    ? await IdProof.find({ accountId: String(account._id), uploadedBy: 'guest' }).select('-data').sort({ createdAt: -1 }).limit(MAX_FILES).lean()
    : [];
  const customer = booking?.guestId
    ? await IdProof.find({ guestId: booking.guestId, uploadedBy: { $ne: 'guest' } }).select('-data').sort({ createdAt: -1 }).limit(MAX_FILES).lean()
    : [];
  return {
    checkedIn: hasArrived(booking),
    documents: profileDocumentViews(account),
    profile: profile.map(proofView),
    customer: customer.map(proofView)
  };
}

export async function proofsForGuest(guest) {
  const own = await IdProof.find({ guestId: guest.id }).select('-data').sort({ createdAt: -1 }).limit(MAX_FILES).lean();
  const account = await accountForStay(guest);
  const profile = account
    ? await IdProof.find({ accountId: String(account._id), uploadedBy: 'guest' }).select('-data').sort({ createdAt: -1 }).limit(MAX_FILES).lean()
    : [];
  const seen = new Set();
  return {
    proofs: [...profile, ...own].filter(item => seen.has(item.id) ? false : seen.add(item.id)).map(proofView),
    documents: profileDocumentViews(account)
  };
}

async function customerForBooking(booking) {
  if (booking.guestId) {
    const existing = await Guest.findOne({ id: booking.guestId });
    if (existing) return existing;
  }
  const matches = await customersForContact(booking.email, booking.phone);
  const sameHotel = matches.find(guest => Number(guest.hotelId) === Number(booking.hotelId));
  if (sameHotel) return sameHotel;
  const id = booking.guestId || `G-${randomUUID()}`;
  const created = await Guest.create({
    id, hotelId: booking.hotelId, hotelName: booking.hotelName || '', name: booking.guest || 'Guest',
    email: String(booking.email || '').toLowerCase(), phone: booking.phone || '', totalStays: 0, totalSpent: 0
  });
  if (!booking.guestId) booking.guestId = created.id;
  return created;
}

export async function saveHotelProof(booking, body, staffName) {
  if (!hasArrived(booking)) throw fail('Record check-in before uploading an ID.');
  const upload = readIdUpload(body);
  const customer = await customerForBooking(booking);
  const count = await IdProof.countDocuments({ guestId: customer.id, uploadedBy: { $ne: 'guest' } });
  if (count >= MAX_FILES) throw fail('This guest already has 6 ID files from the hotel.');
  const account = await accountForStay(booking);
  const saved = await IdProof.create({
    id: randomUUID(), ...upload, accountId: account ? String(account._id) : '', guestId: customer.id,
    bookingId: booking.id, uploadedBy: staffName || 'Front desk'
  });
  await noteKind(customer, upload.kind);
  if (booking.isModified && booking.isModified()) await booking.save();
  return { proof: proofView(saved), ...(await proofsForBooking(booking)) };
}

export async function proofForHotel(proofId, scope) {
  const proof = await IdProof.findOne({ id: proofId });
  if (!proof) throw fail('That ID file was not found.', 404);
  if (proof.guestId) {
    const guest = await Guest.findOne({ id: proof.guestId }).select('hotelId').lean();
    if (guest && inHotelScope(guest.hotelId, scope)) return proof;
  }
  if (proof.bookingId) {
    const booking = await Booking.findOne({ id: proof.bookingId }).select('hotelId').lean();
    if (booking && inHotelScope(booking.hotelId, scope)) return proof;
  }
  if (proof.accountId && scope == null) return proof;
  if (proof.accountId) {
    const account = await WebsiteAccount.findById(proof.accountId).select('email phone').lean();
    const tail = phoneTail(account?.phone);
    const contact = [
      ...(account?.email ? [{ email: account.email }] : []),
      ...(tail ? [{ phone: { $regex: `${tail}$` } }] : [])
    ];
    const booking = contact.length && await Booking.findOne({
      ...(scope != null ? { hotelId: Number(scope) } : {}),
      $or: contact
    }).select('_id').lean();
    if (booking) return proof;
  }
  throw fail('That ID file is for another hotel.', 403);
}
