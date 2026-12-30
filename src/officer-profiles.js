import './officer-profiles.css';

const $ = id => document.getElementById(id);
const intervalMs = 30000;
const onlineWindowMs = 120000;
const fields = [['full_name', 'Full name'], ['phone', 'Phone'], ['station', 'Station'], ['county', 'County'], ['role_title', 'Role / title'], ['bio', 'Bio']];
const columns = 'id,full_name,phone,station,county,role_title,bio,avatar_url,last_seen_at,updated_at';
let presenceTimer, directoryTimer, layoutObserver, presenceUser, pending = false, lastPresenceError = '';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function stopDirectory() { clearInterval(directoryTimer); directoryTimer = null; }
function stopPresence() {
  clearInterval(presenceTimer); presenceTimer = null; presenceUser = null; stopDirectory();
}
export function startPresence(user) {
  stopPresence(); presenceUser = user.id;
  const layout = $('appLayout');
  if (!layout) return;
  if (!layoutObserver) {
    layoutObserver = new MutationObserver(() => { if (layout.hidden) stopPresence(); });
    layoutObserver.observe(layout, { attributes: true, attributeFilter: ['hidden'] });
  }
  async function heartbeat() {
    if (!presenceUser || presenceUser !== user.id || layout.hidden || pending) return;
    pending = true;
    try {
      const { error } = await window.sb.from('officer_profiles').upsert({ id: user.id, last_seen_at: new Date().toISOString() }, { onConflict: 'id', defaultToNull: false });
      const message = error?.message || '';
      if (message && message !== lastPresenceError) console.warn('Officer presence:', message);
      lastPresenceError = message;
    } catch (error) { console.warn('Officer presence could not be updated:', error.message); }
    finally { pending = false; }
  }
  heartbeat(); presenceTimer = setInterval(heartbeat, intervalMs);
}
function isPage(title) { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === title; }
function avatar(profile) {
  const wrap = element('div', 'op-avatar');
  const initials = (profile.full_name || 'Officer').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  wrap.append(element('span', '', initials));
  if (profile.avatar_url) {
    const image = element('img'); image.src = profile.avatar_url; image.alt = ''; image.loading = 'lazy';
    image.onload = () => { wrap.querySelector('span').hidden = true; };
    image.onerror = () => image.remove(); wrap.append(image);
  }
  return wrap;
}
function timestamp(value) { const time = Date.parse(value || ''); return Number.isFinite(time) ? time : 0; }
function isOnline(profile, now = Date.now()) { const time = timestamp(profile.last_seen_at); return time > 0 && time <= now && now - time <= onlineWindowMs; }
function formatSeen(value) {
  const time = timestamp(value); if (!time) return 'Last seen: Never';
  const formatted = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(time).replace(/\b(am|pm)\b/gi, match => match.toUpperCase());
  return 'Last seen: ' + formatted;
}
function status(node, message, failed = false) { node.textContent = message; node.classList.toggle('op-error', failed); }

export function renderOfficerPage(page) {
  const title = page === 'profile' ? 'My Profile' : 'Officers';
  if (!isPage(title)) return;
  stopDirectory();
  $('otherTitle').textContent = title;
  $('otherText').hidden = false;
  $('otherText').textContent = page === 'profile' ? 'Manage your officer directory profile.' : 'Officer directory and current presence.';
  const container = $('otherStats'); container.replaceChildren();
  if (page === 'profile') renderProfile(container); else {
    loadDirectory(container);
    directoryTimer = setInterval(() => {
      if (!isPage('Officers')) { stopDirectory(); return; }
      loadDirectory(container);
    }, intervalMs);
  }
}
async function renderProfile(container) {
  container.append(element('p', 'op-message', 'Loading profile…'));
  try {
    const sb = window.sb;
    const { data: auth, error: authError } = await sb.auth.getUser();
    if (authError || !auth?.user) throw Error('Sign in again to edit your profile.');
    const user = auth.user;
    const { data: record, error } = await sb.from('officer_profiles').select(columns).eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (!isPage('My Profile')) return;
    const profile = record || {}; const form = element('form', 'op-form');
    const photo = element('div', 'op-photo'); photo.append(avatar(profile));
    const photoLabel = element('label', 'op-field'); photoLabel.append(element('span', '', 'Profile photo'));
    const file = element('input'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp'; photoLabel.append(file);
    const inputs = {};
    for (const [key, label] of fields) {
      const field = element('label', 'op-field'); field.append(element('span', '', label));
      const input = element(key === 'bio' ? 'textarea' : 'input'); input.value = profile[key] || '';
      if (key === 'full_name') input.required = true;
      if (key === 'phone') input.type = 'tel';
      input.maxLength = key === 'bio' ? 2000 : 180; inputs[key] = input; field.append(input); form.append(field);
    }
    const save = element('button', 'op-save', 'Save profile'); save.type = 'submit';
    const message = element('p', 'op-message'); message.setAttribute('role', 'status');
    form.prepend(photo, photoLabel); form.append(save, message); container.replaceChildren(form);
    form.onsubmit = async event => {
      event.preventDefault(); const selected = file.files?.[0];
      if (selected && (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024)) {
        status(message, 'Choose a JPEG, PNG or WebP image under 5 MB.', true); return;
      }
      save.disabled = true; status(message, 'Saving profile…');
      try {
        let avatarUrl = profile.avatar_url || null;
        if (selected) {
          const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[selected.type];
          const path = user.id + '/' + crypto.randomUUID() + '.' + ext;
          const { error: uploadError } = await sb.storage.from('officer-avatars').upload(path, selected, { contentType: selected.type, upsert: false });
          if (uploadError) throw uploadError;
          avatarUrl = sb.storage.from('officer-avatars').getPublicUrl(path).data.publicUrl;
        }
        const values = Object.fromEntries(fields.map(([key]) => [key, inputs[key].value.trim()]));
        const { error: saveError } = await sb.from('officer_profiles').upsert({ id: user.id, ...values, avatar_url: avatarUrl, updated_at: new Date().toISOString() }, { onConflict: 'id', defaultToNull: false });
        if (saveError) throw saveError;
        profile.avatar_url = avatarUrl; file.value = ''; photo.replaceChildren(avatar({ ...values, avatar_url: avatarUrl }));
        status(message, 'Profile saved.');
      } catch (error) { status(message, error.message || 'Profile could not be saved.', true); }
      finally { save.disabled = false; }
    };
  } catch (error) {
    if (isPage('My Profile')) container.replaceChildren(element('p', 'op-message op-error', error.message || 'Profile could not be loaded.'));
  }
}
async function loadDirectory(container) {
  if (!container.childElementCount) container.append(element('p', 'op-message', 'Loading officers…'));
  try {
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await window.sb.from('officer_profiles').select(columns).range(offset, offset + 999);
      if (error) throw error;
      rows.push(...(data || [])); if ((data || []).length < 1000) break;
    }
    if (!isPage('Officers')) return;
    const now = Date.now();
    rows.sort((a, b) => Number(isOnline(b, now)) - Number(isOnline(a, now)) || timestamp(b.last_seen_at) - timestamp(a.last_seen_at));
    const grid = element('div', 'op-grid');
    for (const profile of rows) {
      const card = element('article', 'op-card'); card.append(avatar(profile));
      card.append(element('h3', '', profile.full_name || 'Officer'), element('p', 'op-role', profile.role_title || 'SHA Officer'));
      const online = isOnline(profile, now), presence = element('p', 'op-presence');
      presence.append(element('span', 'op-dot' + (online ? ' online' : '')), document.createTextNode(online ? 'Online' : formatSeen(profile.last_seen_at)));
      card.append(presence);
      for (const [key, label] of [['station', 'Station'], ['county', 'County'], ['phone', 'Phone']]) card.append(element('p', 'op-detail', label + ': ' + (profile[key] || 'Not provided')));
      grid.append(card);
    }
    container.replaceChildren(rows.length ? grid : element('p', 'op-message', 'No officer profiles found.'));
  } catch (error) {
    if (isPage('Officers')) container.replaceChildren(element('p', 'op-message op-error', error.message || 'Officer directory could not be loaded.'));
  }
}
