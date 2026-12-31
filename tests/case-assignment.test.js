import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesAssignment,assignmentBadge} from '../src/case-assignment.js';
test('assignment filters distinguish unassigned and current officer',()=>{
  assert.equal(matchesAssignment({assigned_to:null},'unassigned','a'),true);
  assert.equal(matchesAssignment({assigned_to:'a'},'mine','a'),true);
  assert.equal(matchesAssignment({assigned_to:'b'},'mine','a'),false);
  assert.equal(matchesAssignment({assigned_to:null},'mine',null),false);
  assert.equal(matchesAssignment({assigned_to:'a'},'all','b'),true);
});
test('assignment badge escapes names using supplied encoder',()=>{
  assert.match(assignmentBadge({assigned_name:'<name>'},v=>v.replaceAll('<','&lt;')), /&lt;name>/);
  assert.match(assignmentBadge({},String),/Unassigned/);
});
