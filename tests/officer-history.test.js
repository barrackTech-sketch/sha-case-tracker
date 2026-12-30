import test from 'node:test';
import assert from 'node:assert/strict';
import { createOfficerHistory, officerHash, parseOfficerHash } from '../src/officer-history.js';

function browser(url = 'https://example.test/officer') {
  let entries = [{ url, state: null }], index = 0;
  const listeners = new Map();
  const win = {
    get location() { return new URL(entries[index].url); },
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    history: {
      get state() { return entries[index].state; },
      replaceState(state, _, url) { entries[index] = { state, url: new URL(url, win.location).href }; },
      pushState(state, _, url) { entries = entries.slice(0, index + 1); entries.push({ state, url: new URL(url, win.location).href }); index++; },
      back() { if (index) { index--; for (const fn of listeners.get('popstate') || []) fn(); for (const fn of listeners.get('hashchange') || []) fn(); } },
    },
  };
  return win;
}
test('dashboard tabs push entries and browser back restores each tab', () => {
  const win = browser(), rendered = [];
  const router = createOfficerHistory({ window: win, render: route => rendered.push(route.page), isDashboardOpen: () => true });
  router.start(); router.navigate({ page: 'officers' }); router.navigate({ page: 'conference' });
  win.history.back(); win.history.back();
  assert.deepEqual(rendered, ['dashboard', 'officers', 'conference', 'officers', 'dashboard']);
  assert.equal(win.location.hash, '#dashboard');
});
test('direct links and the visible Back fallback open the expected page', () => {
  const win = browser('https://example.test/officer#conference'), rendered = [];
  const router = createOfficerHistory({ window: win, render: route => rendered.push(route.page), isDashboardOpen: () => true });
  router.start(); router.back();
  assert.deepEqual(rendered, ['conference', 'dashboard']);
  assert.equal(win.location.hash, '#dashboard');
});
test('case filters round trip through the URL', () => {
  const route = { page: 'cases', status: 'In Progress', onlyOverdue: true };
  assert.deepEqual(parseOfficerHash(officerHash(route)), route);
  assert.equal(parseOfficerHash('#videos/sample-1'), null);
});
