import { randomBytes } from 'node:crypto';
import { Invoice } from '../models/index.js';
import { bookingCodePrefix } from './bookingCode.js';

const SHORT_INVOICE = /^IN\d{8,9}$/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function invoiceCodePrefix(when = new Date()) {
  return `IN${bookingCodePrefix(when).slice(2)}`;
}

export function isShortInvoiceCode(value) {
  return SHORT_INVOICE.test(String(value || '').trim());
}

export function publicInvoiceNumber(invoice) {
  const code = String(invoice?.code || '').trim();
  if (code && !UUID.test(code) && code.length <= 20) return code;
  const id = String(invoice?.id || '').trim();
  if (!id || UUID.test(id) || id.length > 20) return '';
  return id;
}

export function newShareToken() {
  return randomBytes(18).toString('base64url');
}

function sequencePattern(prefix) {
  return new RegExp(`^${prefix}(\\d{2,3})$`);
}

async function highestSequence(prefix) {
  const pattern = sequencePattern(prefix);
  const rows = await Invoice.find({ $or: [{ id: pattern }, { code: pattern }] }).select('id code').lean();
  let max = 0;
  for (const row of rows) {
    for (const value of [row.id, row.code]) {
      const match = pattern.exec(String(value || ''));
      if (match) max = Math.max(max, Number(match[1]));
    }
  }
  return max;
}

export async function proposeInvoiceCode(when = new Date()) {
  const prefix = invoiceCodePrefix(when);
  const next = (await highestSequence(prefix)) + 1;
  if (next > 999) {
    const error = new Error('Could not allocate an invoice number.');
    error.statusCode = 503;
    throw error;
  }
  const width = next > 99 ? 3 : 2;
  return `${prefix}${String(next).padStart(width, '0')}`;
}

function isCodeCollision(error) {
  return error?.code === 11000;
}

export async function createInvoiceRecord(fields, when) {
  let lastError;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = await proposeInvoiceCode(when || fields.date);
    try {
      return await Invoice.create({ ...fields, id: code, code, shareToken: fields.shareToken || newShareToken() });
    } catch (error) {
      lastError = error;
      if (!isCodeCollision(error)) throw error;
    }
  }
  throw lastError;
}

export async function ensureInvoiceIdentity(invoice) {
  const doc = invoice?.save ? invoice : await Invoice.findOne({ id: invoice?.id });
  if (!doc) return invoice;
  const hadCode = isShortInvoiceCode(doc.code) || (isShortInvoiceCode(doc.id) && doc.code === doc.id);
  if (!doc.code) {
    doc.code = isShortInvoiceCode(doc.id) ? doc.id : await proposeInvoiceCode(doc.date || doc.createdAt);
  } else if (!isShortInvoiceCode(doc.code) && (UUID.test(doc.code) || doc.code.length > 20)) {
    doc.code = await proposeInvoiceCode(doc.date || doc.createdAt);
  }
  if (!doc.shareToken) doc.shareToken = newShareToken();
  if (!hadCode || doc.isModified('code') || doc.isModified('shareToken')) {
    try {
      await doc.save();
    } catch (error) {
      if (!isCodeCollision(error)) throw error;
      doc.code = await proposeInvoiceCode(doc.date || doc.createdAt);
      doc.shareToken = newShareToken();
      await doc.save();
    }
  }
  return doc;
}

export function invoiceIsSettled(invoice) {
  const status = String(invoice?.status || '').trim().toLowerCase();
  if (status === 'unpaid') return false;
  if (status === 'paid' || status === 'partial') return true;
  return Number(invoice?.paidAmount) > 0;
}

export async function removeUnpaidInvoices() {
  const rows = await Invoice.find({
    $or: [
      { status: { $in: ['Unpaid', 'unpaid', 'UNPAID'] } },
      {
        $and: [
          { $or: [{ paidAmount: { $exists: false } }, { paidAmount: null }, { paidAmount: { $lte: 0 } }] },
          { status: { $nin: ['Paid', 'paid', 'PAID', 'Partial', 'partial', 'PARTIAL'] } }
        ]
      }
    ]
  }).select('_id');
  if (!rows.length) return 0;
  const result = await Invoice.deleteMany({ _id: { $in: rows.map((row) => row._id) } });
  return result.deletedCount || 0;
}

export async function ensureInvoiceCodes() {
  const rows = await Invoice.find({
    $or: [
      { code: { $exists: false } }, { code: null }, { code: '' },
      { shareToken: { $exists: false } }, { shareToken: null }, { shareToken: '' }
    ]
  }).select('_id id code shareToken date createdAt').sort({ createdAt: 1 });
  let assigned = 0;
  for (const row of rows) {
    const before = row.code;
    await ensureInvoiceIdentity(row);
    if (row.code && row.code !== before) assigned += 1;
  }
  return assigned;
}

export function publicOrigin(req) {
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  if (!host) return 'https://bookstayo.onrender.com';
  return `${proto}://${host}`;
}
