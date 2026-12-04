import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingCodePrefix, isBookingReference, isShortBookingCode, publicBookingId } from './bookingCode.js';

test('a booking id starts with BS and the month, date and year', () => {
  assert.equal(bookingCodePrefix('2026-12-04'), 'BS120426');
  assert.equal(bookingCodePrefix(new Date('2026-12-03T20:00:00Z')), 'BS120426');
  assert.equal(bookingCodePrefix(new Date('2026-12-04T20:00:00Z')), 'BS120526');
});

test('short booking ids are BS plus eight or nine digits', () => {
  assert.equal(isShortBookingCode('BS12042601'), true);
  assert.equal(isShortBookingCode('BS120426100'), true);
  assert.equal(isShortBookingCode('WEB-550e8400-e29b-41d4-a716-446655440000'), false);
  assert.equal(isBookingReference('BS12042601'), true);
  assert.equal(isBookingReference('WEB-550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isBookingReference(''), false);
});

test('the short code is the booking id guests and staff see', () => {
  assert.equal(publicBookingId({ id: 'WEB-550e8400-e29b-41d4-a716-446655440000', code: 'BS12042601' }), 'BS12042601');
  assert.equal(publicBookingId({ id: 'BS12042602' }), 'BS12042602');
});
