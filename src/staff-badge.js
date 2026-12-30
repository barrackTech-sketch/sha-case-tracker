import './staff-badge.css';

const labels = {
  super_admin: ['Super Admin','super'],
  admin: ['Admin','admin'],
  officer: ['Officer','officer'],
  volunteer: ['Volunteer','volunteer']
};
const layout = document.getElementById('appLayout');
let badge, request = 0;
async function displayBadge() {
  const version = ++request;
  if (!layout || layout.hidden) { badge?.remove(); badge = null; document.body.classList.remove('has-staff-badge'); return; }
  try {
    const sb = window.sb; if (!sb) return;
    const { data:auth, error:authError } = await sb.auth.getUser();
    if (authError || !auth?.user) return;
    const { data, error } = await sb.from('officer_profiles').select('role').eq('user_id',auth.user.id).maybeSingle();
    if (error || version !== request || layout.hidden || !labels[data?.role]) return;
    const [label, tone] = labels[data.role], name = document.getElementById('headerOfficer');
    if (!name) return;
    badge?.remove(); badge = document.createElement('span');
    badge.className = 'staff-level-badge staff-level-' + tone; badge.textContent = label;
    name.after(badge); document.body.classList.add('has-staff-badge');
  } catch { /* Leave the existing header unchanged if the profile is unavailable. */ }
}
if (layout) {
  new MutationObserver(displayBadge).observe(layout,{attributes:true,attributeFilter:['hidden']});
  displayBadge();
}
