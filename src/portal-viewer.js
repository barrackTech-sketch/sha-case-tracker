import './portal-viewer.css';
import { portalHref } from './portal-links.js';

let viewer, previousFocus, inertNodes = [];
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}
function readPortal() {
  if (location.pathname.replace(/\/+$/, '') !== '/portal') return null;
  const params = new URLSearchParams(location.search);
  try {
    const address = params.get('url');
    const normalized = new URL(portalHref(params.get('name'), address), location.origin);
    return { name: normalized.searchParams.get('name'), url: normalized.searchParams.get('url') };
  } catch { return { invalid:true }; }
}
function removeViewer() {
  if (!viewer) return;
  viewer.remove(); viewer = null;
  inertNodes.forEach(node => { node.inert = false; }); inertNodes = [];
  document.body.classList.remove('portal-open');
  previousFocus?.focus?.(); previousFocus = null;
}
function back() {
  if (history.state?.afyalinkPortalFromApp) history.back();
  else location.replace('/');
}
function render() {
  const portal = readPortal();
  if (!portal) { removeViewer(); return; }
  removeViewer();
  previousFocus = document.activeElement;
  viewer = el('main','portal-viewer'); viewer.setAttribute('aria-label','Portal Viewer');
  const bar = el('header','portal-bar');
  const backButton = el('button','portal-button','← Back'); backButton.type = 'button'; backButton.onclick = back;
  const title = el('h1','portal-title',portal.name || 'Portal Viewer');
  const refresh = el('button','portal-button','Refresh'); refresh.type = 'button';
  const close = el('button','portal-button','✕'); close.type = 'button'; close.setAttribute('aria-label','Close portal and return Home'); close.onclick = () => location.replace('/');
  bar.append(backButton, title, refresh, close); viewer.append(bar);
  if (portal.invalid) {
    viewer.append(el('p','portal-note','This service link is invalid. Return Home and choose a service again.'));
    refresh.hidden = true;
  } else {
    const host = new URL(portal.url).hostname;
    const government = host.endsWith('.go.ke') || host === 'go.ke';
    const note = el('p','portal-note',government ? 'You are accessing the official government portal through Afyalink. Never share your PIN or OTP with anyone.' : 'You are opening an external service through Afyalink. Never share your PIN or OTP with anyone.');
    const stage = el('div','portal-stage');
    const loading = el('div','portal-loading'); loading.setAttribute('role','status');
    loading.append(el('span','portal-spinner'),el('span','','Loading official portal, please wait...'));
    const frame = el('iframe','portal-frame'); frame.title = portal.name;
    frame.setAttribute('allow','camera; microphone; geolocation');
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    function load() {
      loading.hidden = false;
      frame.src = portal.url;
    }
    frame.addEventListener('load',() => { loading.hidden = true; });
    refresh.onclick = load;
    stage.append(frame,loading);
    const footer = el('footer','portal-fallback');
    const direct = el('a','','Portal not loading? Open it directly');
    direct.href = portal.url; direct.target = '_blank'; direct.rel = 'noopener noreferrer';
    footer.append(direct); viewer.append(note,stage,footer);
    load();
  }
  document.body.append(viewer);
  inertNodes = [...document.body.children].filter(node => node !== viewer && !node.inert);
  inertNodes.forEach(node => { node.inert = true; });
  document.body.classList.add('portal-open'); backButton.focus();
}
document.addEventListener('click',event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a[href]'); if (!link || link.target === '_blank') return;
  const url = new URL(link.href,location.href);
  if (url.origin !== location.origin || url.pathname !== '/portal') return;
  event.preventDefault();
  history.pushState({ afyalinkPortalFromApp:true },'',url.pathname + url.search);
  render();
});
window.addEventListener('popstate',render);
render();
