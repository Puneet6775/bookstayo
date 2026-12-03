import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { SmsLog } from '../models/index.js';
import '../config/env.js';

const OTP_URL = 'https://control.msg91.com/api/v5/otp';
const FLOW_URL = 'https://control.msg91.com/api/v5/flow';

// Widget id and token stay on the server. The public site does not load the MSG91 widget while test mode is on.
export function msg91Config() {
  const templateId = String(process.env.MSG91_TEMPLATE_ID || '').trim();
  const flag = String(process.env.MOBILE_OTP_TEST_MODE ?? 'true').trim().toLowerCase();
  return {
    authKey: String(process.env.MSG91_AUTH_KEY || '').trim(),
    templateId,
    widgetId: String(process.env.MSG91_WIDGET_ID || '').trim(),
    tokenAuth: String(process.env.MSG91_TOKEN_AUTH || '').trim(),
    bookingTemplateId: String(process.env.MSG91_BOOKING_TEMPLATE_ID || '').trim(),
    cancellationTemplateId: String(process.env.MSG91_CANCELLATION_TEMPLATE_ID || '').trim(),
    refundTemplateId: String(process.env.MSG91_REFUND_TEMPLATE_ID || '').trim(),
    enquiryTemplateId: String(process.env.MSG91_ENQUIRY_TEMPLATE_ID || '').trim(),
    quoteTemplateId: String(process.env.MSG91_QUOTE_TEMPLATE_ID || '').trim(),
    testMode: flag !== 'false' || !templateId
  };
}

export function msg91Mobile(value) {
  const digits = String(value || '').replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91')
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0')
      ? digits.slice(1)
      : digits;
  if (local.length === 10) return `91${local}`;
  if (local.length >= 11 && local.length <= 15) return local;
  return '';
}

function templateFor(cfg, kind) {
  const ids = {
    booking: cfg.bookingTemplateId,
    cancellation: cfg.cancellationTemplateId,
    refund: cfg.refundTemplateId,
    enquiry: cfg.enquiryTemplateId,
    quote: cfg.quoteTemplateId
  };
  return ids[kind] || '';
}

function fieldsOf(input) {
  const amount = input.amount == null || input.amount === '' ? '' : String(Math.round(Number(input.amount) || 0));
  return {
    name: String(input.name || 'Guest').slice(0, 80),
    hotel: String(input.hotelName || 'BookStayo').slice(0, 80),
    ref: String(input.reference || input.bookingId || '').slice(0, 40),
    checkin: String(input.checkIn || '').slice(0, 20),
    checkout: String(input.checkOut || '').slice(0, 20),
    room: String(input.room || '').slice(0, 80),
    amount
  };
}

function previewFor(kind, fields) {
  if (kind === 'otp') return 'Verification code';
  if (kind === 'booking') return `Booking confirmed for ${fields.name} at ${fields.hotel}. Ref ${fields.ref}, ${fields.checkin} to ${fields.checkout}, ${fields.room}.`;
  if (kind === 'cancellation') return `Booking ${fields.ref} at ${fields.hotel} for ${fields.name} is cancelled.`;
  if (kind === 'refund') return `Refund of Rs ${fields.amount} recorded for ${fields.name}, booking ${fields.ref} at ${fields.hotel}.`;
  if (kind === 'enquiry') return `Enquiry ${fields.ref} received from ${fields.name} for ${fields.hotel}.`;
  if (kind === 'quote') return `Quotation ${fields.ref} for ${fields.name} at ${fields.hotel} is ready.`;
  return kind;
}

async function record(entry) {
  try {
    if (mongoose.connection.readyState !== 1) return;
    await SmsLog.create({
      id: `SMS-${randomUUID()}`,
      hotelId: entry.hotelId,
      hotelName: entry.hotelName || '',
      tenantId: entry.tenantId || '',
      bookingId: entry.bookingId || '',
      invoiceId: entry.invoiceId || '',
      kind: entry.kind,
      recipient: entry.recipient,
      templateId: entry.templateId || '',
      body: String(entry.body || '').slice(0, 500),
      status: entry.status,
      messageId: entry.messageId || '',
      error: String(entry.error || '').slice(0, 300)
    });
  } catch (error) {
    console.error('SMS log failed:', error.message);
  }
}

async function postMsg91(url, authKey, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { authkey: authKey, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  const ok = response.ok && String(data.type || 'success').toLowerCase() !== 'error';
  return { ok, messageId: data.request_id || data.message || '', error: ok ? '' : (data.message || `MSG91 returned ${response.status}`) };
}

export async function sendMobileOtp({ phone, code }) {
  const cfg = msg91Config();
  const mobile = msg91Mobile(phone);
  if (!mobile) return { delivered: false, testMode: false, reason: 'no-phone' };
  if (cfg.testMode || !cfg.authKey) {
    await record({ kind: 'otp', recipient: mobile, templateId: cfg.templateId, body: 'Verification code', status: 'TEST' });
    return { delivered: false, testMode: true };
  }
  try {
    const result = await postMsg91(OTP_URL, cfg.authKey, { template_id: cfg.templateId, mobile, otp: String(code), otp_expiry: 10 });
    await record({ kind: 'otp', recipient: mobile, templateId: cfg.templateId, body: 'Verification code', status: result.ok ? 'SENT' : 'FAILED', messageId: result.messageId, error: result.error });
    return { delivered: result.ok, testMode: false };
  } catch (error) {
    await record({ kind: 'otp', recipient: mobile, templateId: cfg.templateId, body: 'Verification code', status: 'FAILED', error: error.message });
    return { delivered: false, testMode: false };
  }
}

export async function notifyGuest(input = {}) {
  const cfg = msg91Config();
  const mobile = msg91Mobile(input.phone);
  const fields = fieldsOf(input);
  const preview = previewFor(input.kind, fields);
  const base = {
    kind: input.kind,
    recipient: mobile,
    hotelId: input.hotelId,
    hotelName: input.hotelName,
    tenantId: input.tenantId,
    bookingId: input.bookingId || input.reference || '',
    invoiceId: input.invoiceId || '',
    body: preview
  };
  if (!mobile) return { sent: false, status: 'SKIPPED', reason: 'no-phone' };
  const templateId = templateFor(cfg, input.kind);
  if (cfg.testMode) {
    await record({ ...base, templateId, status: 'TEST' });
    return { sent: false, status: 'TEST', testMode: true };
  }
  if (!templateId || !cfg.authKey) {
    await record({ ...base, templateId, status: 'SKIPPED', error: 'Template id is not set.' });
    return { sent: false, status: 'SKIPPED' };
  }
  try {
    const result = await postMsg91(FLOW_URL, cfg.authKey, {
      template_id: templateId,
      short_url: '0',
      recipients: [{
        mobiles: mobile,
        name: fields.name,
        hotel: fields.hotel,
        ref: fields.ref,
        checkin: fields.checkin,
        checkout: fields.checkout,
        room: fields.room,
        amount: fields.amount,
        VAR1: fields.name,
        VAR2: fields.hotel,
        VAR3: fields.ref,
        VAR4: fields.checkin,
        VAR5: fields.checkout,
        VAR6: fields.room || fields.amount
      }]
    });
    await record({ ...base, templateId, status: result.ok ? 'SENT' : 'FAILED', messageId: result.messageId, error: result.error });
    return { sent: result.ok, status: result.ok ? 'SENT' : 'FAILED' };
  } catch (error) {
    await record({ ...base, templateId, status: 'FAILED', error: error.message });
    return { sent: false, status: 'FAILED' };
  }
}

export function textGuest(input) {
  if (!msg91Mobile(input?.phone)) return;
  notifyGuest(input).catch(error => console.error('Guest text failed:', error.message));
}

// Unpaid checkout holds are not stays. Pay-at-property and desk bookings have no hold.
export function canTextCancellation(booking) {
  if (!booking || !msg91Mobile(booking.phone)) return false;
  if (booking.paymentStatus === 'FAILED') return false;
  if (booking.holdExpiresAt && booking.paymentStatus !== 'PAID' && booking.paymentStatus !== 'PARTIAL') return false;
  return true;
}
