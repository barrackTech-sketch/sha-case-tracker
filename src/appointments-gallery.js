import './appointments-gallery.css';

const $ = id => document.getElementById(id);
const el = (tag, cls = '', text = '') => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
const services = ['SHA Registration','SHA Payment','National ID','Birth Certificate','Temporary ID','Baptismal Card','Other'];
const times = ['8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','2:00 PM','3:00 PM','4:00 PM'];
const statuses = ['Pending','Confirmed','Done','Cancelled'];
const bucket = 'officer-avatars';
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The service is unavailable. Please reload.');
  return window.sb;
}
function field(label, input) { const wrap = el('label', 'ag-field'); wrap.append(el('span', '', label), input); return wrap; }
function select(values, placeholder) {
  const input = el('select');
  if (placeholder) { const option = el('option', '', placeholder); option.value = ''; option.disabled = true; input.append(option); }
  values.forEach(value => { const option = el('option', '', value); option.value = value; input.append(option); });
  if (placeholder) input.value = ''; return input;
}
function inform(node, message, error = false) { node.textContent = message; node.classList.toggle('ag-error', error); }
function today() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone:'Africa/Nairobi', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date());
  const value = type => parts.find(part => part.type === type).value;
  return value('year') + '-' + value('month') + '-' + value('day');
}
function phone254(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '254' + digits.slice(1);
  if (/^[17]\d{8}$/.test(digits)) digits = '254' + digits;
  return /^254[17]\d{8}$/.test(digits) ? digits : '';
}
function current(title) { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === title; }
function officerContainer(title) {
  if (!current(title)) return null; $('otherTitle').textContent = title; $('otherText').hidden = true; return $('otherStats');
}
function mountPublic() {
  const request = $('publicHelpRequest'); if (!request) return;
  const actions = el('div', 'ag-public-actions'); const help = el('button', 'btn', 'Request Help'); help.type = 'button';
  const book = el('button', 'btn primary', 'Book an Appointment'); book.type = 'button'; actions.append(help, book); request.before(actions);
  const section = el('section', 'ag-public-book'); section.id = 'appointmentBooking'; section.append(el('h2', '', 'Book an Appointment'));
  const form = el('form', 'ag-form'), name = el('input'), phone = el('input'), service = select(services, 'Select a service');
  name.required = phone.required = service.required = true; name.autocomplete = 'name'; phone.type = 'tel'; phone.autocomplete = 'tel';
  const date = el('input'); date.type = 'date'; date.min = today(); date.required = true;
  const time = select(times, 'Select a time'); time.required = true;
  const submit = el('button', 'btn primary', 'Submit'); submit.type = 'submit'; const result = el('p', 'ag-feedback'); result.setAttribute('role','status');
  form.append(field('Full Name', name), field('Phone Number', phone), field('Service Needed', service), field('Preferred Date', date), field('Preferred Time', time), submit, result);
  section.append(form); request.after(section);
  const scroll = target => { target.scrollIntoView({ behavior:'smooth', block:'start' }); target.querySelector('input')?.focus({ preventScroll:true }); };
  help.onclick = () => scroll(request); book.onclick = () => scroll(section);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!name.value.trim() || !phone254(phone.value) || !services.includes(service.value) || !date.value || date.value < today() || !times.includes(time.value)) {
      inform(result, 'Enter your name, a valid Kenyan phone, service, and a date and time from today onwards.', true); return;
    }
    submit.disabled = true; inform(result, 'Submitting appointment…');
    try {
      const sb = await client(); const { error } = await sb.from('appointments').insert({ citizen_name:name.value.trim(), phone:phone.value.trim(), service:service.value, preferred_date:date.value, preferred_time:time.value, status:'Pending' });
      if (error) throw error; form.reset(); date.min = today(); inform(result, 'Appointment received. We will call you to confirm.');
    } catch (error) { inform(result, error.message || 'Appointment could not be submitted.', true); }
    finally { submit.disabled = false; }
  };
}
async function pendingBadge() {
  const badge = $('appointmentCount'); if (!badge || $('appLayout')?.hidden) return;
  try { const sb = await client(); const { count, error } = await sb.from('appointments').select('status', { count:'exact', head:true }).eq('status','Pending'); if (!error) badge.textContent = String(count || 0); } catch {}
}
async function allRows(table) {
  const sb = await client(), rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.from(table).select('*').order('created_at', { ascending:false }).range(offset, offset + 999);
    if (error) throw error; rows.push(...(data || [])); if ((data || []).length < 1000) return rows;
  }
}
function matchRow(query, row, fields) {
  if (row.id != null) return query.eq('id', row.id);
  for (const key of fields) query = query.eq(key, row[key]);
  return query;
}
export async function renderAppointments() {
  const container = officerContainer('Appointments'); if (!container) return;
  const filter = select(['All', ...statuses]); const list = el('div', 'ag-list'); const result = el('p', 'ag-feedback', 'Loading appointments…'); result.setAttribute('role','status');
  container.replaceChildren(field('Filter by status', filter), result, list);
  let rows = [];
  function draw() {
    const shown = rows.filter(row => filter.value === 'All' || row.status === filter.value); list.replaceChildren();
    inform(result, shown.length ? '' : 'No appointments found.');
    shown.forEach(row => {
      const card = el('article', 'ag-card'); card.append(el('h3', '', row.citizen_name || 'Appointment'), el('p', '', row.service || ''), el('p', '', [row.preferred_date, row.preferred_time].filter(Boolean).join(' · ')), el('p', '', 'Status: ' + (row.status || '')));
      const links = el('div', 'ag-actions'); if (row.phone) { const call = el('a', 'btn', row.phone); call.href = 'tel:' + row.phone; links.append(call); }
      const number = phone254(row.phone); if (number) { const chat = el('a', 'btn', 'WhatsApp'); chat.href = 'https://wa.me/' + number + '?text=' + encodeURIComponent('Hello Afyalink, regarding your appointment'); chat.target = '_blank'; chat.rel = 'noopener noreferrer'; links.append(chat); }
      card.append(links); const controls = el('div', 'ag-actions'), note = el('p', 'ag-feedback'); note.setAttribute('role','status');
      statuses.forEach(status => {
        const button = el('button', 'btn' + (row.status === status ? ' primary' : ''), status); button.type = 'button'; button.disabled = row.status === status;
        button.onclick = async () => {
          controls.querySelectorAll('button').forEach(b => { b.disabled = true; }); inform(note, 'Saving…');
          try {
            const sb = await client(); const query = matchRow(sb.from('appointments').update({ status }), row, ['created_at','citizen_name','phone','service']);
            const { error } = await query; if (error) throw error; row.status = status; pendingBadge(); draw();
          } catch (error) { inform(note, error.message || 'Could not update appointment.', true); controls.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
        }; controls.append(button);
      });
      card.append(controls, note); list.append(card);
    });
  }
  filter.onchange = draw;
  try { rows = await allRows('appointments'); if (current('Appointments')) draw(); pendingBadge(); }
  catch (error) { inform(result, error.message || 'Could not load appointments.', true); }
}
function galleryViewer(url, caption) {
  const dialog = el('dialog', 'ag-viewer'); dialog.setAttribute('aria-label','Gallery photo');
  const close = el('button', 'btn', 'Close'); close.type = 'button'; close.onclick = () => dialog.close();
  const image = el('img'); image.src = url; image.alt = caption || 'Gallery photo'; dialog.append(close, image);
  document.body.append(dialog); dialog.addEventListener('close', () => dialog.remove(), { once:true }); dialog.showModal();
}
function photoCard(row, removable = false) {
  const card = el('figure', 'ag-photo'); const button = el('button', 'ag-photo-open'); button.type = 'button'; button.setAttribute('aria-label', 'Open gallery photo');
  const image = el('img'); image.src = row.photo_url; image.alt = row.caption || 'Gallery photo'; image.loading = 'lazy'; button.append(image); button.onclick = () => galleryViewer(row.photo_url, row.caption);
  card.append(button, el('figcaption', 'gallery-caption', row.caption || '')); return card;
}
async function mountGallery() {
  const stories = $('publicStories'); if (!stories) return;
  let section = $('publicGallery');
  if (!section) { section = el('section', 'ag-gallery'); section.id = 'publicGallery'; section.hidden = true; stories.after(section); }
  section.replaceChildren(); section.hidden = true;
  try {
    const rows = await allRows('gallery_photos'); const photos = rows.filter(row => row.photo_url); if (!photos.length) return;
    const grid = el('div', 'ag-photo-grid'); photos.forEach(row => grid.append(photoCard(row))); section.append(el('h2', '', 'Gallery'), grid); section.hidden = false;
  } catch { /* Keep an unavailable gallery hidden on Home. */ }
}
export async function renderGallery() {
  const container = officerContainer('Gallery'); if (!container) return;
  const form = el('form', 'ag-form'), photo = el('input'), caption = el('input');
  photo.type = 'file'; photo.accept = 'image/jpeg,image/png,image/webp'; photo.required = true; caption.maxLength = 250;
  const submit = el('button', 'btn primary', 'Upload photo'); submit.type = 'submit';
  const result = el('p', 'ag-feedback'); result.setAttribute('role','status'); const grid = el('div', 'ag-photo-grid');
  form.append(field('Photo', photo), field('Caption', caption), submit, result); container.replaceChildren(form, el('h3', '', 'Gallery photos'), grid);
  async function refresh() {
    const rows = await allRows('gallery_photos'); if (!current('Gallery')) return;
    grid.replaceChildren(); if (!rows.length) grid.append(el('p', '', 'No gallery photos yet.'));
    rows.filter(row => row.photo_url).forEach(row => {
      const card = photoCard(row); const del = el('button', 'btn', 'Delete'); del.type = 'button'; card.append(del);
      del.onclick = async () => {
        if (!confirm('Delete this gallery photo?')) return; del.disabled = true;
        try {
          const sb = await client(); const query = matchRow(sb.from('gallery_photos').delete(), row, ['created_at','photo_url']);
          const { error } = await query; if (error) throw error;
          let cleanupError = '';
          try {
            const url = new URL(row.photo_url), base = new URL(sb.supabaseUrl).origin;
            const prefix = '/storage/v1/object/public/' + bucket + '/';
            if (url.origin === base && url.pathname.startsWith(prefix)) {
              const path = decodeURIComponent(url.pathname.slice(prefix.length));
              if (/^[^/]+\/gallery\//.test(path)) {
                const { error: removalError } = await sb.storage.from(bucket).remove([path]);
                if (removalError) cleanupError = removalError.message;
              }
            }
          } catch (error) { cleanupError = error.message; }
          inform(result, cleanupError ? 'Photo removed from gallery; storage cleanup failed: ' + cleanupError : 'Photo deleted.', Boolean(cleanupError));
          await refresh(); mountGallery();
        } catch (error) { inform(result, error.message || 'Could not delete photo.', true); del.disabled = false; }
      }; grid.append(card);
    });
  }
  form.onsubmit = async event => {
    event.preventDefault(); const file = photo.files?.[0];
    if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024) return inform(result, 'Choose a JPG, PNG or WebP under 10 MB.', true);
    submit.disabled = true; inform(result, 'Uploading…'); let uploaded;
    try {
      const sb = await client(); const { data, error } = await sb.auth.getUser(); if (error || !data?.user) throw Error('Sign in again to upload.');
      const ext = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type]; const path = data.user.id + '/gallery/' + crypto.randomUUID() + '.' + ext;
      const { error: uploadError } = await sb.storage.from(bucket).upload(path, file, { contentType:file.type }); if (uploadError) throw uploadError; uploaded = path;
      const photoUrl = sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      const { error: insertError } = await sb.from('gallery_photos').insert({ photo_url:photoUrl, caption:caption.value.trim() || null }); if (insertError) throw insertError;
      uploaded = null; form.reset(); inform(result, 'Photo uploaded.'); await refresh(); mountGallery();
    } catch (error) {
      if (uploaded) { const sb = await client(); await sb.storage.from(bucket).remove([uploaded]); }
      inform(result, error.message || 'Could not upload photo.', true);
    } finally { submit.disabled = false; }
  };
  try { await refresh(); } catch (error) { inform(result, error.message || 'Could not load gallery.', true); }
}
function mountWhenReady() {
  mountPublic(); mountGallery();
}
mountWhenReady();
if (!$('publicHelpRequest') || !$('publicStories')) {
  const observer = new MutationObserver(() => {
    if ($('publicHelpRequest') && $('publicStories')) { observer.disconnect(); if (!$('appointmentBooking')) mountPublic(); if (!$('publicGallery')) mountGallery(); }
  });
  observer.observe(document.body, { childList:true, subtree:true });
}
const layout = $('appLayout');
if (layout) { new MutationObserver(() => { if (!layout.hidden) pendingBadge(); }).observe(layout, { attributes:true, attributeFilter:['hidden'] }); if (!layout.hidden) pendingBadge(); }
setInterval(() => { if (!layout?.hidden) pendingBadge(); }, 30000);

