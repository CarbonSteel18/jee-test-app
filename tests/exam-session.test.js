const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('../js/exam-session.js');
function memoryStorage() {
  const values = new Map();
  return { getItem:key => values.has(key) ? values.get(key) : null,
    setItem:(key,value) => values.set(key,String(value)), removeItem:key => values.delete(key) };
}
function snapshot() { return { attemptId:'attempt-1', answers:[1,null], visited:[true,false], marked:[false,false], current:0, endAt:2000, startedAt:1000, updatedAt:1000 }; }
test('stores and restores a valid paper-scoped attempt', () => {
  const storage = memoryStorage(), paper = {title:'Test',duration:60};
  assert.equal(session.save(storage,paper,snapshot()),true);
  assert.deepEqual(session.load(storage,paper,2).answers,[1,null]);
  assert.equal(session.load(storage,{title:'Other'},2),null);
});
test('rejects malformed or mismatched snapshots', () => {
  const storage = memoryStorage(), paper = {title:'Test'};
  session.save(storage,paper,snapshot());
  assert.equal(session.load(storage,paper,3),null);
  storage.setItem(session.keyFor(paper),'{bad json');
  assert.equal(session.load(storage,paper,2),null);
});
test('older snapshots cannot overwrite a newer save and stale attempts cannot clear a new attempt', () => {
  const storage = memoryStorage(), paper = {title:'Test'};
  session.save(storage,paper,snapshot());
  const newer = {...snapshot(), updatedAt:Date.now()+10000, answers:[2,null]};
  session.save(storage,paper,newer);
  assert.equal(session.save(storage,paper,{...snapshot(),updatedAt:1}),false);
  assert.deepEqual(session.load(storage,paper,2).answers,[2,null]);
  assert.equal(session.save(storage,paper,{...snapshot(),attemptId:'older-tab',startedAt:500,updatedAt:Date.now()+20000}),false);
  assert.equal(session.clear(storage,paper,'old-attempt'),false);
  assert.equal(session.clear(storage,paper,'attempt-1'),true);
});
