import test from 'node:test';
import assert from 'node:assert/strict';
import { hotelSettingsPatch, publicSmtp } from './hotelSettings.js';

test('hotel settings save updates contact, tax, and email without touching the public site', () => {
  const patch = hotelSettingsPatch(14, {
    name: 'The Hosteller Jaipur',
    email: 'stay@hosteller.example',
    phone: '+91 141 000 0000',
    taxRate: 12,
    currency: '₹',
    totalRooms: 20,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    site: { published: false, slug: 'should-not-write' },
    roomTypes: [{ name: 'Dorm' }],
    hotels: [{ name: 'other' }],
    sourceData: { listedTotalRooms: 99 },
    smtp: {
      service: 'gmail',
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      user: 'stay@hosteller.example',
      from: 'The Hosteller Jaipur',
      pass: 'abcd efgh ijkl mnop',
      hasPassword: true
    }
  });

  assert.equal(patch.name, 'The Hosteller Jaipur');
  assert.equal(patch.email, 'stay@hosteller.example');
  assert.equal(patch.taxRate, 12);
  assert.equal(patch.hotelId, 14);
  assert.equal(patch['smtp.user'], 'stay@hosteller.example');
  assert.equal(patch['smtp.pass'], 'abcdefghijklmnop');
  assert.equal(patch.site, undefined);
  assert.equal(patch.roomTypes, undefined);
  assert.equal(patch.hotels, undefined);
  assert.equal(patch.sourceData, undefined);
  assert.equal(patch['smtp.hasPassword'], undefined);
});

test('a blank app password does not clear the saved one', () => {
  const patch = hotelSettingsPatch(3, {
    smtp: { user: 'desk@hotel.example', pass: '   ' }
  });
  assert.equal(patch['smtp.user'], 'desk@hotel.example');
  assert.equal(Object.hasOwn(patch, 'smtp.pass'), false);
});

test('public SMTP tells the editor a password exists without returning it', () => {
  const smtp = publicSmtp({ user: 'desk@hotel.example', pass: 'secret', host: 'smtp.gmail.com' });
  assert.equal(smtp.user, 'desk@hotel.example');
  assert.equal(smtp.hasPassword, true);
  assert.equal(smtp.pass, undefined);
});
