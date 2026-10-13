import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSmtpConfig } from './emailService.js';

test('resolveSmtpConfig strips whitespace from 16-character Google App Passwords', () => {
  const config = resolveSmtpConfig({
    user: 'reservations@grandhorizon.com',
    pass: 'abcd efgh ijkl mnop',
    service: 'gmail'
  });

  assert.equal(config.pass, 'abcdefghijklmnop');
  assert.equal(config.isGmail, true);
  assert.equal(config.service, 'gmail');
  assert.equal(config.port, 465);
  assert.equal(config.secure, true);
});

test('resolveSmtpConfig auto-detects Gmail when email ends with @gmail.com', () => {
  const config = resolveSmtpConfig({
    user: 'myhotelstay@gmail.com',
    pass: 'xyza bcde fghi jklm'
  });

  assert.equal(config.pass, 'xyzabcdefghijklm');
  assert.equal(config.isGmail, true);
  assert.equal(config.host, 'smtp.gmail.com');
  assert.equal(config.port, 465);
  assert.equal(config.secure, true);
});

test('resolveSmtpConfig preserves custom SMTP settings for non-gmail servers', () => {
  const config = resolveSmtpConfig({
    user: 'smtp_user',
    pass: 'SecretPass123',
    host: 'smtp.sendgrid.net',
    port: 587,
    secure: false,
    from: '"StayFlow" <info@stayflow.com>'
  });

  assert.equal(config.pass, 'SecretPass123');
  assert.equal(config.isGmail, false);
  assert.equal(config.host, 'smtp.sendgrid.net');
  assert.equal(config.port, 587);
  assert.equal(config.secure, false);
  assert.equal(config.from, '"StayFlow" <info@stayflow.com>');
});
