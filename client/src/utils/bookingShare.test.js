import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { whatsAppUrl } from './contact.js';

test('whatsapp opens the guest chat directly', () => {
  const url = whatsAppUrl({ phone: '+91 83739 07868', text: 'Booking confirmed' });
  assert.equal(url.startsWith('https://wa.me/918373907868?text='), true);
  assert.match(url, /text=Booking(?:\+|%20)confirmed/);
});

test('booking actions do not open the system share sheet', () => {
  const source = readFileSync(new URL('./bookingShare.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /navigator\.share/);
  assert.match(source, /openWhatsApp/);
  assert.match(source, /buildInvoicePdf/);
  assert.match(source, /download/);
  assert.match(source, /openEmail/);
});
