import test from 'node:test';
import assert from 'node:assert/strict';
import {nairobiDayBounds,waitingDays} from '../src/admin-summary.js';
test('Nairobi day boundaries cross UTC midnight correctly',()=>{
  assert.deepEqual(nairobiDayBounds(new Date('2026-12-30T22:00:00Z')),['2026-12-30T21:00:00.000Z','2026-12-31T21:00:00.000Z']);
});
test('waiting days use elapsed whole days',()=>{
  assert.equal(waitingDays('2026-12-18T12:00:00Z',Date.parse('2026-12-30T11:00:00Z')),11);
  assert.equal(waitingDays('2026-12-31T12:00:00Z',Date.parse('2026-12-30T12:00:00Z')),0);
});
