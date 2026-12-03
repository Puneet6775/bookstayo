import test from 'node:test';
import assert from 'node:assert/strict';
import { canTextCancellation, msg91Config, msg91Mobile, notifyGuest, sendMobileOtp } from './msg91.js';

const KEYS = ['MOBILE_OTP_TEST_MODE', 'MSG91_TEMPLATE_ID', 'MSG91_AUTH_KEY', 'MSG91_BOOKING_TEMPLATE_ID'];
const saved = Object.fromEntries(KEYS.map(key => [key, process.env[key]]));

function restoreEnv() {
  for (const key of KEYS) {
    if (saved[key] == null) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

test('an Indian mobile is sent as 91 plus 10 digits', () => {
  assert.equal(msg91Mobile('+91 70377 24266'), '917037724266');
  assert.equal(msg91Mobile('07037724266'), '917037724266');
  assert.equal(msg91Mobile('9876543210'), '919876543210');
  assert.equal(msg91Mobile(''), '');
  assert.equal(msg91Mobile('12345'), '');
});

test('an empty OTP template keeps every text in test mode', () => {
  process.env.MOBILE_OTP_TEST_MODE = 'false';
  process.env.MSG91_TEMPLATE_ID = '';
  assert.equal(msg91Config().testMode, true);
  process.env.MOBILE_OTP_TEST_MODE = 'false';
  process.env.MSG91_TEMPLATE_ID = 'approved-template';
  assert.equal(msg91Config().testMode, false);
  restoreEnv();
});

test('test mode records the OTP locally and does not call MSG91', async () => {
  process.env.MOBILE_OTP_TEST_MODE = 'true';
  process.env.MSG91_TEMPLATE_ID = '';
  let called = false;
  const original = globalThis.fetch;
  globalThis.fetch = async () => { called = true; return { ok: true, json: async () => ({}) }; };
  try {
    const otp = await sendMobileOtp({ phone: '9876543210', code: '654321' });
    assert.equal(otp.testMode, true);
    assert.equal(otp.delivered, false);
    assert.equal(otp.devCode, undefined);
    const note = await notifyGuest({ kind: 'booking', phone: '9876543210', name: 'Asha', hotelName: 'Sansa', reference: 'BK-1', checkIn: '2026-12-01', checkOut: '2026-12-03', room: 'Valley' });
    assert.equal(note.status, 'TEST');
    const missing = await notifyGuest({ kind: 'refund', phone: '12', amount: 100 });
    assert.equal(missing.status, 'SKIPPED');
    assert.equal(called, false);
  } finally {
    globalThis.fetch = original;
    restoreEnv();
  }
});

test('a live OTP uses the local code and keeps the auth key out of the URL', async () => {
  process.env.MOBILE_OTP_TEST_MODE = 'false';
  process.env.MSG91_TEMPLATE_ID = 'template-otp';
  process.env.MSG91_AUTH_KEY = 'test-auth';
  process.env.MSG91_BOOKING_TEMPLATE_ID = '';
  let seen;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    seen = { url: String(url), options };
    return { ok: true, json: async () => ({ type: 'success', request_id: 'req-1' }) };
  };
  try {
    const otp = await sendMobileOtp({ phone: '9876543210', code: '654321' });
    assert.equal(otp.delivered, true);
    const body = JSON.parse(seen.options.body);
    assert.equal(body.mobile, '919876543210');
    assert.equal(body.otp, '654321');
    assert.equal(body.template_id, 'template-otp');
    assert.equal(seen.options.headers.authkey, 'test-auth');
    assert.equal(seen.url.includes('authkey'), false);
    seen = null;
    const booking = await notifyGuest({ kind: 'booking', phone: '9876543210', name: 'Asha', reference: 'BK-1' });
    assert.equal(booking.status, 'SKIPPED');
    assert.equal(seen, null);
  } finally {
    globalThis.fetch = original;
    restoreEnv();
  }
});

test('cancellation texts skip an unpaid checkout hold', () => {
  assert.equal(canTextCancellation({ phone: '9876543210', paymentStatus: 'PENDING', holdExpiresAt: new Date() }), false);
  assert.equal(canTextCancellation({ phone: '9876543210', paymentStatus: 'PENDING' }), true);
  assert.equal(canTextCancellation({ phone: '9876543210', paymentStatus: 'PAID', holdExpiresAt: new Date() }), true);
  assert.equal(canTextCancellation({ phone: '9876543210', paymentStatus: 'PARTIAL' }), true);
  assert.equal(canTextCancellation({ phone: '9876543210', paymentStatus: 'FAILED' }), false);
  assert.equal(canTextCancellation({ paymentStatus: 'PAID' }), false);
});
