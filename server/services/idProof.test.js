import test from 'node:test';
import assert from 'node:assert/strict';
import { hasArrived, inHotelScope, profileDocumentViews, readIdUpload } from './idProof.js';

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 1]);

test('an id upload accepts a png and a known document type', () => {
  const file = readIdUpload({ kind: 'PAN', mime: 'image/png', fileName: 'pan.png', data: png.toString('base64') });
  assert.equal(file.kind, 'PAN');
  assert.equal(file.mime, 'image/png');
  assert.equal(file.size, png.length);
});

test('an id upload rejects a file that is not a document', () => {
  assert.throws(() => readIdUpload({ kind: 'Aadhaar', mime: 'text/html', fileName: 'a.html', data: Buffer.from('<html>').toString('base64') }), /JPG, PNG/);
  assert.throws(() => readIdUpload({ kind: 'Aadhaar', mime: 'image/png', fileName: 'a.png', data: Buffer.from('not a png').toString('base64') }), /does not match/);
  assert.throws(() => readIdUpload({ kind: 'Library card', mime: 'image/png', fileName: 'a.png', data: png.toString('base64') }), /ID type/);
});

test('a typed profile document stays on file', () => {
  const rows = profileDocumentViews({ documents: [{ kind: 'PAN', number: 'ABCDE1234F', nameOnDocument: 'Asha Rao' }] });
  assert.equal(rows[0].status, 'On file');
  assert.equal(rows[0].kind, 'PAN');
  assert.equal(JSON.stringify(rows).includes('Verified'), false);
});

test('arrival is check-in, and a hotel only sees its own guest', () => {
  assert.equal(hasArrived({ status: 'EXPECTED', stayLog: [] }), false);
  assert.equal(hasArrived({ status: 'EXPECTED', stayLog: [{ action: 'check-in' }] }), true);
  assert.equal(inHotelScope(4, null), true);
  assert.equal(inHotelScope(4, 4), true);
  assert.equal(inHotelScope(4, 9), false);
  assert.equal(inHotelScope(4, -1), false);
});
