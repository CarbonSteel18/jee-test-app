const test = require('node:test');
const assert = require('node:assert/strict');
const scoring = require('../js/scoring-engine.js');
const q = (type, ans, mk, extra={}) => ({ id:'Q1', type, ans, mk, ...extra });
const legacy = { mcq:{c:4,w:-1}, multi:{c:4,w:-1}, integer:{c:4,w:-1} };

test('single choice awards correct marks, deducts wrong marks and gives zero for blank', () => {
  const item=q('mcq',2,{c:4,w:-1});
  assert.equal(scoring.evaluateQuestion(item,2).marks,4);
  assert.equal(scoring.evaluateQuestion(item,1).marks,-1);
  assert.equal(scoring.evaluateQuestion(item,null).marks,0);
});
test('multiple exact set receives full marks independent of selection order', () => {
  assert.equal(scoring.evaluateQuestion(q('multi',[0,2],{c:4,w:-2,p:1,wm:'flat'}),[2,0]).marks,4);
});
test('multiple partial credit is awarded for correct-only subsets', () => {
  assert.equal(scoring.evaluateQuestion(q('multi',[0,1,2],{c:4,w:-2,p:1,wm:'flat'}),[0,2]).marks,2);
});
test('flat wrong mode applies one penalty to mixed selections', () => {
  assert.equal(scoring.evaluateQuestion(q('multi',[0,1],{c:4,w:-2,p:1,wm:'flat'}),[0,3]).marks,-1);
});
test('per-option wrong mode applies one penalty per incorrect selection', () => {
  assert.equal(scoring.evaluateQuestion(q('multi',[0,1],{c:4,w:-2,p:1,wm:'perOption'}),[0,2,3]).marks,-3);
});
test('multiple blank is unattempted and earns zero', () => {
  const r=scoring.evaluateQuestion(q('multi',[0,1],{c:4,w:-2,p:1,wm:'flat'}),[]);
  assert.equal(r.status,'u'); assert.equal(r.marks,0);
});
test('multiple scores are capped at the full-correct award', () => {
  assert.equal(scoring.evaluateQuestion(q('multi',[0,1],{c:4,w:0,p:5,wm:'flat'}),[0]).marks,4);
});
test('numerical tolerance includes the exact boundary', () => {
  const item=q('integer',10,{c:4,w:-1},{tol:0.01});
  assert.equal(scoring.evaluateQuestion(item,'10.01').marks,4);
  assert.equal(scoring.evaluateQuestion(item,'10.0101').marks,-1);
});
test('numerical parser rejects trailing junk and non-finite values', () => {
  const item=q('integer',10,{c:4,w:-1},{tol:0});
  assert.equal(scoring.evaluateQuestion(item,'10abc').marks,-1);
  assert.equal(scoring.evaluateQuestion(item,'Infinity').marks,-1);
});
test('legacy multi-select without partial marks preserves old scoring', () => {
  const item={type:'multi',ans:[0,2]};
  assert.equal(scoring.evaluateQuestion(item,[0],legacy).marks,0);
  assert.equal(scoring.evaluateQuestion(item,[0,1],legacy).marks,-1);
});
test('question-level scheme overrides global marking', () => {
  assert.equal(scoring.evaluateQuestion(q('mcq',1,{c:5,w:-3}),1,legacy).marks,5);
});
test('paper aggregation sums question scores and section maximums', () => {
  const sections=[{name:'Physics',subject:'Physics',questions:[
    q('mcq',0,{c:4,w:-1}),q('integer',5,{c:4,w:0},{tol:0})
  ]},{name:'Chemistry',subject:'Chemistry',questions:[q('mcq',1,{c:4,w:-1})]}];
  const report=scoring.evaluatePaper(sections,[0,'5',0],legacy);
  assert.equal(report.total,7); assert.equal(report.maxMarks,12);
  assert.equal(report.subjects.find(x=>x.subject==='Physics').marks,8);
  assert.equal(report.counts.correct,2); assert.equal(report.counts.wrong,1);
});
test('paper report is deterministic and JSON serializable', () => {
  const sections=[{name:'Maths',questions:[q('mcq',0,{c:4,w:-1})]}];
  const a=scoring.serialize(scoring.evaluatePaper(sections,[0],legacy));
  const b=scoring.serialize(scoring.evaluatePaper(sections,[0],legacy));
  assert.equal(a,b); assert.doesNotThrow(()=>JSON.parse(a));
});

test('multiple response with only incorrect selections receives configured penalty', () => {
  const item=q('multi',[0,1],{c:4,w:-2,p:1,wm:'flat'});
  assert.equal(scoring.evaluateQuestion(item,[3]).marks,-2);
});
test('unanswered numerical question remains zero and is not penalized', () => {
  const r=scoring.evaluateQuestion(q('integer',2,{c:4,w:-1},{tol:0.1}), '');
  assert.equal(r.status,'u'); assert.equal(r.marks,0); assert.equal(r.attempted,false);
});
test('subject aggregation combines sections sharing the same subject', () => {
  const sections=[
    {name:'Physics A',subject:'Physics',questions:[q('mcq',0,{c:4,w:-1})]},
    {name:'Physics B',subject:'Physics',questions:[q('mcq',1,{c:4,w:-1})]}
  ];
  const report=scoring.evaluatePaper(sections,[0,1]);
  const physics=report.subjects.find(x=>x.subject==='Physics');
  assert.equal(report.total,8); assert.equal(physics.marks,8); assert.equal(physics.maxMarks,8);
});
test('partial multiple-select response is identified separately from fully correct', () => {
  const r=scoring.evaluateQuestion(q('multi',[0,1,2],{c:4,w:-2,p:1,wm:'flat'}),[0]);
  assert.equal(r.status,'p'); assert.equal(r.marks,1);
});
