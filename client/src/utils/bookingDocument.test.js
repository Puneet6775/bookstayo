import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInvoicePdf, confirmationText } from './bookingDocument.js';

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
});

test('invoice pdf is a real pdf document', () => {
  const pdf = new TextDecoder().decode(buildInvoicePdf(booking, { id: 'INV-1', total: 11760 }, { phone: '7037724266' }));
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /Webnest Media/);
  assert.match(pdf, /%%EOF/);
});
