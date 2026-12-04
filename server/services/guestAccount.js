import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Booking, Hotel, Invoice, WebsiteAccount } from '../models/index.js';
import { canTextCancellation, textGuest } from './msg91.js';
import { ENV } from '../config/env.js';
import { fail } from './localInventory.js';
import { sendGenericEmail } from './emailService.js';
import { sendMobileOtp } from './msg91.js';
import { findBookingByReference, publicBookingId } from './bookingCode.js';
import { ensureInvoiceIdentity, invoiceIsSettled, publicInvoiceNumber } from './invoiceCode.js';
import { guestProofFile, listProofViews, removeGuestProof, saveGuestProof } from './idProof.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_MS = 10 * 60 * 1000;

export function phoneDigits(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function registrationInput(body = {}) {
  const name = String(body.name || '').trim();
  const password = String(body.password || '');
  const email = String(body.email || '').trim().toLowerCase();
  const phone = phoneDigits(body.phone);
  if (name.length < 2 || name.length > 150) throw fail('Enter your name.');
  if (password.length < 8 || password.length > 72) throw fail('Use a password of at least 8 characters.');
  if (email && (!EMAIL.test(email) || email.length > 254)) throw fail('Enter a valid email address.');
  if (String(body.phone || '').trim() && (phone.length < 10 || phone.length > 15)) throw fail('Enter a valid phone number.');
  if (!email && phone.length < 10) throw fail('Enter an email or a phone number.');
  let channel = body.channel === 'phone' ? 'phone' : body.channel === 'email' ? 'email' : (email ? 'email' : 'phone');
  if (channel === 'email' && !email) throw fail('Add an email to verify by email, or choose your phone.');
  if (channel === 'phone' && phone.length < 10) throw fail('Add a phone number to verify by phone, or choose email.');
  return { name, password, email, phone: phone.length >= 10 ? phone : '', channel };
}

export function parseUserId(value) {
  const raw = String(value || '').trim();
  if (!raw) throw fail('Enter the email or phone number you registered with.');
  if (raw.includes('@')) {
    const email = raw.toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) throw fail('Enter the email or phone number you registered with.');
    return { email, phone: '' };
  }
  const phone = phoneDigits(raw);
  if (phone.length < 10 || phone.length > 15) throw fail('Enter the email or phone number you registered with.');
  return { email: '', phone };
}

export function hashCode(code, secret = ENV.JWT_SECRET) {
  return createHash('sha256').update(`${secret}:${code}`).digest('hex');
}

export function codesMatch(code, hash, secret = ENV.JWT_SECRET) {
  const next = Buffer.from(hashCode(String(code || '').trim(), secret));
  const saved = Buffer.from(String(hash || ''));
  return next.length === saved.length && timingSafeEqual(next, saved);
}

function freshCode() {
  const code = String(randomInt(100000, 1000000));
  return { code, verifyCodeHash: hashCode(code), verifyExpires: new Date(Date.now() + CODE_MS) };
}

async function deliverCode({ channel, email, phone, name, code }) {
  const liveEmail = channel === 'email' && process.env.SMTP_USER && process.env.SMTP_PASS;
  if (liveEmail) {
    const sent = await sendGenericEmail({
      to: email,
      subject: 'Your BookStayo verification code',
      text: `Hello ${name}, your BookStayo verification code is ${code}. It expires in 10 minutes.`,
      html: `<p>Hello ${name},</p><p>Your BookStayo verification code is <strong>${code}</strong>. It expires in 10 minutes.</p>`
    });
    if (sent.success) return { delivered: true, channel };
  }
  if (channel === 'phone') {
    const result = await sendMobileOtp({ phone, code, name });
    if (result.delivered) return { delivered: true, channel, testMode: false };
    if (result.testMode) return { delivered: false, channel, devCode: code, testMode: true };
    if (process.env.SMS_WEBHOOK_URL) {
      const response = await fetch(process.env.SMS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, text: `Your BookStayo verification code is ${code}. It expires in 10 minutes.` })
      });
      if (response.ok) return { delivered: true, channel, testMode: false };
    }
  }
  if (process.env.NODE_ENV === 'production') {
    throw fail(channel === 'phone'
      ? 'Text verification is not available yet. Verify with your email instead.'
      : 'Email verification is not available yet. Verify with your phone instead.');
  }
  return { delivered: false, channel, devCode: code };
}

function tokenFor(account) {
  return jwt.sign({ kind: 'guest', id: String(account._id), name: account.name }, ENV.JWT_SECRET, { expiresIn: '30d' });
}

function publicAccount(account) {
  return { name: account.name, email: account.email || '', phone: account.phone || '' };
}

async function claimIdentity({ email, phone }) {
  const [byEmail, byPhone] = await Promise.all([
    email ? WebsiteAccount.findOne({ email }) : null,
    phone ? WebsiteAccount.findOne({ phone }) : null
  ]);
  if (byEmail && byPhone && String(byEmail._id) !== String(byPhone._id)) throw fail('That email and phone are already used on different accounts.', 409);
  const existing = byEmail || byPhone;
  if (existing?.verified) throw fail('An account already uses that email or phone. Sign in instead.', 409);
  if (existing) await existing.deleteOne();
}

export async function registerAccount(body) {
  const input = registrationInput(body);
  await claimIdentity(input);
  const { code, verifyCodeHash, verifyExpires } = freshCode();
  const account = await WebsiteAccount.create({
    name: input.name,
    ...(input.email ? { email: input.email } : {}),
    ...(input.phone ? { phone: input.phone } : {}),
    passwordHash: await bcrypt.hash(input.password, 10),
    verified: false,
    verifyChannel: input.channel,
    verifyCodeHash,
    verifyExpires
  });
  const delivery = await deliverCode({ channel: input.channel, email: input.email, phone: input.phone, name: input.name, code });
  return { userId: input.channel === 'email' ? input.email : input.phone, accountId: String(account._id), ...delivery };
}

export async function resendCode(body) {
  const id = parseUserId(body.userId);
  const account = await WebsiteAccount.findOne(id.email ? { email: id.email } : { phone: id.phone });
  if (!account) throw fail('Create an account first.');
  const channel = body.channel === 'phone' || body.channel === 'email' ? body.channel : account.verifyChannel;
  if (channel === 'email' && !account.email) throw fail('This account has no email. Verify with your phone.');
  if (channel === 'phone' && !account.phone) throw fail('This account has no phone number. Verify with your email.');
  const { code, verifyCodeHash, verifyExpires } = freshCode();
  account.verifyChannel = channel;
  account.verifyCodeHash = verifyCodeHash;
  account.verifyExpires = verifyExpires;
  await account.save();
  const delivery = await deliverCode({ channel, email: account.email, phone: account.phone, name: account.name, code });
  return { userId: channel === 'email' ? account.email : account.phone, ...delivery };
}

async function issueLoginCode(account, channel) {
  const { code, verifyCodeHash, verifyExpires } = freshCode();
  account.verifyChannel = channel;
  account.verifyCodeHash = verifyCodeHash;
  account.verifyExpires = verifyExpires;
  await account.save();
  const delivery = await deliverCode({ channel, email: account.email, phone: account.phone, name: account.name, code });
  const userId = channel === 'email' ? account.email : account.phone;
  return { userId, needsName: false, created: false, ...delivery };
}

async function createOtpAccount({ name, email, phone, channel }) {
  const issued = freshCode();
  const account = await WebsiteAccount.create({
    name,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    passwordHash: await bcrypt.hash(randomBytes(24).toString('hex'), 10),
    verified: false,
    verifyChannel: channel,
    verifyCodeHash: issued.verifyCodeHash,
    verifyExpires: issued.verifyExpires
  });
  const delivery = await deliverCode({ channel, email, phone, name, code: issued.code });
  return { userId: channel === 'email' ? email : phone, needsName: false, created: true, ...delivery };
}

export async function requestPhoneOtp(body) {
  const phone = phoneDigits(body.phone);
  if (phone.length < 10 || phone.length > 15) throw fail('Enter a valid phone number.');
  let account = await WebsiteAccount.findOne({ phone });
  if (!account) {
    const name = String(body.name || '').trim();
    if (name.length < 2 || name.length > 150) return { needsName: true, phone };
    try {
      return await createOtpAccount({ name, email: '', phone, channel: 'phone' });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      account = await WebsiteAccount.findOne({ phone });
      if (!account) throw error;
    }
  }
  return issueLoginCode(account, 'phone');
}

export async function requestEmailOtp(body) {
  const email = String(body.email || '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) throw fail('Enter a valid email address.');
  let account = await WebsiteAccount.findOne({ email });
  if (!account) {
    const name = String(body.name || '').trim();
    if (name.length < 2 || name.length > 150) return { needsName: true, email };
    try {
      return await createOtpAccount({ name, email, phone: '', channel: 'email' });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      account = await WebsiteAccount.findOne({ email });
      if (!account) throw error;
    }
  }
  return issueLoginCode(account, 'email');
}

export async function requestLoginOtp(body) {
  if (body.channel === 'email' || (body.email && !body.phone)) return requestEmailOtp(body);
  return requestPhoneOtp(body);
}

export async function verifyAccount(body) {
  const id = parseUserId(body.userId);
  const account = await WebsiteAccount.findOne(id.email ? { email: id.email } : { phone: id.phone });
  if (!account || !account.verifyCodeHash) throw fail('Create an account first.');
  if (!account.verifyExpires || account.verifyExpires < new Date()) throw fail('That code has expired. Send a new one.');
  if (!codesMatch(body.code, account.verifyCodeHash)) throw fail('That code is not right.');
  account.verified = true;
  if (account.verifyChannel === 'email') account.emailVerified = true;
  if (account.verifyChannel === 'phone') account.phoneVerified = true;
  account.verifyCodeHash = '';
  account.verifyExpires = null;
  await account.save();
  return { token: tokenFor(account), account: publicAccount(account) };
}

export async function loginAccount(body) {
  const id = parseUserId(body.userId);
  const password = String(body.password || '');
  if (!password) throw fail('Enter your password.');
  const account = await WebsiteAccount.findOne(id.email ? { email: id.email } : { phone: id.phone });
  if (!account || !(await bcrypt.compare(password, account.passwordHash))) throw fail('Those sign-in details are not right.', 401);
  if (!account.verified) {
    const error = fail('Verify your email or phone before you sign in.', 403);
    error.code = 'unverified';
    error.userId = id.email || id.phone;
    throw error;
  }
  return { token: tokenFor(account), account: publicAccount(account) };
}

const GENDERS = ['', 'Male', 'Female', 'Other'];
const MARITAL = ['', 'Single', 'Married'];
const DOCUMENT_KINDS = ['Passport', 'Aadhaar', 'PAN', 'Driving licence', 'Voter ID', 'Other'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function optionalDate(value, label) {
  const date = String(value || '').trim();
  if (date && !DATE.test(date)) throw fail(`Enter ${label} as a date.`);
  return date;
}

function cleanDocuments(list) {
  if (list == null) return undefined;
  if (!Array.isArray(list) || list.length > 6) throw fail('You can save up to 6 documents.');
  return list.map(item => {
    const kind = String(item?.kind || '');
    const number = String(item?.number || '').trim();
    const nameOnDocument = String(item?.nameOnDocument || '').trim();
    if (!DOCUMENT_KINDS.includes(kind)) throw fail('Choose a document type.');
    if (number.length < 4 || number.length > 30) throw fail('Enter the document number.');
    if (nameOnDocument.length < 2 || nameOnDocument.length > 150) throw fail('Enter the name on the document.');
    return { kind, number, nameOnDocument };
  });
}

function cleanTravellers(list) {
  if (list == null) return undefined;
  if (!Array.isArray(list) || list.length > 8) throw fail('You can save up to 8 travellers.');
  return list.map(item => {
    const name = String(item?.name || '').trim();
    const gender = String(item?.gender || '');
    const relationship = String(item?.relationship || '').trim();
    const documentKind = String(item?.documentKind || '');
    const documentNumber = String(item?.documentNumber || '').trim();
    if (name.length < 2 || name.length > 150) throw fail('Enter the traveller’s name.');
    if (!GENDERS.includes(gender)) throw fail('Choose a gender for each traveller.');
    if (relationship.length > 40) throw fail('Keep the relationship short.');
    if (documentKind && !DOCUMENT_KINDS.includes(documentKind)) throw fail('Choose a document type for the traveller.');
    if (documentNumber && (documentNumber.length < 4 || documentNumber.length > 30)) throw fail('Enter the traveller’s document number.');
    return { name, gender, birthday: optionalDate(item?.birthday, 'the traveller birthday'), relationship, documentKind, documentNumber };
  });
}

export function profilePatch(body = {}) {
  const patch = {};
  if (body.name != null) {
    const name = String(body.name).trim();
    if (name.length < 2 || name.length > 150) throw fail('Enter your name.');
    patch.name = name;
  }
  if (body.gender != null) {
    const gender = String(body.gender);
    if (!GENDERS.includes(gender)) throw fail('Choose a gender.');
    patch.gender = gender;
  }
  if (body.birthday != null) patch.birthday = optionalDate(body.birthday, 'your birthday');
  if (body.nationality != null) {
    const nationality = String(body.nationality).trim();
    if (nationality.length > 60) throw fail('Keep the nationality short.');
    patch.nationality = nationality;
  }
  if (body.maritalStatus != null) {
    const maritalStatus = String(body.maritalStatus);
    if (!MARITAL.includes(maritalStatus)) throw fail('Choose a marital status.');
    patch.maritalStatus = maritalStatus;
  }
  if (body.address != null) {
    const address = String(body.address).trim();
    if (address.length > 300) throw fail('Keep the address shorter.');
    patch.address = address;
  }
  const documents = cleanDocuments(body.documents);
  if (documents) patch.documents = documents;
  const travellers = cleanTravellers(body.travellers);
  if (travellers) patch.travellers = travellers;
  if (body.wishlist != null) {
    if (!Array.isArray(body.wishlist) || body.wishlist.length > 40) throw fail('The wishlist is too long.');
    patch.wishlist = [...new Set(body.wishlist.map(id => String(id || '').trim().slice(0, 80)).filter(Boolean))].slice(0, 40);
  }
  return patch;
}

function verifiedContact(account) {
  return {
    emailVerified: Boolean(account.email && (account.emailVerified || (account.verified && account.verifyChannel === 'email'))),
    phoneVerified: Boolean(account.phone && (account.phoneVerified || (account.verified && account.verifyChannel === 'phone')))
  };
}

export function publicProfile(account) {
  return {
    name: account.name,
    email: account.email || '',
    phone: account.phone || '',
    ...verifiedContact(account),
    gender: account.gender || '',
    birthday: account.birthday || '',
    nationality: account.nationality || '',
    maritalStatus: account.maritalStatus || '',
    address: account.address || '',
    documents: (account.documents || []).map(item => ({ kind: item.kind, number: item.number, nameOnDocument: item.nameOnDocument, status: 'On file' })),
    travellers: (account.travellers || []).map(item => ({
      name: item.name, gender: item.gender || '', birthday: item.birthday || '', relationship: item.relationship || '', documentKind: item.documentKind || '', documentNumber: item.documentNumber || ''
    })),
    wishlist: account.wishlist || []
  };
}

async function verifiedAccount(guestId) {
  const account = await WebsiteAccount.findById(guestId);
  if (!account?.verified) throw fail('Sign in to see your profile.', 401);
  return account;
}

async function profileWithProofs(account) {
  const profile = publicProfile(account);
  profile.idProofs = await listProofViews(account._id);
  return profile;
}

export async function getProfile(guestId) {
  return profileWithProofs(await verifiedAccount(guestId));
}

export async function saveProfile(guestId, body) {
  const account = await verifiedAccount(guestId);
  Object.assign(account, profilePatch(body));
  await account.save();
  return { profile: await profileWithProofs(account), token: tokenFor(account) };
}

export async function addGuestIdProof(guestId, body) {
  const account = await verifiedAccount(guestId);
  return saveGuestProof(account, body);
}

export async function deleteGuestIdProof(guestId, proofId) {
  const account = await verifiedAccount(guestId);
  return { proofs: await removeGuestProof(account._id, proofId) };
}

export async function openGuestIdProof(guestId, proofId) {
  const account = await verifiedAccount(guestId);
  return guestProofFile(account._id, proofId);
}

export async function changePassword(guestId, body) {
  const account = await verifiedAccount(guestId);
  const next = String(body.next || '');
  const current = String(body.current || '');
  if (next.length < 8 || next.length > 72) throw fail('Use a password of at least 8 characters.');
  if (current && !(await bcrypt.compare(current, account.passwordHash))) throw fail('The current password is not right.', 401);
  account.passwordHash = await bcrypt.hash(next, 10);
  await account.save();
  return { updated: true };
}

function ownsBooking(account, booking) {
  if (account.email && String(booking.email || '').toLowerCase() === account.email) return true;
  return Boolean(account.phone && phoneDigits(booking.phone) === account.phone);
}

export function guestInvoice(invoice, hotel) {
  if (!invoice) return null;
  return {
    id: publicInvoiceNumber(invoice),
    date: invoice.date || '',
    guestAddress: invoice.guestAddress || '',
    items: (invoice.items || []).map(item => ({ desc: String(item.desc || 'Accommodation'), amount: Number(item.amount || 0) })),
    subtotal: Number(invoice.subtotal || 0),
    taxRate: Number(invoice.taxRate || 0),
    tax: Number(invoice.tax || 0),
    discount: Number(invoice.discount || 0),
    total: Number(invoice.total || 0),
    paidAmount: Number(invoice.paidAmount || 0),
    balance: Number(invoice.balance || 0),
    gstin: invoice.gstin || hotel?.gstin || '',
    status: invoice.status || ''
  };
}

function bookingView(booking, invoice, hotel) {
  const created = booking.createdDate || (booking.createdAt ? new Date(booking.createdAt).toISOString().slice(0, 10) : '');
  return {
    reference: publicBookingId(booking),
    property: booking.hotelName,
    guest: booking.guest || '',
    phone: booking.phone || '',
    email: booking.email || '',
    roomType: booking.roomType,
    roomNumber: booking.roomNumber,
    rooms: booking.quantity,
    checkin: booking.checkIn,
    checkout: booking.checkOut,
    checkInTime: booking.checkInTime || '14:00',
    checkOutTime: booking.checkOutTime || '11:00',
    nights: booking.nights,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    total: booking.amount,
    paid: booking.paidAmount,
    amountDue: booking.balance,
    refundStatus: booking.refundStatus || '',
    changeRequest: booking.changeRequest || '',
    createdDate: created,
    hotelPhone: hotel?.phone || '',
    hotelEmail: hotel?.email || '',
    hotelAddress: hotel?.address || '',
    hotelGstin: hotel?.gstin || '',
    invoice: invoiceIsSettled(invoice) ? guestInvoice(invoice, hotel) : null
  };
}

async function presentBookings(rows) {
  const ids = rows.map(row => row.id).filter(Boolean);
  const hotelIds = [...new Set(rows.map(row => row.hotelId).filter(id => id != null).map(Number))];
  const [invoices, hotels] = await Promise.all([
    ids.length ? Invoice.find({ bookingId: { $in: ids } }).select('id code bookingId date guestAddress items subtotal taxRate tax discount total paidAmount balance gstin status').lean() : [],
    hotelIds.length ? Hotel.find({ hotelId: { $in: hotelIds } }).select('hotelId address phone email gstin').lean() : []
  ]);
  const prepared = [];
  for (const item of invoices) prepared.push(publicInvoiceNumber(item) ? item : await ensureInvoiceIdentity(item));
  const invoiceByBooking = new Map(prepared.map(item => [item.bookingId, item]));
  const hotelById = new Map(hotels.map(item => [Number(item.hotelId), item]));
  return rows.map(booking => bookingView(booking, invoiceByBooking.get(booking.id), hotelById.get(Number(booking.hotelId))));
}

export async function cancelGuestBooking(guestId, reference) {
  const account = await verifiedAccount(guestId);
  const booking = await findBookingByReference(reference, { source: 'BookStayo Website' });
  if (!booking || !ownsBooking(account, booking)) throw fail('That booking is not on this profile.', 404);
  if (booking.status !== 'EXPECTED') throw fail('This stay can no longer be cancelled here.');
  const paid = booking.paymentStatus === 'PAID' || booking.paymentStatus === 'PARTIAL' || Number(booking.paidAmount) > 0;
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'EXPECTED' },
    { $set: { status: 'CANCELLED', ...(booking.paymentStatus === 'PENDING' ? { paymentStatus: 'FAILED' } : {}), ...(paid ? { refundStatus: 'Requested' } : {}) }, $unset: { websiteRequestKey: 1, holdExpiresAt: 1 } },
    { new: true }
  );
  if (!updated) throw fail('This stay can no longer be cancelled here.');
  if (canTextCancellation(updated)) {
    textGuest({ kind: 'cancellation', phone: updated.phone, name: updated.guest, hotelName: updated.hotelName, hotelId: updated.hotelId, tenantId: updated.tenantId, bookingId: updated.id, reference: publicBookingId(updated), checkIn: updated.checkIn, checkOut: updated.checkOut, room: updated.roomType, amount: updated.amount });
  }
  const [view] = await presentBookings([updated]);
  return view;
}

export async function requestGuestChange(guestId, reference, note) {
  const text = String(note || '').trim();
  if (text.length < 4 || text.length > 500) throw fail('Tell us what you would like to change.');
  const account = await verifiedAccount(guestId);
  const booking = await findBookingByReference(reference, { source: 'BookStayo Website' });
  if (!booking || !ownsBooking(account, booking)) throw fail('That booking is not on this profile.', 404);
  if (booking.status !== 'EXPECTED') throw fail('This stay can no longer be changed here.');
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'EXPECTED' },
    { $set: { changeRequest: text } },
    { new: true }
  );
  if (!updated) throw fail('This stay can no longer be changed here.');
  const [view] = await presentBookings([updated]);
  return view;
}

export async function bookingsForGuest(guestId) {
  const account = await WebsiteAccount.findById(guestId);
  if (!account?.verified) throw fail('Sign in to see your bookings.', 401);
  const match = [];
  if (account.email) match.push({ email: account.email });
  if (account.phone) match.push({ phone: { $regex: account.phone.split('').join('\\D*') } });
  if (!match.length) return [];
  const rows = await Booking.find({ source: 'BookStayo Website', $or: match }).sort({ createdAt: -1 }).limit(50).lean();
  return presentBookings(rows);
}

export function guestFromToken(header = '') {
  const token = String(header).startsWith('Bearer ') ? String(header).slice(7) : '';
  if (!token) throw fail('Sign in to see your bookings.', 401);
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET);
    if (decoded?.kind !== 'guest' || !/^[a-f\d]{24}$/i.test(String(decoded.id || ''))) throw fail('Sign in to see your bookings.', 401);
    return decoded;
  } catch (error) {
    if (error.statusCode) throw error;
    throw fail('Sign in to see your bookings.', 401);
  }
}
