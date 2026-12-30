import test from 'node:test';
import assert from 'node:assert/strict';
import { portalHref, setPortalLink } from '../src/portal-links.js';

test('portal URLs preserve service names and destination query parameters', () => {
  const href = new URL(portalHref('Google Maps - Directions', 'https://www.google.com/maps/search/?api=1&query=JOOTRH+Kisumu'), 'https://afyalink.example');
  assert.equal(href.pathname, '/portal');
  assert.equal(href.searchParams.get('name'), 'Google Maps - Directions');
  assert.equal(href.searchParams.get('url'), 'https://www.google.com/maps/search/?api=1&query=JOOTRH+Kisumu');
});

test('portal links open in the app and reject non-web destinations', () => {
  const removed = [];
  const link = { removeAttribute(name) { removed.push(name); } };
  setPortalLink(link, 'AfyaYangu - SHA', 'https://afyayangu.go.ke');
  assert.ok(link.href.startsWith('/portal?'));
  assert.deepEqual(removed, ['target', 'rel']);
  assert.throws(() => portalHref('Invalid', 'javascript:alert(1)'));
  assert.throws(() => portalHref('Invalid', 'https://user:password@example.com/'));
});
