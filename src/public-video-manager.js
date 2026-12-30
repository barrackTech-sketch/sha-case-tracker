const bucket = 'public-videos';
const formats = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const maxSize = 200 * 1024 * 1024;
const columns = 'id,title,caption,video_url,storage_path,created_at';
let loggedProject = false;

function projectHost(sb) {
  try { return new URL(sb.supabaseUrl).host; }
  catch { return 'invalid Supabase URL'; }
}

export async function getVideoClient() {
  // The existing app module initializes window.sb during page startup.
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The video service is unavailable. Please reload the page.');
  if (!loggedProject) {
    console.info('[Public Videos] Supabase project host:', projectHost(window.sb), '| bucket:', bucket);
    loggedProject = true;
  }
  return window.sb;
}

export async function listPublicVideos({ includeOptionalFields = false } = {}) {
  const sb = await getVideoClient();
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.from('public_videos').select(includeOptionalFields ? '*' : columns).order('created_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 1000) return rows;
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

async function uploadFile(sb, path, file, mime, progress) {
  const { data, error } = await sb.auth.getSession();
  if (error || !data.session?.access_token) throw Error('Sign in again before uploading a video.');
  const url = sb.supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/');
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('POST', url, true);
    xhr.setRequestHeader('apikey', sb.supabaseKey);
    xhr.setRequestHeader('Authorization', 'Bearer ' + data.session.access_token);
    xhr.setRequestHeader('Content-Type', mime); xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = event => { if (event.lengthComputable) progress(Math.min(99, Math.round(event.loaded / event.total * 100))); };
    xhr.onerror = () => reject(Error('Upload network error. Project: ' + projectHost(sb) + ', bucket: ' + bucket + '. Check your connection and try again.'));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { progress(100); resolve(); return; }
      let message = xhr.responseText || xhr.statusText || 'Video upload failed.';
      try { const body = JSON.parse(xhr.responseText); message = body.message || body.error || message; } catch {}
      if (typeof message !== 'string') message = JSON.stringify(message);
      reject(Error('Upload failed (HTTP ' + xhr.status + '): ' + message.slice(0, 500) + ' [project: ' + projectHost(sb) + ', bucket: ' + bucket + ']'));
    };
    xhr.send(file);
  });
}

async function officerUser(sb) {
  const { data, error } = await sb.auth.getUser();
  if (error || !data?.user) throw Error('Sign in to manage public videos.');
  const role = data.user.app_metadata?.role || data.user.user_metadata?.role;
  if (role && !['officer', 'admin'].includes(role)) throw Error('Only officers can manage public videos.');
  return data.user;
}

export function mountPublicVideoManager(onChange) {
  const nav = document.querySelectorAll('#sidebar .nav')[1];
  if (!nav) return;
  const entry = element('button', '', 'Upload Public Video'); entry.type = 'button';
  const icon = element('span', 'ico', '▶'); entry.prepend(icon); nav.append(entry);
  entry.onclick = async () => {
    entry.disabled = true;
    try {
      const sb = await getVideoClient(); const user = await officerUser(sb);
      openManager(sb, user, onChange);
    } catch (error) { window.alert(error.message || 'Public video manager could not be opened.'); }
    finally { entry.disabled = false; }
  };
}

function openManager(sb, user, onChange) {
  document.querySelector('.public-video-manager')?.remove();
  const dialog = element('dialog', 'public-video-manager');
  const header = element('header', 'pvm-header'); header.append(element('h2', '', 'Upload Public Video'));
  const close = element('button', 'pvm-secondary', 'Close'); close.type = 'button'; close.onclick = () => dialog.close(); header.append(close);
  const intro = element('p', 'pvm-intro', 'Upload an awareness video for the public Videos feed. Case evidence is kept separate.');
  const form = element('form', 'pvm-form');
  function field(labelText, input) { const label = element('label', 'pvm-field'); label.append(element('span', '', labelText), input); return label; }
  const title = element('input'); title.required = true; title.maxLength = 180; title.placeholder = 'Video title';
  const caption = element('textarea'); caption.required = true; caption.maxLength = 2000; caption.placeholder = 'Write a short caption';
  const file = element('input'); file.type = 'file'; file.required = true; file.accept = 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm';
  const progress = element('div', 'pvm-progress'); progress.hidden = true;
  const bar = element('progress'); bar.max = 100; bar.value = 0; const progressLabel = element('span', '', 'Uploading 0%'); progress.append(bar, progressLabel);
  const submit = element('button', 'pvm-primary', 'Upload video'); submit.type = 'submit';
  const message = element('p', 'pvm-message'); message.setAttribute('role', 'status');
  form.append(field('Title', title), field('Caption', caption), field('Video file', file), element('small', '', 'MP4, MOV or WebM. Maximum 200 MB.'), progress, submit, message);
  const heading = element('h3', '', 'Your public videos'); const list = element('div', 'pvm-list');
  dialog.append(header, intro, form, heading, list); document.body.append(dialog);
  let busy = false;
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  function status(text, failed = false) { message.textContent = text; message.classList.toggle('pvm-error', failed); }
  function setBusy(value) { busy = value; close.disabled = value; submit.disabled = value; }
  async function refreshList() {
    list.replaceChildren(element('p', '', 'Loading videos…'));
    try {
      const rows = (await listPublicVideos()).filter(row => row.storage_path?.startsWith(user.id + '/'));
      list.replaceChildren();
      if (!rows.length) list.append(element('p', '', 'You have not uploaded any public videos yet.'));
      for (const row of rows) {
        const item = element('div', 'pvm-list-item'); const name = element('span', '', row.title);
        const remove = element('button', 'pvm-secondary', 'Delete'); remove.type = 'button';
        remove.onclick = async () => {
          if (busy || !window.confirm('Delete this public video?')) return;
          setBusy(true); remove.disabled = true; status('Deleting video…');
          try {
            const { data, error } = await sb.from('public_videos').delete().eq('id', row.id).eq('storage_path', row.storage_path).select('id').maybeSingle();
            if (error || !data) throw error || Error('Video could not be deleted.');
            const cleanup = await sb.storage.from(bucket).remove([row.storage_path]);
            status(cleanup.error ? 'Video removed from the feed, but file cleanup failed: ' + cleanup.error.message : 'Video deleted.', Boolean(cleanup.error));
            onChange?.(); await refreshList();
          } catch (error) { status(error.message || 'Delete failed.', true); remove.disabled = false; }
          finally { setBusy(false); }
        };
        item.append(name, remove); list.append(item);
      }
    } catch (error) { list.replaceChildren(element('p', 'pvm-error', error.message || 'Could not load videos.')); }
  }
  form.onsubmit = async event => {
    event.preventDefault(); if (busy) return;
    const selected = file.files?.[0], ext = selected?.name.split('.').pop().toLowerCase();
    if (!title.value.trim() || !caption.value.trim() || !selected) return status('Enter a title, caption and video file.', true);
    if (!formats[ext]) return status('Choose an MP4, MOV or WebM video.', true);
    if (selected.size > maxSize) return status('Video exceeds the 200 MB limit.', true);
    setBusy(true); progress.hidden = false; bar.value = 0; status('Uploading video…');
    let path, uploaded = false, inserted = false;
    try {
      const current = await officerUser(sb);
      if (current.id !== user.id) throw Error('Your session changed. Reopen the video manager.');
      path = current.id + '/' + crypto.randomUUID() + '.' + ext;
      await uploadFile(sb, path, selected, formats[ext], percent => { bar.value = percent; progressLabel.textContent = 'Uploading ' + percent + '%'; });
      uploaded = true;
      const { data: publicFile } = sb.storage.from(bucket).getPublicUrl(path);
      if (!publicFile?.publicUrl) throw Error('Could not generate a public video URL.');
      const { error } = await sb.from('public_videos').insert({ title: title.value.trim(), caption: caption.value.trim(), video_url: publicFile.publicUrl, storage_path: path });
      if (error) throw error;
      inserted = true; form.reset(); status('Public video uploaded.'); onChange?.(); await refreshList();
    } catch (error) {
      if (uploaded && !inserted) {
        const cleanup = await sb.storage.from(bucket).remove([path]);
        if (cleanup.error) { status((error.message || 'Save failed.') + ' Uploaded file cleanup failed: ' + cleanup.error.message, true); return; }
      }
      status(error.message || 'Video could not be uploaded.', true);
    } finally { setBusy(false); progress.hidden = true; }
  };
  dialog.showModal(); refreshList();
}
