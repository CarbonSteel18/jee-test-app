const test = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../js/navigation-policy.js');

test('navigation policy enforces revisit and free-section restrictions while allowing sequential progression', () => {
  const sections = [0,0,1,1], visited = [true,false,false,false];
  assert.equal(policy.canNavigate(0,1,visited,sections,{free:false,revisit:false}),true);
  assert.equal(policy.canNavigate(1,0,visited,sections,{free:false,revisit:false}),false);
  assert.equal(policy.canNavigate(1,2,visited,sections,{free:false,revisit:false}),true);
  assert.equal(policy.canNavigate(0,2,visited,sections,{free:false,revisit:true}),false);
  assert.equal(policy.canNavigate(2,0,visited,sections,{free:true,revisit:true}),true);
  assert.equal(policy.canNavigate(2,4,visited,sections,{free:true,revisit:true}),false);
});
