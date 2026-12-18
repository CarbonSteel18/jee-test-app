const test = require('node:test');
const assert = require('node:assert/strict');
const scoring = require('../js/scoring-engine.js');
const pdf = require('../js/results-pdf.js');
const marking = {mcq:{c:4,w:-1},multi:{c:4,w:-2,p:1,wm:'flat'},integer:{c:4,w:-1}};
const sections = [
  {name:'Physics',subject:'Physics',questions:[
    {type:'mcq',ans:0,mk:marking.mcq},
    {type:'mcq',ans:1,mk:marking.mcq},
    {type:'multi',ans:[0,1],mk:marking.multi}
  ]},
  {name:'Chemistry',subject:'Chemistry',questions:[
    {type:'integer',ans:7,tol:0,mk:marking.integer}
  ]}
];

test('subject and section mark distributions reconcile exactly to the overall report', () => {
  const report = scoring.evaluatePaper(sections,[0,0,[0],null],marking);
  const physics = report.subjects.find(s => s.subject === 'Physics');
  const chemistry = report.subjects.find(s => s.subject === 'Chemistry');
  assert.equal(report.total,4);
  assert.equal(report.maxMarks,16);
  assert.equal(report.counts.correct,1);
  assert.equal(report.counts.partial,1);
  assert.equal(report.counts.wrong,1);
  assert.equal(report.counts.unattempted,1);
  assert.equal(physics.correctMarks,4);
  assert.equal(physics.partialMarks,1);
  assert.equal(physics.wrongMarks,-1);
  assert.equal(physics.marks,4);
  assert.equal(chemistry.unattempted,1);
  assert.equal(chemistry.marks,0);
  assert.equal(pdf.validateReport(report),true);
});

test('PDF report validation rejects mismatched question, subject or section totals', () => {
  const report = scoring.evaluatePaper(sections,[0,0,[0],null],marking);
  const badCounts = structuredClone(report); badCounts.counts.correct++;
  const badSubject = structuredClone(report); badSubject.subjects[0].correctMarks++;
  const badSection = structuredClone(report); badSection.sections[0].marks++;
  const badMaximum = structuredClone(report); badMaximum.subjects[0].maxMarks--;
  assert.throws(() => pdf.validateReport(badCounts),/Question totals/);
  assert.throws(() => pdf.validateReport(badSubject),/Subject outcome counts or mark distribution/);
  assert.throws(() => pdf.validateReport(badSection),/Section or subject totals/);
  assert.throws(() => pdf.validateReport(badMaximum),/Section or subject totals/);
});

test('same-named sections remain independently reconciled by their section identity', () => {
  const repeated = scoring.evaluatePaper([
    {name:'Core',subject:'Physics',questions:[{type:'mcq',ans:0,mk:marking.mcq}]},
    {name:'Core',subject:'Chemistry',questions:[{type:'mcq',ans:1,mk:marking.mcq}]}
  ],[0,1],marking);
  assert.equal(repeated.total,8);
  assert.equal(repeated.questions[0].sectionIndex,0);
  assert.equal(repeated.questions[1].sectionIndex,1);
  assert.equal(pdf.validateReport(repeated),true);
});
