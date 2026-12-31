import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesCaseSearch,shaNumberForCase,waitingForExport,csvText} from '../src/case-export.js';
test('search matches partial names, formatted phones and SHA numbers',()=>{
  const c={full_name:'Jane Achieng',phone:'0712 345 678',description:'SHA number: ABC123456'};
  assert.equal(matchesCaseSearch(c,'ACHieng'),true);
  assert.equal(matchesCaseSearch(c,'345678'),true);
  assert.equal(matchesCaseSearch(c,'abc123'),true);
  assert.equal(shaNumberForCase({member_number:'M12345'}),'M12345');
  assert.equal(matchesCaseSearch(c,'missing'),false);
});
test('CSV escapes quotes and protects spreadsheet formulas',()=>{
  const csv=csvText([['Name','Value'],['"Jane"','=1+1']]);
  assert.ok(csv.startsWith('\ufeff')); assert.ok(csv.includes('""Jane""')); assert.ok(csv.includes("'=1+1"));
});
test('resolved waiting time requires a real resolution date',()=>{
  assert.equal(waitingForExport({status:'Resolved',created_at:'2026-01-01'}),'');
  assert.equal(waitingForExport({status:'Resolved',created_at:'2026-01-01',resolved_at:'2026-01-04'}),3);
});
