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

test('matrix match awards full marks for every exact row match', () => {
  const item=q('matrix',[[0],[1,2],[3]],{c:4,w:-1,p:1,wm:'perOption'});
  const response=[[0],[2,1],[3]];
  const r=scoring.evaluateQuestion(item,response);
  assert.equal(r.status,'c'); assert.equal(r.marks,4); assert.equal(r.correctSelections,4);
});
test('matrix match awards row-wise partial credit and penalizes incorrect selections', () => {
  const item=q('matrix',[[0],[1,2],[3]],{c:4,w:-1,p:1,wm:'perOption'});
  const r=scoring.evaluateQuestion(item,[[0],[1,4],[]]);
  assert.equal(r.status,'p'); assert.equal(r.marks,1); // two correct matches minus one incorrect match
  assert.equal(r.correctSelections,2); assert.equal(r.incorrectSelections,1);
});
test('matrix match does not penalize unanswered rows and treats an empty matrix as unattempted', () => {
  const item=q('matrix',[[0],[1]],{c:4,w:-1,p:2,wm:'flat'});
  const blank=scoring.evaluateQuestion(item,[[],[]]);
  const partial=scoring.evaluateQuestion(item,[[0],[]]);
  assert.equal(blank.status,'u'); assert.equal(blank.marks,0);
  assert.equal(partial.status,'p'); assert.equal(partial.marks,2);
});
test('matrix match caps partial accumulation at the full question award', () => {
  const item=q('matrix',[[0,1],[1,2]],{c:4,w:0,p:3,wm:'flat'});
  assert.equal(scoring.evaluateQuestion(item,[[0,1],[1,2]]).marks,4);
});

test('matrix correct-only subset remains partial even when partial marks are configured as zero', () => {
  const item=q('matrix',[[0,1],[1]],{c:4,w:-1,p:0,wm:'perOption'});
  const r=scoring.evaluateQuestion(item,[[0],[]]);
  assert.equal(r.status,'p');
  assert.equal(r.marks,0);
  assert.equal(r.correctSelections,1);
  assert.equal(r.incorrectSelections,0);
});

test('multiple correct-only subset remains partial even when partial marks are zero', () => {
  const item=q('multi',[0,1],{c:4,w:-1,p:0,wm:'perOption'});
  const r=scoring.evaluateQuestion(item,[0]);
  assert.equal(r.status,'p');
  assert.equal(r.marks,0);
});

test('normalizes comma decimals and typographic minus for numerical responses', () => {
  assert.deepEqual(scoring.normalizeNumericResponse('2,5'), {valid:true,empty:false,value:'2.5',changed:true});
  assert.deepEqual(scoring.normalizeNumericResponse('−7'), {valid:true,empty:false,value:'-7',changed:true});
  assert.equal(scoring.normalizeNumericResponse('7e0').value, '7e0');
});

test('rejects unsupported numeric characters without storing a scoreable response', () => {
  const nonAscii = scoring.normalizeNumericResponse('٢');
  const multipleCommas = scoring.normalizeNumericResponse('1,2,3');
  assert.equal(nonAscii.valid, false);
  assert.equal(multipleCommas.valid, false);
  assert.equal(scoring.normalizeNumericResponse('').empty, true);
});

test('JEE Advanced noPartialIfWrong awards partial only for correct-only subsets', () => {
  const item = q('multi',[0,1,2],{c:6,w:-2,p:1,wm:'flat',pm:'noPartialIfWrong'});
  assert.equal(scoring.evaluateQuestion(item,[0,1]).marks,2);
  assert.equal(scoring.evaluateQuestion(item,[0,1,3]).marks,-2);
  assert.equal(scoring.evaluateQuestion(item,[0,1,2]).marks,6);
  assert.equal(scoring.evaluateQuestion(item,[]).marks,0);
  assert.equal(scoring.evaluateQuestion(item,[0,1,3]).status,'w');
});

test('legacy multi-select marking remains unchanged without a partialMode setting', () => {
  const item = q('multi',[0,1,2],{c:6,w:-2,p:1,wm:'flat'});
  assert.equal(scoring.evaluateQuestion(item,[0,1,3]).marks,0);
});

test('mixed multi-select with zero net marks is still classified as partially correct', () => {
  const result = scoring.evaluateQuestion(q('multi',[0,1],{c:4,w:-1,p:1,wm:'flat'}),[0,2]);
  assert.equal(result.marks,0);
  assert.equal(result.status,'p');
});

test('mixed matrix response with zero net marks is still classified as partially correct', () => {
  const result = scoring.evaluateQuestion(q('matrix',[[0,1]],{c:4,w:-1,p:1,wm:'flat'}),[[0,2]]);
  assert.equal(result.marks,0);
  assert.equal(result.status,'p');
});

test('unknown question types and matrix questions without question-level marking fail explicitly', () => {
  assert.throws(() => scoring.evaluateQuestion(q('unknown',0,{c:4,w:-1}),0), /Unsupported normalized question type/);
  assert.throws(() => scoring.evaluateQuestion({type:'matrix',ans:[[0]]},[[0]],legacy), /Missing question-level marking scheme for matrix/);
});
