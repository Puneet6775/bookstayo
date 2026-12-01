import test from 'node:test';
import assert from 'node:assert/strict';
import * as legacy from './bookstayoClient.js';
test('all old website API functions are disconnected without making network requests',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw new Error('Unexpected outbound request');});
  for(const [name,fn] of Object.entries(legacy)){if(name==='clearBookstayoCache')continue;await assert.rejects(fn(),error=>error.statusCode===410);}
  assert.equal(fetch.mock.callCount(),0);
});
