import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInvoicePdf, confirmationText, invoiceFileName, publicBookingId } from './bookingDocument.js';

const booking = {
  id: 'WEB-1',
  guest: 'Webnest Media',
  phone: '+918373907868',
  email: 'guest@example.com',
  hotelName: 'Sansa by the Woods',
  roomNumber: 'H1-R9',
  roomType: 'Arya Quadruple',
  checkIn: '2026-12-04',
  checkOut: '2026-12-05',
  checkInTime: '14:00',
  checkOutTime: '11:00',
  nights: 1,
  amount: 11760,
  paidAmount: 11760,
  balance: 0,
  paymentStatus: 'PAID'
};

test('confirmation names the stay, the assigned room and the invoice total', () => {
  const text = confirmationText(booking, { id: 'INV-1', total: 11760 }, { phone: '+91 70377 24266' });
  assert.match(text, /4 Dec 2026 at 14:00 to 5 Dec 2026 at 11:00/);
  assert.match(text, /H1-R9 · Arya Quadruple/);
  assert.match(text, /Rs 11,760/);
  assert.match(text, /INV-1/);
  assert.doesNotMatch(text, /attached/i);
  assert.match(text, /70377 24266|7037724266|\+91 70377 24266/);
});

test('a placeholder hotel phone is replaced by the published contact number', () => {
  const text = confirmationText(booking, { id: 'INV-1', total: 11760 }, { phone: '+91 98765 43210', publishedPhone: '+91 70377 24266' });
  assert.match(text, /\+91 70377 24266/);
  assert.doesNotMatch(text, /98765 43210/);
});

test('the short booking code is the reference guests see', () => {
  const text = confirmationText({ ...booking, code: 'BS12042601' }, { id: 'INV-1', total: 11760 }, { phone: '+91 70377 24266' });
  assert.match(text, /Booking reference: BS12042601/);
  assert.doesNotMatch(text, /WEB-1/);
  assert.equal(publicBookingId({ id: 'WEB-ffd13bee-8276-495a-a66-b87c48332fac', code: 'BS12042601' }), 'BS12042601');
});

test('whatsapp confirmation includes a download link and hides a long invoice id', () => {
  const longId = 'INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c';
  const text = confirmationText(
    { ...booking, code: 'BS12042601' },
    { id: longId, code: 'IN12042601', total: 11760 },
    { phone: '+91 70377 24266' },
    'https://bookstayo.onrender.com/api/invoices/share/example-token'
  );
  assert.match(text, /Invoice IN12042601/);
  assert.match(text, /To download your invoice, click here:\nhttps:\/\/bookstayo\.onrender\.com\/api\/invoices\/share\/example-token/);
  assert.doesNotMatch(text, /cad329b4/);
});

test('invoice pdf is a hotel tax invoice', () => {
  const pdf = new TextDecoder().decode(buildInvoicePdf(booking, {
    id: 'INV-1', total: 11760, subtotal: 10500, tax: 1260, taxRate: 12, gstin: '29ABCDE1234F1Z5'
  }, { phone: '7037724266', address: 'Woods Road, Manali', gstin: '29ABCDE1234F1Z5' }));
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /Sansa by the Woods/);
  assert.match(pdf, /TAX INVOICE/);
  assert.match(pdf, /Webnest Media/);
  assert.match(pdf, /H1-R9/);
  assert.match(pdf, /10,500/);
  assert.match(pdf, /11,760/);
  assert.match(pdf, /CGST 6%/);
  assert.match(pdf, /29ABCDE1234F1Z5/);
  assert.match(pdf, /Woods Road, Manali/);
  assert.doesNotMatch(pdf, /BookStayo booking confirmation/);
  assert.match(pdf, /Powered by BookStayo/);
  assert.match(pdf, /bookstayo\.com/);
  assert.match(pdf, /%%EOF/);
});

test('a long invoice id is replaced by the short invoice number', () => {
  const longId = 'INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c';
  const pdf = new TextDecoder().decode(buildInvoicePdf(
    { ...booking, code: 'BS12042601' },
    { id: longId, code: 'IN12042601', total: 11760, subtotal: 11760, tax: 0 },
    { phone: '7037724266' }
  ));
  assert.match(pdf, /IN12042601/);
  assert.doesNotMatch(pdf, /cad329b4/);
  assert.match(pdf, /Powered by BookStayo/);
});

test('a placeholder gstin and address are left off the invoice', () => {
  const pdf = new TextDecoder().decode(buildInvoicePdf(booking, { id: 'INV-1', total: 11760, gstin: '27AAACB1234F1Z5' }, {
    phone: '7037724266', gstin: '27AAACB1234F1Z5', address: '42 Marina Boulevard, Goa / Mumbai, India'
  }));
  assert.doesNotMatch(pdf, /27AAACB1234F1Z5/);
  assert.doesNotMatch(pdf, /Marina Boulevard/);
  assert.match(pdf, /Sansa by the Woods/);
});

test('the invoice file is named for the hotel', () => {
  assert.equal(invoiceFileName(booking), 'Sansa by the Woods invoice WEB-1.pdf');
  assert.equal(invoiceFileName({ ...booking, code: 'BS12042601' }), 'Sansa by the Woods invoice BS12042601.pdf');
});
