import test from 'node:test';
import assert from 'node:assert/strict';
import {caseCategories,categoryGroups,parseCategories} from '../src/categories.js';
test('shared categories preserve all seven legacy names and put Other last',()=>{
  const legacy=['Person without National ID','Deceased person still active in SHA','Lost phone or SIM','Instant birth certificate request','Wrong personal details','Dependants issue','SHA payment issue'];
  for(const name of legacy) assert.ok(caseCategories.includes(name));
  assert.equal(caseCategories.at(-1),'Other');
  assert.equal(new Set(caseCategories).size,caseCategories.length);
  assert.equal(caseCategories.length,41);
});
test('category groups cover the same list and parse multi-category records',()=>{
  assert.deepEqual(categoryGroups.flatMap(group=>group.items),caseCategories);
  assert.deepEqual(parseCategories('OTP not received | Add child dependant'),['OTP not received','Add child dependant']);
});
