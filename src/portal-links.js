export function portalHref(name, address) {
  const url = new URL(address);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error('Invalid service link.');
  return '/portal?' + new URLSearchParams({ name: String(name || url.hostname).slice(0, 120), url: url.href }).toString();
}

export function setPortalLink(anchor, name, address) {
  anchor.href = portalHref(name, address);
  anchor.removeAttribute('target');
  anchor.removeAttribute('rel');
}
