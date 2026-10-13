import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFollowUpNotification,
  getFollowUpDateTime,
  isFollowUpDue
} from './leadFollowUpNotifications.js';

test('constructs the exact local follow-up timestamp', () => {
  assert.equal(getFollowUpDateTime('2026-10-08', '17:30'), new Date('2026-10-08T17:30:00').toISOString());
});

test('detects a scheduled follow-up at its exact time', () => {
  const now = new Date(2026, 9, 8, 17, 30);
  assert.equal(isFollowUpDue('2026-10-08', '17:30', now), true);
});

test('builds a complete hotel-scoped notification payload with targetUser', () => {
  const notification = buildFollowUpNotification({
    lead: {
      id: 'LEAD-100',
      clientName: 'Acme Group',
      hotelId: 1,
      hotelName: 'Test Hotel',
      salesperson: 'Anjali Gupta',
      followUpDate: '2026-10-08',
      followUpTime: '17:30'
    },
    now: new Date('2026-10-08T17:30:00.000Z')
  });

  assert.equal(notification.category, 'Leads');
  assert.equal(notification.title, 'Lead follow-up due');
  assert.match(notification.desc, /Acme Group/);
  assert.match(notification.desc, /Anjali Gupta/);
  assert.equal(notification.hotelId, 1);
  assert.equal(notification.leadId, 'LEAD-100');
  assert.equal(notification.targetUser, 'Anjali Gupta');
});

test('detects follow-up due with explicit followUpAt ISO string', () => {
  const followUpAt = new Date('2026-10-09T10:00:00.000Z').toISOString();
  const nowDue = new Date('2026-10-09T10:00:00.000Z');
  const nowLate = new Date('2026-10-09T10:05:00.000Z');
  const nowEarly = new Date('2026-10-09T09:30:00.000Z');

  assert.equal(isFollowUpDue(null, null, nowDue, followUpAt), true);
  assert.equal(isFollowUpDue(null, null, nowLate, followUpAt), true);
  assert.equal(isFollowUpDue(null, null, nowEarly, followUpAt), false);
});
