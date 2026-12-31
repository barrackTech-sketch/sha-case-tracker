import './staff-badge.css';
export const staffLevels = {
  super_admin: ['Super Admin','super'], admin: ['Admin','admin'],
  officer: ['Officer','officer'], volunteer: ['Volunteer','volunteer']
};
export function staffBadge(role) {
  const [label,tone] = staffLevels[role] || ['Staff','volunteer'];
  const badge = document.createElement('span');
  badge.className = 'staff-level-badge staff-level-' + tone;
  badge.textContent = label;
  return badge;
}
export async function findProfile(sb, userId, columns = '*') {
  const first = await sb.from('officer_profiles').select(columns).eq('user_id',userId).maybeSingle();
  if (first.error) throw first.error;
  if (first.data) return first.data;
  const fallback = await sb.from('officer_profiles').select(columns).eq('id',userId).maybeSingle();
  if (fallback.error) throw fallback.error;
  return fallback.data;
}
