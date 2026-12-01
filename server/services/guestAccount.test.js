import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneDigits, registrationInput, parseUserId, hashCode, codesMatch } from './guestAccount.js';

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

test('verification codes match only the issued code', () => {
  const hash = hashCode('123456', 'test-secret');
  assert.equal(codesMatch('123456', hash, 'test-secret'), true);
  assert.equal(codesMatch('123455', hash, 'test-secret'), false);
});
