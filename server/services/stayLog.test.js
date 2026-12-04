import test from 'node:test';
import assert from 'node:assert/strict';
import { applyStayRecord } from './stayLog.js';

test('check-in records the arrival time and keeps a history entry', () => {
  const booking = { status: 'EXPECTED', checkInTime: '14:00', checkOutTime: '11:00' };
  applyStayRecord(booking, { action: 'check-in', time: '15:40' }, 'Puneet');
  assert.equal(booking.status, 'CHECKED IN');
  assert.equal(booking.checkInTime, '15:40');
  assert.equal(booking.stayLog.length, 1);
  assert.equal(booking.stayLog[0].action, 'check-in');
  assert.equal(booking.stayLog[0].by, 'Puneet');
});

test('check-out is refused until the guest has checked in', () => {
  const booking = { status: 'EXPECTED' };
  assert.throws(() => applyStayRecord(booking, { action: 'check-out', time: '10:05' }), /check-in/);
  assert.equal(booking.stayLog, undefined);
});

test('check-out appends to the same history', () => {
  const booking = { status: 'CHECKED IN', stayLog: [{ action: 'check-in', time: '15:40' }] };
  applyStayRecord(booking, { action: 'check-out', time: '11:10' });
  assert.equal(booking.status, 'CHECKED OUT');
  assert.equal(booking.checkOutTime, '11:10');
  assert.equal(booking.stayLog.length, 2);
});
