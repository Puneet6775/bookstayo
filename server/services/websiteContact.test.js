import test from 'node:test';
import assert from 'node:assert/strict';
import { partnerRegistration, partnerLeadFields } from './websiteContact.js';

const valid = { partnerType: 'Property owner', companyName: ' Lake House ', city: ' Nainital ', address: 'Lake Road', website: 'https://example.com', message: 'Please list our property.' };

test('partner submissions retain business details and a distinct CRM source', () => {
  const details = partnerRegistration(valid);
  const lead = partnerLeadFields(details);
  assert.equal(details.companyName, 'Lake House');
  assert.equal(details.city, 'Nainital');
  assert.equal(lead.enquiryType, 'Partner Registration');
  assert.equal(lead.source, 'Website Partner Registration');
  assert.deepEqual(lead.partnerDetails, details);
  for (const value of Object.values(details)) assert.ok(lead.remarks.includes(value));
});

test('invalid or missing partner fields are rejected before a lead can be saved', () => {
  for (const changes of [{ partnerType: 'Admin' }, { companyName: '' }, { city: ' ' }, { address: '' }, { companyName: 'x'.repeat(201) }, { message: 'x'.repeat(5001) }, { city: {} }]) {
    assert.throws(() => partnerRegistration({ ...valid, ...changes }), error => error.statusCode === 400);
  }
});

test('website and message are optional and contact-only fields do not enter partner details', () => {
  const { website, message, ...required } = valid;
  const details = partnerRegistration({ ...required, hotelId: 123, status: 'Booking Converted' });
  assert.equal(details.website, '');
  assert.equal(details.message, '');
  assert.equal(details.hotelId, undefined);
  assert.equal(details.status, undefined);
});
