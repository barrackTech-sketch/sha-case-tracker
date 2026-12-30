import './success-stories.css';

const $ = id => document.getElementById(id);
const el = (tag, cls = '', text = '') => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
const bucket = 'officer-avatars';
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The service is unavailable. Please reload.');
  return window.sb;
}
async function rows() {
  const sb = await client(); const result = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.from('testimonials').select('*').order('created_at', { ascending: false }).range(offset, offset + 999);
    if (error) throw error; result.push(...(data || [])); if ((data || []).length < 1000) return result;
  }
}
function storyCard(row) {
  const card = el('article', 'story-card');
  if (row.photo_url) {
    const image = el('img', 'story-photo'); image.src = row.photo_url; image.alt = ''; image.loading = 'lazy';
    image.onerror = () => image.replaceWith(initials(row.citizen_name)); card.append(image);
  } else card.append(initials(row.citizen_name));
  const content = el('div', 'story-content'); content.append(el('h3', '', row.citizen_name || ''), el('span', 'story-service', row.service || ''), el('p', '', row.story || ''));
  const stars = el('span', 'story-stars', '★★★★★'); stars.setAttribute('aria-label', '5 stars'); content.append(stars); card.append(content); return card;
}
function initials(name) { return el('span', 'story-initials', String(name || 'A').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()); }
async function mountPublic() {
  const about = $('publicAbout'); if (!about || $('publicStories')) return;
  const section = el('section', 'public-stories'); section.id = 'publicStories';
  const heading = el('h2', '', 'Success Stories'); const list = el('div', 'story-list'); section.append(heading, list); about.after(section);
  list.append(el('p', 'story-empty', 'Loading stories…'));
  try { const data = await rows(); list.replaceChildren(...(data.length ? data.map(storyCard) : [el('p', 'story-empty', 'No success stories at this time.')])); }
  catch { list.replaceChildren(el('p', 'story-empty', 'Success stories are temporarily unavailable.')); }
}
function current() { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === 'Success Stories'; }
function field(label, input) { const node = el('label', 'story-field'); node.append(el('span', '', label), input); return node; }
export async function renderStoriesEditor() {
  if (!current()) return;
  $('otherTitle').textContent = 'Success Stories'; $('otherText').hidden = true;
  const container = $('otherStats'), form = el('form', 'story-form');
  const name = el('input'); name.required = true; name.maxLength = 150;
  const service = el('input'); service.required = true; service.maxLength = 150;
  const story = el('textarea'); story.required = true; story.rows = 5; story.maxLength = 5000;
  const photo = el('input'); photo.type = 'file'; photo.accept = 'image/jpeg,image/png,image/webp';
  const save = el('button', 'btn primary', 'Add story'); save.type = 'submit';
  const feedback = el('p', 'story-feedback'); feedback.setAttribute('role', 'status');
  const list = el('div', 'story-editor-list');
  form.append(field('Citizen name', name), field('Service', service), field('Story', story), field('Photo (optional)', photo), save, feedback);
  container.replaceChildren(form, el('h3', '', 'Existing stories'), list);
  function inform(message, error = false) { feedback.textContent = message; feedback.classList.toggle('story-error', error); }
  async function refresh() {
    const data = await rows(); if (!current()) return;
    list.replaceChildren(); if (!data.length) list.append(el('p', '', 'No success stories yet.'));
    data.forEach(row => {
      const card = storyCard(row); const del = el('button', 'btn story-delete', 'Delete'); del.type = 'button';
      del.onclick = async () => {
        if (!confirm('Delete this success story?')) return; del.disabled = true;
        try {
          const sb = await client(); let query = sb.from('testimonials').delete();
          query = row.id != null ? query.eq('id', row.id) : query.eq('created_at', row.created_at).eq('citizen_name', row.citizen_name).eq('service', row.service);
          const { error } = await query; if (error) throw error; inform('Story deleted.'); await refresh();
        } catch (error) { inform(error.message || 'Could not delete story.', true); del.disabled = false; }
      };
      card.append(del); list.append(card);
    });
  }
  form.onsubmit = async event => {
    event.preventDefault(); if (!name.value.trim() || !service.value.trim() || !story.value.trim()) return inform('Complete all required fields.', true);
    const file = photo.files?.[0]; if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) return inform('Choose a JPG, PNG or WebP photo under 10 MB.', true);
    save.disabled = true; inform('Saving…'); let uploaded;
    try {
      const sb = await client(); let photoUrl = null;
      if (file) {
        const { data, error } = await sb.auth.getUser(); if (error || !data?.user) throw Error('Sign in again to upload a photo.');
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        const path = data.user.id + '/testimonials/' + crypto.randomUUID() + '.' + ext;
        const { error: uploadError } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type });
        if (uploadError) throw uploadError; uploaded = path;
        photoUrl = sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      }
      const { error } = await sb.from('testimonials').insert({ citizen_name: name.value.trim(), service: service.value.trim(), story: story.value.trim(), photo_url: photoUrl });
      if (error) throw error; uploaded = null; form.reset(); inform('Story saved.'); await refresh();
    } catch (error) {
      if (uploaded) { const sb = await client(); await sb.storage.from(bucket).remove([uploaded]); }
      inform(error.message || 'Could not save story.', true);
    } finally { save.disabled = false; }
  };
  try { await refresh(); } catch (error) { inform(error.message || 'Could not load stories.', true); }
}
mountPublic();

