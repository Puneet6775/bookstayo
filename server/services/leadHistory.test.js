import test from 'node:test';
import assert from 'node:assert/strict';

import { buildLeadHistoryEntry } from './leadHistory.js';

test('builds a complete actor-aware lead history entry', () => {
  const changedAt = new Date('2026-10-08T10:15:30.000Z');
  const entry = buildLeadHistoryEntry({
    field: 'salesperson',
    previousValue: 'Anjali Gupta',
    newValue: 'Rohan Shah',
    changedBy: 'Admin A',
    changedAt
  });

  assert.deepEqual(entry, {
    action: 'Lead salesperson updated',
    changedBy: 'Admin A',
    previousValue: 'Anjali Gupta',
    newValue: 'Rohan Shah',
    changedAt
  });
});

test('records empty values without losing the change', () => {
  const entry = buildLeadHistoryEntry({
    field: 'remarks',
    previousValue: '',
    newValue: 'Confirmed dinner timing',
    changedBy: 'Owner Admin',
    changedAt: new Date('2026-10-08T10:16:00.000Z')
  });

  assert.equal(entry.action, 'Lead remarks updated');
  assert.equal(entry.previousValue, '');
  assert.equal(entry.newValue, 'Confirmed dinner timing');
});
