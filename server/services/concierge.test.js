import test from 'node:test';
import assert from 'node:assert/strict';
import { composeConcierge } from './concierge.js';

const hotels = [
  { slug: 'sansa', name: 'Sansa by the Woods', destination: 'Mussoorie', amenities: ['Restaurant', 'Wi-Fi'], checkInTime: '14:00', checkOutTime: '11:00', roomTypes: [{ id: 1, name: 'Aranya', nightly: 2500, available: 2, maxOcc: 3 }, { id: 2, name: 'Valley', nightly: 8000, available: 1, maxOcc: 4 }] },
  { slug: 'whispering', name: 'Whispering Windows', destination: 'Mussoorie', amenities: ['Restaurant'], checkInTime: '14:00', checkOutTime: '11:00', roomTypes: [{ id: 3, name: 'Deluxe', nightly: 6800, available: 1, maxOcc: 2 }] },
  { slug: 'pax', name: 'Pax & Opis', destination: 'Mussoorie', amenities: [], checkInTime: '14:00', checkOutTime: '11:00', roomTypes: [{ id: 4, name: 'Villa', nightly: 30000, available: 1, maxOcc: 6 }] },
  { slug: 'goa-house', name: 'Coast House', destination: 'Goa', amenities: ['Café'], checkInTime: '15:00', checkOutTime: '11:00', roomTypes: [{ id: 5, name: 'Suite', nightly: 12000, available: 1, maxOcc: 2 }] }
];
const site = { phone: '+91 70377 24266', email: 'info@bookstayo.com' };

test('a Mussoorie dining question lists restaurant stays and asks for range and party size', () => {
  const result = composeConcierge({ message: 'Mussoorie as a place I am looking to book, show me all the restaurants', memory: {}, hotels, site });
  assert.match(result.reply, /dining/i);
  assert.match(result.reply, /price range/i);
  assert.match(result.reply, /how many people/i);
  assert.deepEqual(result.stays.map(stay => stay.name), ['Sansa by the Woods', 'Whispering Windows']);
  assert.equal(result.memory.destination, 'Mussoorie');
});

test('a follow-up budget and party size keeps the place and shows the cheaper room', () => {
  const first = composeConcierge({ message: 'Mussoorie', memory: {}, hotels, site });
  const result = composeConcierge({ message: 'under 5000 for 2 people', memory: first.memory, hotels, site });
  assert.equal(result.memory.destination, 'Mussoorie');
  assert.equal(result.memory.max, 5000);
  assert.equal(result.memory.adults, 2);
  assert.deepEqual(result.stays.map(stay => stay.roomName), ['Aranya']);
  assert.equal(result.stays[0].nightly, 2500);
});

test('hello asks how to help and drops any earlier place or dining search', () => {
  const result = composeConcierge({ message: 'hello', memory: { destination: 'Mussoorie', max: 5000, adults: 2 }, hotels, site });
  assert.equal(result.reply, 'How may I help you?');
  assert.equal(result.stays.length, 0);
  assert.deepEqual(result.suggestions, []);
  assert.equal(result.memory.destination, null);
});

test('a property question answers that property and does not list other restaurants', () => {
  const result = composeConcierge({ message: 'What time is check-in at Sansa by the Woods?', memory: {}, hotels, site });
  assert.match(result.reply, /14:00/);
  assert.match(result.reply, /Sansa by the Woods/);
  assert.equal(result.stays.length, 0);
});

test('an about question uses the published description', () => {
  const result = composeConcierge({ message: 'What is BookStayo?', memory: {}, hotels, site: { ...site, about: 'BookStayo brings together boutique stays.' } });
  assert.match(result.reply, /boutique stays/);
  assert.equal(result.stays.length, 0);
});

test('contact questions use the number published on the site', () => {
  const result = composeConcierge({ message: 'What is your phone number?', memory: {}, hotels, site });
  assert.match(result.reply, /\+91 70377 24266/);
});
