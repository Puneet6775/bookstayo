import test from 'node:test';
import assert from 'node:assert/strict';
import * as legacy from './bookstayoClient.js';
test('all old website API functions are disconnected without making network requests',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw new Error('Unexpected outbound request');});
  for(const [name,fn] of Object.entries(legacy)){if(name==='clearBookstayoCache')continue;await assert.rejects(fn(),error=>error.statusCode===410);}
  assert.equal(fetch.mock.callCount(),0);
});
test('historical API capture cannot run without an explicitly supplied source',async t=>{
  const original=process.argv;process.argv=[process.execPath,'captureLegacyApi.mjs'];t.after(()=>{process.argv=original;});
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw new Error('Unexpected outbound request');});
  await assert.rejects(import('../scripts/captureLegacyApi.mjs'),/Historical capture is disabled by default/);
  assert.equal(fetch.mock.callCount(),0);
});
