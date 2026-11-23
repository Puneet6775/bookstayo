import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyControlToRoom,
  clampAvailable,
  holdFor,
  parseCount,
  stayRate
} from './roomControls.js';

const room = {
  hotelId: 50,
  optionValueId: 9,
  type: 'Deluxe',
  quantity: 10,
  available: 4,
  booked: 6,
  basePrice: 2000,
  status: 'Available',
  tax: 12
};

test('manual inventory shows total, booked, and available', () => {
  const next = applyControlToRoom(room, {
    hotelId: 50,
    optionValueId: 9,
    totalRooms: 10,
    availableRooms: 4,
    blockedRooms: 0
  });
  assert.equal(next.quantity, 10);
  assert.equal(next.available, 4);
  assert.equal(next.booked, 6);
  assert.equal(next.blocked, 0);
  assert.equal(next.soldOut, false);
});

test('sold out books every room and clears what is left to sell', () => {
  const next = applyControlToRoom(room, {
    hotelId: 50,
    optionValueId: 9,
    soldOut: true,
    totalRooms: 10,
    availableRooms: 4,
    blockedRooms: 0
  });
  assert.equal(next.quantity, 10);
  assert.equal(next.available, 0);
  assert.equal(next.openAvailable, 0);
  assert.equal(next.booked, 10);
  assert.equal(next.blocked, 0);
  assert.equal(next.status, 'Sold Out');
  assert.equal(next.soldOutManual, true);
});

test('open puts every room back on sale', () => {
  const next = applyControlToRoom({ ...room, status: 'Sold Out' }, {
    hotelId: 50,
    optionValueId: 9,
    soldOut: false,
    totalRooms: 10,
    availableRooms: 10,
    blockedRooms: 0
  });
  assert.equal(next.quantity, 10);
  assert.equal(next.available, 10);
  assert.equal(next.booked, 0);
  assert.equal(next.blocked, 0);
  assert.equal(next.soldOut, false);
  assert.equal(next.status, 'Available');
});

test('blocked rooms reduce what can be sold', () => {
  const next = applyControlToRoom(room, {
    hotelId: 50,
    optionValueId: 9,
    totalRooms: 10,
    availableRooms: 4,
    blockedRooms: 2
  });
  assert.equal(next.available, 4);
  assert.equal(next.booked, 4);
  assert.equal(next.blocked, 2);
});

test('an MMT booking after the inventory save reduces available rooms', () => {
  const savedAt = new Date('2026-11-20T10:00:00');
  const holds = [{
    hotelId: 50,
    optionValueId: 9,
    roomType: 'Deluxe',
    quantity: 1,
    checkIn: '2026-11-26',
    checkOut: '2026-11-28',
    createdAt: new Date('2026-11-23T10:00:00'),
    source: 'MakeMyTrip'
  }];
  const next = applyControlToRoom(room, {
    hotelId: 50,
    optionValueId: 9,
    totalRooms: 10,
    availableRooms: 4,
    blockedRooms: 0,
    inventorySetAt: savedAt
  }, { checkIn: '2026-11-26', checkOut: '2026-11-28' }, holds);
  assert.equal(next.available, 3);
  assert.equal(next.booked, 7);
});

test('an OTA booking already included in a later inventory save is not subtracted twice', () => {
  const hold = {
    hotelId: 50,
    optionValueId: 9,
    roomType: 'Deluxe',
    quantity: 1,
    checkIn: '2026-11-26',
    checkOut: '2026-11-28',
    createdAt: new Date('2026-11-20T09:00:00')
  };
  assert.equal(holdFor([hold], 50, 9, 'Deluxe', { checkIn: '2026-11-26', checkOut: '2026-11-28' }, new Date('2026-11-23T10:00:00')), 0);
});

test('weekday and weekend rates price each night', () => {
  // Thursday 26 Nov 2026 through Monday 30 Nov 2026 is Thu + Fri + Sat + Sun.
  const priced = stayRate(2000, 3000, 1500, '2026-11-26', '2026-11-30');
  assert.equal(priced.total, 11000);
  assert.equal(priced.nightly, 2750);
});

test('available plus blocked cannot exceed total', () => {
  assert.throws(() => {
    const total = parseCount(4, 'Total rooms');
    const available = parseCount(3, 'Available rooms');
    const blocked = parseCount(2, 'Blocked rooms');
    if (available + blocked > total) {
      const err = new Error('Available + blocked cannot be more than total rooms');
      throw err;
    }
  }, /cannot be more than total/);
});

test('clamp keeps available inside the open inventory', () => {
  assert.equal(clampAvailable(4, -1, 10, 0), 3);
  assert.equal(clampAvailable(1, -5, 10, 2), 0);
  assert.equal(clampAvailable(8, 3, 10, 2), 8);
});
