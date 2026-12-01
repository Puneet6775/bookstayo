import test from 'node:test';
import assert from 'node:assert/strict';
import router from '../routes/website.js';
import { Lead } from '../models/index.js';

async function submit(path, body) {
  const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods.post).route;
  const response = { statusCode: 200, status(value) { this.statusCode = value; return this; }, json(value) { this.body = value; return this; } };
  // Run the route's submission handler without consuming rate-limit attempts or a database connection.
  await route.stack.at(-1).handle({ body }, response, error => { throw error; });
  return response;
}

const contact = { name: 'Test Guest', email: 'guest@example.com', phone: '+91 9876543210' };

test('contact pages save enquiries and partner registrations through the shared CRM Lead model', async t => {
  const saved = [];
  t.mock.method(Lead, 'create', async fields => { saved.push(fields); return fields; });
  const inquiry = await submit('/website/enquiries', { ...contact, message: 'Help plan a stay.' });
  assert.equal(inquiry.statusCode, 201);
  assert.equal(inquiry.body.reference, saved[0].id);
  assert.equal(saved[0].enquiryType, 'Inquiry');
  assert.equal(saved[0].status, 'New Enquiry');
  assert.equal(saved[0].remarks, 'Help plan a stay.');

  const partner = await submit('/website/partners', { ...contact, partnerType: 'Travel agent', companyName: 'Test Travels', city: 'Delhi', address: 'Test Road', hotelId: 99, status: 'Booking Converted' });
  assert.equal(partner.statusCode, 201);
  assert.equal(partner.body.reference, saved[1].id);
  assert.equal(saved[1].enquiryType, 'Partner Registration');
  assert.equal(saved[1].partnerDetails.companyName, 'Test Travels');
  assert.equal(saved[1].status, 'New Enquiry');
  assert.equal(saved[1].hotelId, undefined);
  assert.equal(saved[1].contact, 'guest@example.com | +91 9876543210');
  assert.equal(saved[1].history[0].action, 'Website partner registration received');
});

test('invalid registrations cannot create a CRM record', async t => {
  const create = t.mock.method(Lead, 'create', async () => assert.fail('Invalid submission was saved'));
  await assert.rejects(submit('/website/partners', { ...contact, partnerType: 'Other' }), error => error.statusCode === 400);
  await assert.rejects(submit('/website/partners', { ...contact, email: 'bad' }), error => error.statusCode === 400);
  assert.equal(create.mock.callCount(), 0);
});
