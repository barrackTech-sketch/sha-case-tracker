import test from 'node:test';
import assert from 'node:assert/strict';
import {assignmentPlan} from '../src/auto-assignment.js';
test('assigns oldest first to least-loaded on-duty officers',()=>{
  const officers=[{id:'a',full_name:'A'},{user_id:'b',id:'profile-b',full_name:'B'}];
  const cases=[
    {id:'old',created_at:'2026-01-01',status:'Received'},
    {id:'new',created_at:'2026-01-03',status:'In Progress'},
    {id:'open',assigned_to:'a',status:'Received'},
    {id:'closed',assigned_to:'b',status:'Resolved'}
  ];
  assert.deepEqual(assignmentPlan(cases,officers).map(x=>[x.caseId,x.officerId]),[['old','b'],['new','a']]);
});
test('returns no assignments without eligible officers',()=>{
  assert.deepEqual(assignmentPlan([{id:'1'}],[]),[]);
});
