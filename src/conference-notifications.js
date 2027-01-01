import './conference-notifications.css';
import { setPortalLink } from './portal-links.js';

const categories = ['General', 'Meeting', 'Urgent', 'Training', 'System'];
const $ = id => document.getElementById(id);
let conferenceTimer, conferenceVersion = 0, pageVersion = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The notification service is unavailable. Please reload.');
  return window.sb;
}
function dateLabel(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(date).replace(/\b(am|pm)\b/gi, value => value.toUpperCase()) : '';
}
function currentPage(title) { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === title; }
async function notifications(limit, includeOwner = false) {
  const sb = await client();
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    let query = sb.from('notifications').select('id,title,message,category,is_pinned,author_name,created_at' + (includeOwner ? ',created_by' : ''))
      .order('is_pinned', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).order('id', { ascending: false });
    query = limit ? query.limit(limit) : query.range(offset, offset + 999);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data || []));
    if (limit || (data || []).length < 1000) return rows;
  }
}
function noticeCard(row) {
  const card = element('article', 'cn-notice');
  const meta = element('div', 'cn-notice-meta');
  if (row.is_pinned) meta.append(element('span', 'cn-badge cn-pinned', 'Pinned'));
  meta.append(element('span', 'cn-badge', row.category || 'General'));
  card.append(meta, element('h3', '', row.title || 'Notification'), element('p', 'cn-message-text', row.message || ''));
  card.append(element('small', 'cn-byline', [row.author_name, dateLabel(row.created_at)].filter(Boolean).join(' · ')));
  return card;
}
async function loadPublicNotices() {
  const list = $('publicNotificationList'); if (!list) return;
  try {
    const rows = await notifications(5);
    list.replaceChildren(...(rows.length ? rows.map(noticeCard) : [element('p', 'cn-muted', 'No notifications at this time.')]));
  } catch (error) { list.replaceChildren(element('p', 'cn-muted', 'Notifications could not be loaded. Please try again later.')); }
}
function mountPublicNotices() {
  const track = $('publicHomePanel'); if (!track || $('publicNotifications')) return;
  const section = element('section', 'cn-public'); section.id = 'publicNotifications';
  const list = element('div', 'cn-list', 'Loading notifications…'); list.id = 'publicNotificationList';
  section.append(element('h2', '', 'Notifications'), list); track.append(section); loadPublicNotices();
}
function stopConference() { clearInterval(conferenceTimer); conferenceTimer = null; ++conferenceVersion; }
function renderConference(container) {
  const version = conferenceVersion;
  const summary = element('section', 'cn-room-summary');
  const roomTitle = element('h3', '', 'Loading conference…');
  const byline = element('p', 'cn-muted');
  const join = element('a', 'cn-primary cn-join', 'Join Conference'); join.hidden = true;
  const empty = element('p', 'cn-muted', 'No conference link yet. Create a meeting and paste the link below.'); empty.hidden = true;
  summary.append(roomTitle, byline, join, empty);
  const help = element('p', 'cn-muted', 'To start: open meet.google.com, tap New meeting, copy the link, paste it here, then all officers tap Join Conference.');
  const create = element('a', 'cn-secondary', 'Create Google Meet'); setPortalLink(create, 'Google Meet', 'https://meet.google.com/new');
  const form = element('form', 'cn-form');
  function field(label, input) { const wrap = element('label', 'cn-field'); wrap.append(element('span', '', label), input); return wrap; }
  const title = element('input'); title.required = true; title.maxLength = 180; title.placeholder = 'Meeting title';
  const url = element('input'); url.type = 'url'; url.required = true; url.placeholder = 'Paste Google Meet or Zoom link';
  const save = element('button', 'cn-primary', 'Save conference link'); save.type = 'submit'; save.disabled = true;
  const clear = element('button', 'cn-secondary', 'Clear link'); clear.type = 'button'; clear.disabled = true;
  const tools = element('div', 'cn-tools'); tools.append(save, clear);
  const feedback = element('p', 'cn-feedback'); feedback.setAttribute('role', 'status');
  form.append(field('Meeting title', title), field('Meeting link', url), tools, feedback);
  container.replaceChildren(summary, help, create, form);
  let dirty = false, saving = false, request = 0, loaded = false;
  form.addEventListener('input', () => { dirty = true; });
  function inform(message, failed = false) { feedback.textContent = message; feedback.classList.toggle('cn-error', failed); }
  function validLink(value) {
    try { const parsed = new URL(value); return ['https:', 'http:'].includes(parsed.protocol) ? parsed.href : ''; }
    catch { return ''; }
  }
  function current() { return version === conferenceVersion && currentPage('Conference'); }
  async function load() {
    if (!current() || saving) return;
    const sequence = ++request;
    try {
      const sb = await client();
      const { data: row, error } = await sb.from('conference_room').select('id,meeting_url,title,updated_by_name,updated_at').eq('id', 1).maybeSingle();
      if (error) throw error;
      if (!row) throw Error('Conference room record was not found.');
      if (!current() || sequence !== request) return;
      loaded = true; roomTitle.textContent = row.title || 'Officer Conference';
      byline.textContent = [row.updated_by_name ? 'Updated by ' + row.updated_by_name : '', row.updated_at ? dateLabel(row.updated_at) : ''].filter(Boolean).join(' · ');
      const meetingLink = validLink(row.meeting_url || '');
      join.hidden = !meetingLink; empty.hidden = Boolean(row.meeting_url);
      if (meetingLink) setPortalLink(join, row.title || 'Conference', meetingLink); else join.removeAttribute('href');
      if (row.meeting_url && !meetingLink) inform('The saved meeting link is invalid. Replace it with a web link.', true);
      if (!dirty) { title.value = row.title || ''; url.value = row.meeting_url || ''; }
      save.disabled = false; clear.disabled = !row.meeting_url;
    } catch (error) {
      if (!current() || sequence !== request) return;
      if (!loaded) roomTitle.textContent = 'Conference unavailable';
      inform(error.message || 'Conference link could not be loaded.', true);
    }
  }
  async function write(clearLink) {
    if (saving || !loaded) return;
    const link = validLink(url.value.trim());
    if (!clearLink && (!title.value.trim() || !link)) { inform('Enter a meeting title and a valid web link.', true); return; }
    if (clearLink && !window.confirm('Clear the shared conference link?')) return;
    saving = true; ++request; save.disabled = true; clear.disabled = true; inform(clearLink ? 'Clearing link…' : 'Saving link…');
    try {
      const author = await officerIdentity();
      const changes = { meeting_url: clearLink ? null : link, updated_by_name: author.name, updated_at: new Date().toISOString() };
      if (!clearLink) changes.title = title.value.trim();
      const { data, error } = await author.sb.from('conference_room').update(changes).eq('id', 1).select('id').maybeSingle();
      if (error || !data) throw error || Error('Conference room record could not be updated.');
      dirty = false; inform(clearLink ? 'Conference link cleared.' : 'Conference link saved.');
    } catch (error) { inform(error.message || 'Conference link could not be saved.', true); }
    finally { saving = false; if (current()) { save.disabled = false; await load(); } }
  }
  form.onsubmit = event => { event.preventDefault(); write(false); };
  clear.onclick = () => write(true);
  load(); conferenceTimer = setInterval(load, 30000);
}
async function officerIdentity() {
  const sb = await client(); const { data, error } = await sb.auth.getUser();
  if (error || !data?.user) throw Error('Sign in again to manage notifications.');
  let { data: profile, error: profileError } = await sb.from('officer_profiles').select('full_name,role').eq('user_id', data.user.id).maybeSingle();
  if (!profile && !profileError) ({ data: profile, error: profileError } = await sb.from('officer_profiles').select('full_name,role').eq('id', data.user.id).maybeSingle());
  if (profileError) throw profileError;
  return { sb, user: data.user, role: profile?.role || 'officer', name: profile?.full_name?.trim() || data.user.email || 'Officer' };
}
function renderNotifications(container, version) {
  const form = element('form', 'cn-form');
  function field(label, input) { const wrap = element('label', 'cn-field'); wrap.append(element('span', '', label), input); return wrap; }
  const title = element('input'); title.required = true; title.maxLength = 180; title.placeholder = 'Notification title';
  const message = element('textarea'); message.required = true; message.maxLength = 5000; message.placeholder = 'Write your message';
  const category = element('select'); categories.forEach(value => { const option = element('option', '', value); option.value = value; category.append(option); });
  const pin = element('input'); pin.type = 'checkbox'; const pinLabel = element('label', 'cn-check'); pinLabel.append(pin, document.createTextNode('Pin this notification'));
  const submit = element('button', 'cn-primary', 'Post notification'); submit.type = 'submit';
  const feedback = element('p', 'cn-feedback'); feedback.setAttribute('role', 'status');
  form.append(field('Title', title), field('Message', message), field('Category', category), pinLabel, submit, feedback);
  const list = element('div', 'cn-list');
  container.replaceChildren(form, element('h3', 'cn-list-title', 'All notifications'), list);
  let identity;
  function inform(text, failed = false) { feedback.textContent = text; feedback.classList.toggle('cn-error', failed); }
  async function refresh() {
    list.replaceChildren(element('p', 'cn-muted', 'Loading notifications…'));
    try {
      const rows = await notifications(null, true);
      if (version !== pageVersion || !currentPage('Notifications')) return;
      list.replaceChildren();
      if (!rows.length) list.append(element('p', 'cn-muted', 'No notifications yet.'));
      for (const row of rows) {
        const card = noticeCard(row);
        if (identity && ['admin','super_admin'].includes(identity.role)) {
          const remove = element('button', 'cn-secondary', 'Delete'); remove.type = 'button';
          remove.onclick = async () => {
            if (!window.confirm('Delete this notification?')) return;
            remove.disabled = true;
            try {
              const { data, error } = await identity.sb.from('notifications').delete().eq('id', row.id).select('id').maybeSingle();
              if (error || !data) throw error || Error('Notification could not be deleted.');
              inform('Notification deleted.'); await refresh(); loadPublicNotices();
            } catch (error) { inform(error.message || 'Delete failed.', true); remove.disabled = false; }
          };
          card.append(remove);
        }
        list.append(card);
      }
    } catch (error) { list.replaceChildren(element('p', 'cn-error', error.message || 'Notifications could not be loaded.')); }
  }
  officerIdentity().then(async result => { identity = result; if (version === pageVersion) await refresh(); }).catch(error => inform(error.message || 'Officer details could not be loaded.', true));
  form.onsubmit = async event => {
    event.preventDefault(); if (!title.value.trim() || !message.value.trim()) return inform('Enter a title and message.', true);
    submit.disabled = true; inform('Posting notification…');
    try {
      const author = await officerIdentity();
      const { error } = await author.sb.from('notifications').insert({ title: title.value.trim(), message: message.value.trim(), category: category.value, is_pinned: pin.checked, created_by: author.user.id, author_name: author.name });
      if (error) throw error;
      identity = author; form.reset(); inform('Notification posted.'); await refresh(); loadPublicNotices();
    } catch (error) { inform(error.message || 'Notification could not be posted.', true); }
    finally { submit.disabled = false; }
  };
}
export function renderConferenceNotifications(page) {
  const title = page === 'conference' ? 'Conference' : 'Notifications';
  if (!currentPage(title)) return;
  const version = ++pageVersion;
  stopConference(); $('otherTitle').textContent = title; $('otherText').hidden = true;
  const container = $('otherStats');
  if (page === 'conference') renderConference(container); else renderNotifications(container, version);
}
mountPublicNotices();
const layout = $('appLayout'), heading = $('pagetitle');
if (layout && heading) {
  const observer = new MutationObserver(() => {
    if (!currentPage('Conference')) stopConference();
    if (layout.hidden || !currentPage('Notifications')) ++pageVersion;
  });
  observer.observe(layout, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(heading, { childList: true, subtree: true, characterData: true });
}
