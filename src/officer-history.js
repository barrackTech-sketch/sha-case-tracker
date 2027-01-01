const pages = new Set(['dashboard', 'cases', 'reports', 'activity', 'profile', 'officers', 'officer-profiles', 'team-activity', 'announcements', 'officer-performance', 'team-chat', 'conference', 'notifications', 'about', 'desk-status', 'help-requests', 'appointments', 'applications', 'stories', 'gallery', 'workspace-videos', 'settings', 'backup']);
const marker = 'shaOfficerNavigation';

export function officerHash({ page, status = '', onlyOverdue = false }) {
  const slug = page === 'profile' ? 'my-profile' : page;
  const params = new URLSearchParams();
  if (page === 'cases' && status) params.set('status', status);
  if (page === 'cases' && onlyOverdue) params.set('overdue', '1');
  return '#' + slug + (params.size ? '?' + params.toString() : '');
}
export function parseOfficerHash(hash) {
  const [slug, query = ''] = String(hash || '').replace(/^#/, '').split('?');
  const page = slug === 'my-profile' ? 'profile' : slug;
  if (!pages.has(page)) return null;
  const params = new URLSearchParams(query);
  return { page, status: page === 'cases' ? params.get('status') || '' : '', onlyOverdue: page === 'cases' && params.get('overdue') === '1' };
}

export function createOfficerHistory({ window: win, render, isDashboardOpen }) {
  let active = false, route = null;
  const stateFor = depth => ({ ...(win.history.state || {}), [marker]: { depth } });
  const depth = () => win.history.state?.[marker]?.depth || 0;
  function apply(next) {
    const key = officerHash(next);
    if (route && officerHash(route) === key) return;
    route = next; render(next);
  }
  function sync() {
    if (!active || !isDashboardOpen()) return;
    let next = parseOfficerHash(win.location.hash);
    if (!next && ['#media', '#videos'].includes(win.location.hash)) {
      next = { page: 'dashboard', status: '', onlyOverdue: false };
      win.history.replaceState(stateFor(0), '', officerHash(next));
    }
    if (!next) return; // Public video links have their own navigation.
    if (!win.history.state?.[marker]) win.history.replaceState(stateFor(0), '', win.location.href);
    apply(next);
  }
  return {
    start() {
      if (active) return;
      active = true; win.addEventListener('popstate', sync); win.addEventListener('hashchange', sync);
      const next = parseOfficerHash(win.location.hash) || { page: 'dashboard', status: '', onlyOverdue: false };
      const initialDepth = win.history.state?.[marker]?.depth || 0;
      win.history.replaceState(stateFor(initialDepth), '', officerHash(next));
      apply(next);
    },
    stop() {
      active = false; route = null;
      win.removeEventListener('popstate', sync); win.removeEventListener('hashchange', sync);
    },
    navigate(next) {
      if (!active || !isDashboardOpen() || !pages.has(next.page)) return;
      const normalized = { page: next.page, status: next.status || '', onlyOverdue: Boolean(next.onlyOverdue) };
      const hash = officerHash(normalized);
      if (route && officerHash(route) === hash) return;
      win.history.pushState(stateFor(depth() + 1), '', hash); apply(normalized);
    },
    back() {
      if (!active || !isDashboardOpen() || !route || route.page === 'dashboard') return;
      if (depth() > 0) { win.history.back(); return; }
      const home = { page: 'dashboard', status: '', onlyOverdue: false };
      win.history.replaceState(stateFor(0), '', officerHash(home)); apply(home);
    },
    current() { return route; },
  };
}

export function mountOfficerBackButton(router, doc) {
  const heading = doc.getElementById('pagetitle');
  if (!heading || doc.getElementById('officerPageBack')) return;
  const button = doc.createElement('button'); button.id = 'officerPageBack'; button.type = 'button';
  button.className = 'officer-page-back'; button.textContent = '← Back'; button.hidden = true;
  button.onclick = () => router.back(); heading.before(button);
  const layout = doc.getElementById('appLayout');
  const observer = new MutationObserver(() => { if (layout.hidden) { router.stop(); button.hidden = true; } });
  observer.observe(layout, { attributes: true, attributeFilter: ['hidden'] });
}
export function updateOfficerBackButton(page, doc) {
  const button = doc.getElementById('officerPageBack'); if (button) button.hidden = page === 'dashboard';
}
