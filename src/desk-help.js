import './desk-help.css';

const $ = id => document.getElementById(id);
const el = (tag, className = '', content = '') => { const node = document.createElement(tag); if (className) node.className = className; if (content) node.textContent = content; return node; };
const statuses = ['Open', 'Busy', 'Closed'];
const waits = ['No waiting', '15 minutes', '30 minutes', '1 hour+'];
const services = ['SHA Registration', 'SHA Payment', 'National ID', 'Birth Certificate', 'Temporary ID', 'Baptismal Card', 'Other'];
const requestStatuses = ['New', 'Called', 'Completed'];
const columns = 'full_name,phone,service,message,status,created_at';
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The service is unavailable. Please reload.');
  return window.sb;
}
function phone254(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '254' + digits.slice(1);
  if (/^[17]\d{8}$/.test(digits)) digits = '254' + digits;
  return /^254[17]\d{8}$/.test(digits) ? digits : '';
}
function whatsapp(phone) { return 'https://wa.me/' + phone + '?text=' + encodeURIComponent('Hello Afyalink, I need help'); }
function select(values) { const node = el('select'); values.forEach(value => { const opt = el('option', '', value); opt.value = value; node.append(opt); }); return node; }
function field(label, input) { const node = el('label', 'dh-field'); node.append(el('span', '', label), input); return node; }
function feedback(node, message, error = false) { node.textContent = message; node.classList.toggle('dh-error', error); }
function current(title) { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === title; }
function officerContainer(title) {
  if (!current(title)) return null;
  $('otherTitle').textContent = title; $('otherText').hidden = true; return $('otherStats');
}
async function updateBadge() {
  const badge = $('helpRequestCount'); if (!badge || $('appLayout')?.hidden) return;
  try { const sb = await client(); const { count, error } = await sb.from('help_requests').select('status', { count: 'exact', head: true }).eq('status', 'New'); if (!error) { badge.textContent = String(count || 0); badge.hidden = !count; } } catch {}
}
async function loadDesk() {
  const sb = await client(); const { data, error } = await sb.from('desk_status').select('id,status,waiting_time').eq('id', 1).maybeSingle();
  if (error) throw error; if (!data) throw Error('Desk status is unavailable.'); return { sb, data };
}
function mountPublic() {
  const home = $('publicHomePanel'), gate = $('loginGate'); if (!home || !gate) return;
  const pill = el('section', 'dh-desk-pill'); pill.hidden = true; pill.setAttribute('aria-label', 'JOOTRH desk status'); pill.setAttribute('role', 'status'); gate.append(pill);
  async function refreshDesk() {
    try {
      const { data } = await loadDesk(); if (!statuses.includes(data.status)) return;
      pill.className = 'dh-desk-pill dh-' + data.status.toLowerCase();
      const label = data.status === 'Open' ? 'Open Now at JOOTRH' : data.status === 'Busy' ? 'Busy at JOOTRH' : 'Closed';
      pill.replaceChildren(el('span', 'dh-dot'), el('strong', '', label));
      if (data.waiting_time) pill.append(el('span', 'dh-wait', 'Waiting: ' + data.waiting_time));
      pill.hidden = false;
    } catch { pill.hidden = true; }
  }
  refreshDesk();
  const request = el('section', 'dh-request'); request.id = 'publicHelpRequest';
  request.append(el('h2', '', 'Request Help'), el('p', '', 'Leave your details and an Afyalink officer will call you.'));
  const form = el('form', 'dh-form');
  const name = el('input'); name.name = 'full_name'; name.required = true; name.autocomplete = 'name'; name.maxLength = 150;
  const phone = el('input'); phone.name = 'phone'; phone.type = 'tel'; phone.required = true; phone.autocomplete = 'tel';
  const service = select(['Select a service', ...services]); service.firstElementChild.value = ''; service.firstElementChild.disabled = true; service.value = ''; service.required = true;
  const message = el('textarea'); message.rows = 3; message.maxLength = 3000;
  const submit = el('button', 'btn primary', 'Submit request'); submit.type = 'submit';
  const result = el('p', 'dh-feedback'); result.setAttribute('role', 'status');
  form.append(field('Full Name', name), field('Phone Number', phone), field('Service Needed', service), field('Message (optional)', message), submit, result);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!name.value.trim() || !phone254(phone.value) || !services.includes(service.value)) { feedback(result, 'Enter your name, a valid Kenyan phone number and a service.', true); return; }
    submit.disabled = true; feedback(result, 'Submitting request…');
    try {
      const sb = await client(); const { error } = await sb.from('help_requests').insert({ full_name: name.value.trim(), phone: phone.value.trim(), service: service.value, message: message.value.trim() || null, status: 'New' });
      if (error) throw error; form.reset(); feedback(result, 'Thank you. An Afyalink officer will call you shortly.');
    } catch (error) { feedback(result, error.message || 'Request could not be submitted. Please try again.', true); }
    finally { submit.disabled = false; }
  };
  request.append(form); const notices = $('publicNotifications'); if (notices) notices.after(request); else home.prepend(request);
  const chat = el('button', 'dh-whatsapp', 'WhatsApp'); chat.type = 'button'; chat.setAttribute('aria-label', 'Choose a WhatsApp line');
  const popup = el('dialog', 'dh-chat-dialog'); popup.setAttribute('aria-label', 'Choose a WhatsApp line');
  const title = el('h2', '', 'Chat on WhatsApp'); const choices = el('div', 'dh-chat-choices');
  const close = el('button', 'btn', 'Close'); close.type = 'button'; close.onclick = () => popup.close();
  function showLines(first, second) {
    choices.replaceChildren();
    [[first, '0743162843'], [second, '']].forEach(([number, fallback]) => {
      const display = number || fallback, normalized = phone254(display);
      if (!normalized) return;
      const link = el('a', '', 'Chat on ' + display); link.href = whatsapp(normalized); link.target = '_blank'; link.rel = 'noopener noreferrer'; link.onclick = () => popup.close(); choices.append(link);
    });
  }
  showLines('', '');
  popup.append(title, choices, close); document.body.append(chat, popup);
  chat.onclick = () => popup.showModal();
  popup.addEventListener('click', event => { if (event.target === popup) popup.close(); });
  client().then(async sb => {
    const { data, error } = await sb.from('about_content').select('phone,phone2').eq('id', 1).maybeSingle();
    if (!error) showLines(data?.phone || '', data?.phone2 || '');
  }).catch(() => {});
}
export async function renderDeskStatus() {
  const container = officerContainer('Desk Status'); if (!container) return;
  const form = el('div', 'dh-form'); const buttons = el('div', 'dh-status-buttons'); const waiting = select(waits);
  const save = el('button', 'btn primary', 'Save desk status'); save.type = 'button';
  const result = el('p', 'dh-feedback', 'Loading desk status…'); result.setAttribute('role', 'status');
  let selected = '', sb;
  const choices = statuses.map(status => { const button = el('button', 'btn', status); button.type = 'button'; button.onclick = () => choose(status); buttons.append(button); return button; });
  function choose(status) { selected = status; choices.forEach((button, index) => { button.classList.toggle('dh-selected', statuses[index] === status); button.setAttribute('aria-pressed', String(statuses[index] === status)); }); }
  save.disabled = true; form.append(buttons, field('Waiting time', waiting), save, result); container.replaceChildren(form);
  try { const loaded = await loadDesk(); sb = loaded.sb; choose(statuses.includes(loaded.data.status) ? loaded.data.status : 'Closed'); waiting.value = waits.includes(loaded.data.waiting_time) ? loaded.data.waiting_time : waits[0]; save.disabled = false; feedback(result, ''); }
  catch (error) { feedback(result, error.message, true); }
  save.onclick = async () => {
    if (!sb || !selected) return; save.disabled = true; feedback(result, 'Saving…');
    try { const { error } = await sb.from('desk_status').update({ status: selected, waiting_time: waiting.value }).eq('id', 1); if (error) throw error; feedback(result, 'Desk status saved.'); }
    catch (error) { feedback(result, error.message || 'Could not save desk status.', true); }
    finally { save.disabled = false; }
  };
}
export async function renderHelpRequests() {
  const container = officerContainer('Help Requests'); if (!container) return;
  const result = el('p', 'dh-feedback', 'Loading requests…'); result.setAttribute('role', 'status'); const list = el('div', 'dh-request-list');
  container.replaceChildren(result, list);
  try {
    const sb = await client(); const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.from('help_requests').select(columns).order('created_at', { ascending: false }).range(offset, offset + 999);
      if (error) throw error; rows.push(...(data || [])); if ((data || []).length < 1000) break;
    }
    if (!current('Help Requests')) return;
    feedback(result, rows.length ? '' : 'No help requests yet.'); updateBadge();
    rows.forEach(row => {
      const card = el('article', 'dh-request-card'); card.append(el('h3', '', row.full_name || 'Help request'));
      const tel = el('a', '', row.phone || 'No phone'); if (row.phone) tel.href = 'tel:' + row.phone;
      const links = el('div', 'dh-contact-links'); links.append(tel); const number = phone254(row.phone);
      if (number) { const chat = el('a', '', 'WhatsApp'); chat.href = whatsapp(number); chat.target = '_blank'; chat.rel = 'noopener noreferrer'; links.append(chat); }
      card.append(links, el('p', '', row.service || ''), el('p', '', row.message || ''));
      const date = new Date(row.created_at); if (Number.isFinite(date.getTime())) card.append(el('small', '', date.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })));
      const status = select(requestStatuses); status.value = row.status; const note = el('p', 'dh-feedback'); note.setAttribute('role', 'status');
      status.onchange = async () => {
        const previous = row.status; status.disabled = true; feedback(note, 'Saving…');
        try {
          let query = sb.from('help_requests').update({ status: status.value }).eq('created_at', row.created_at).eq('full_name', row.full_name).eq('phone', row.phone).eq('service', row.service);
          const { error } = await query; if (error) throw error; row.status = status.value; feedback(note, 'Saved.'); updateBadge();
        } catch (error) { status.value = previous; feedback(note, error.message || 'Could not update status.', true); }
        finally { status.disabled = false; }
      };
      card.append(field('Status', status), note); list.append(card);
    });
  } catch (error) { feedback(result, error.message || 'Requests could not be loaded.', true); }
}
mountPublic();
const layout = $('appLayout');
if (layout) { new MutationObserver(() => { if (!layout.hidden) updateBadge(); }).observe(layout, { attributes: true, attributeFilter: ['hidden'] }); if (!layout.hidden) updateBadge(); }
setInterval(() => { if (!$('appLayout')?.hidden) updateBadge(); }, 30000);
