import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Booking, WebsiteAccount } from '../models/index.js';
import { ENV } from '../config/env.js';
import { fail } from './localInventory.js';
import { sendGenericEmail } from './emailService.js';
import { sendMobileOtp } from './msg91.js';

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

export async function bookingsForGuest(guestId) {
  const account = await WebsiteAccount.findById(guestId);
  if (!account?.verified) throw fail('Sign in to see your bookings.', 401);
  const match = [];
  if (account.email) match.push({ email: account.email });
  if (account.phone) match.push({ phone: { $regex: account.phone.split('').join('\\D*') } });
  if (!match.length) return [];
  const rows = await Booking.find({ source: 'BookStayo Website', $or: match }).sort({ createdAt: -1 }).limit(50).lean();
  return rows.map(booking => ({
    reference: booking.id,
    property: booking.hotelName,
    roomType: booking.roomType,
    rooms: booking.quantity,
    checkin: booking.checkIn,
    checkout: booking.checkOut,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    total: booking.amount,
    amountDue: booking.balance
  }));
}

export function guestFromToken(header = '') {
  const token = String(header).startsWith('Bearer ') ? String(header).slice(7) : '';
  if (!token) throw fail('Sign in to see your bookings.', 401);
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET);
    if (decoded?.kind !== 'guest' || !decoded.id) throw fail('Sign in to see your bookings.', 401);
    return decoded;
  } catch (error) {
    if (error.statusCode) throw error;
    throw fail('Sign in to see your bookings.', 401);
  }
}
