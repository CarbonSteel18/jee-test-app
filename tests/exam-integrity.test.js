const test = require('node:test');
const assert = require('node:assert/strict');
const integrity = require('../js/exam-integrity.js');
test('counts four departures as escalating warnings and the fifth as submission', () => {
  let count = 0;
  for (let i = 1; i <= 4; i++) {
    const result = integrity.record(count);
    count = result.count;
    assert.equal(result.submit,false);
    assert.equal(result.remaining,5-i);
  }
  const fifth = integrity.record(count);
  assert.equal(fifth.count,5);
  assert.equal(fifth.submit,true);
  assert.equal(fifth.remaining,0);
});
test('never counts beyond the configured threshold', () => {
  assert.deepEqual(integrity.record(5),{count:5,limit:5,submit:true,remaining:0});
});
