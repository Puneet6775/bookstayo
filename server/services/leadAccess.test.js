import test from 'node:test';
import assert from 'node:assert/strict';

import { buildLeadAccessQuery } from './leadAccess.js';

test('hotel admin can only access leads from the assigned hotel', () => {
  assert.deepEqual(buildLeadAccessQuery({ leadId: 'LEAD-1', scopeHotelId: 3, isSuperadmin: false }), {
    id: 'LEAD-1',
    hotelId: 3
  });
});

test('hotel admin with no hotel cannot access any lead', () => {
  assert.equal(buildLeadAccessQuery({ leadId: 'LEAD-1', scopeHotelId: -1, isSuperadmin: false }), null);
});

test('superadmin can access all leads', () => {
  assert.deepEqual(buildLeadAccessQuery({ leadId: 'LEAD-1', scopeHotelId: null, isSuperadmin: true }), {
    id: 'LEAD-1'
  });
});
