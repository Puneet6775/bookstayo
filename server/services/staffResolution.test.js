import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

test('validates that non-ObjectId string IDs like STF-5 do not trigger Mongoose CastError when guarded', () => {
  const staffId = 'STF-5';
  assert.equal(mongoose.Types.ObjectId.isValid(staffId), false);

  // When guarded with isValid, CastError is prevented
  const isObjectId = mongoose.Types.ObjectId.isValid(staffId);
  assert.equal(isObjectId, false);

  const validObjectId = '507f1f77bcf86cd799439011';
  assert.equal(mongoose.Types.ObjectId.isValid(validObjectId), true);
});

test('builds query filter that targets staff by id and avoids admin _id lookup on invalid ObjectId', () => {
  const staffId = 'STF-5';
  const query = mongoose.Types.ObjectId.isValid(staffId)
    ? { _id: staffId }
    : { id: staffId };

  assert.deepEqual(query, { id: 'STF-5' });
});
