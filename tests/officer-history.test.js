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

test('retired media links return to the dashboard and cannot be opened as tabs', () => {
  const win = browser('https://example.test/officer#media'), rendered = [];
  const router = createOfficerHistory({ window: win, render: route => rendered.push(route.page), isDashboardOpen: () => true });
  router.start();
  router.navigate({ page: 'media' });
  router.navigate({ page: 'reports' });
  router.back();
  assert.deepEqual(rendered, ['dashboard', 'reports', 'dashboard']);
  assert.equal(win.location.hash, '#dashboard');
  assert.equal(parseOfficerHash('#media'), null);
  assert.equal(parseOfficerHash('#public-videos'), null);
});

test('public videos remain available through the read-only feed', async () => {
  const { listPublicVideos } = await import('../src/public-video-manager.js');
  const rows = [{ id: 1, title: 'Public update', video_url: 'https://example.test/video.mp4' }];
  const calls = [];
  const query = {
    select(columns) { calls.push(['select', columns]); return this; },
    order(column) { calls.push(['order', column]); return this; },
    async range(from, to) { calls.push(['range', from, to]); return { data: rows, error: null }; }
  };
  globalThis.window = { sb: { from(table) { calls.push(['from', table]); return query; } } };
  try {
    assert.deepEqual(await listPublicVideos(), rows);
    assert.deepEqual(calls[0], ['from', 'public_videos']);
    assert.deepEqual(calls[2], ['order', 'created_at']);
  } finally { delete globalThis.window; }
});
