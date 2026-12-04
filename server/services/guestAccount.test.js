import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneDigits, registrationInput, parseUserId, hashCode, codesMatch, profilePatch, publicProfile, guestInvoice } from './guestAccount.js';

test('phone keeps the mobile number from a country-code entry', () => {
  assert.equal(phoneDigits('+91 70377 24266'), '7037724266');
  assert.equal(phoneDigits('070377 24266'), '7037724266');
});

test('registration accepts an email without a phone', () => {
  const value = registrationInput({ name: 'Asha Rao', password: 'stayhere1', email: 'Asha@Example.com', channel: 'email' });
  assert.equal(value.email, 'asha@example.com');
  assert.equal(value.phone, '');
  assert.equal(value.channel, 'email');
});

test('registration accepts a phone without an email', () => {
  const value = registrationInput({ name: 'Asha Rao', password: 'stayhere1', phone: '9876543210', channel: 'phone' });
  assert.equal(value.phone, '9876543210');
  assert.equal(value.email, '');
  assert.equal(value.channel, 'phone');
});

test('registration needs an email or a phone', () => {
  assert.throws(() => registrationInput({ name: 'Asha Rao', password: 'stayhere1' }), /email or a phone/);
});

test('registration will not verify a channel that was not given', () => {
  assert.throws(() => registrationInput({ name: 'Asha Rao', password: 'stayhere1', email: 'asha@example.com', channel: 'phone' }), /phone number/);
});

test('sign-in id accepts either an email or a phone', () => {
  assert.deepEqual(parseUserId('Asha@Example.com'), { email: 'asha@example.com', phone: '' });
  assert.deepEqual(parseUserId('+91 98765 43210'), { email: '', phone: '9876543210' });
});

test('profile keeps traveller details and does not call an added document verified', () => {
  const patch = profilePatch({
    name: 'Asha Rao',
    gender: 'Female',
    birthday: '1992-04-12',
    nationality: 'India',
    documents: [{ kind: 'Passport', number: 'Z1234567', nameOnDocument: 'Asha Rao' }],
    travellers: [{ name: 'Ravi Rao', gender: 'Male', relationship: 'Spouse' }],
    wishlist: ['sansa-by-the-woods']
  });
  assert.equal(patch.documents[0].status, undefined);
  assert.equal(publicProfile({ ...patch, email: 'asha@example.com', phone: '9876543210', verified: true, verifyChannel: 'email', emailVerified: true }).documents[0].status, 'On file');
  assert.equal(publicProfile({ name: 'Asha', email: 'asha@example.com', verified: true, verifyChannel: 'email', emailVerified: true }).emailVerified, true);
  assert.throws(() => profilePatch({ documents: [{ kind: 'Passport', number: '12', nameOnDocument: 'Asha Rao' }] }), /document number/);
});

test('a guest invoice is the bill, without the hotel bank account', () => {
  const view = guestInvoice({
    id: 'INV-1', date: '2026-12-04', guestAddress: 'Goa', items: [{ desc: 'Arya Quadruple', amount: 10500 }],
    subtotal: 10500, taxRate: 12, tax: 1260, discount: 0, total: 11760, paidAmount: 11760, balance: 0,
    gstin: '29ABCDE1234F1Z5', status: 'Paid', bankDetails: { accountNumber: '50200084729104' }
  }, null);
  assert.equal(view.id, 'INV-1');
  assert.equal(guestInvoice({ id: 'INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c', code: 'IN12042601', total: 1 }, null).id, 'IN12042601');
  assert.equal(guestInvoice({ id: 'INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c', total: 1 }, null).id, '');
  assert.equal(view.items[0].desc, 'Arya Quadruple');
  assert.equal(JSON.stringify(view).includes('50200084729104'), false);
});

test('verification codes match only the issued code', () => {
  const hash = hashCode('123456', 'test-secret');
  assert.equal(codesMatch('123456', hash, 'test-secret'), true);
  assert.equal(codesMatch('123455', hash, 'test-secret'), false);
});
