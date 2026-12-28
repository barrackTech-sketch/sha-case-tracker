const videoSupabase = window.sb;
const VIDEO_BUCKET = 'case-videos';
const VIDEO_LIMIT = 100 * 1024 * 1024;
const VIDEO_MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const byId = id => document.getElementById(id);
const storageErrorMessage = error => /bucket not found/i.test(error?.message || '')
  ? 'Case video storage is not set up. An administrator must run supabase/migrations/20261228000100_create_case_videos_bucket.sql in the Supabase SQL Editor. No case was submitted.'
  : (error?.message || 'Case video storage is temporarily unavailable.');

function validateVideo(file) {
  if (!file) return 'Choose a video file.';
  const extension = (file.name.split('.').pop() || '').toLowerCase();
  if (!Object.hasOwn(VIDEO_MIME, extension)) return 'Unsupported video format. Choose an MP4, MOV, or WebM file.';
  if (file.size > VIDEO_LIMIT) return 'Video is too large. Maximum size is 100 MB.';
  return '';
}

function showProgress(element, percent) {
  if (!element) return;
  element.hidden = false;
  const bar = element.querySelector('progress');
  const label = element.querySelector('span');
  if (bar) bar.value = percent;
  if (label) label.textContent = 'Uploading video: ' + percent + '%';
}

async function uploadVideo(trackingCode, file, progressElement) {
  const validation = validateVideo(file);
  if (validation) throw Error(validation);
  const extension = file.name.split('.').pop().toLowerCase();
  const path = trackingCode + '/' + crypto.randomUUID() + '.' + extension;
  const { data } = await videoSupabase.auth.getSession();
  const token = data?.session?.access_token || videoSupabase.supabaseKey;
  const url = videoSupabase.supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/' + VIDEO_BUCKET + '/' + path.split('/').map(encodeURIComponent).join('/');
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('apikey', videoSupabase.supabaseKey);
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.setRequestHeader('Content-Type', VIDEO_MIME[extension]);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) showProgress(progressElement, Math.min(99, Math.round(event.loaded / event.total * 100)));
    };
    xhr.onerror = () => reject(Error('Video upload failed. Check your connection and try again.'));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        showProgress(progressElement, 100);
        resolve(path);
      } else {
        let message = 'Video upload failed. Please try again.';
        try { const response = JSON.parse(xhr.responseText); message = response.message || response.error || message; } catch {}
        if (/bucket not found/i.test(message)) message = storageErrorMessage({ message });
        reject(Error(message));
      }
    };
    xhr.send(file);
  });
}

function makeTrackingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return 'SHA-2026-' + [...bytes].map(value => alphabet[value % alphabet.length]).join('');
}

const citizenForm = byId('publicSubmitForm');
if (citizenForm) {
  const defaultSubmit = citizenForm.onsubmit;
  citizenForm.onsubmit = async event => {
    const file = byId('publicCaseVideo')?.files?.[0];
    if (!file) return defaultSubmit?.call(citizenForm, event);
    event.preventDefault();
    const formError = byId('publicSubmitError');
    const categoryError = byId('publicCategoryError');
    const progress = byId('publicVideoProgress');
    const categories = [...byId('publicCategoryOptions').querySelectorAll('input[type=checkbox]:checked')].map(input => input.value);
    formError.textContent = '';
    formError.hidden = true;
    categoryError.textContent = '';
    categoryError.hidden = true;
    const validation = validateVideo(file);
    if (validation) { formError.textContent = validation; formError.hidden = false; return; }
    if (!categories.length) {
      categoryError.textContent = 'Choose at least one case type.';
      categoryError.hidden = false;
      byId('publicCategoryOptions').querySelector('input').focus();
      return;
    }
    const button = citizenForm.querySelector('[type=submit]');
    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'Uploading video…';
    try {
      const trackingCode = makeTrackingCode();
      const storedPath = await uploadVideo(trackingCode, file, progress);
      button.textContent = 'Saving case…';
      const idNumber = byId('publicIdNumber').value.trim();
      const details = byId('publicDescription').value.trim();
      const row = {
        tracking_code: trackingCode,
        full_name: byId('publicName').value.trim(),
        phone: byId('publicPhone').value.trim(),
        county: byId('publicCounty').value.trim(),
        category: categories.join(' | '),
        description: (idNumber ? 'ID number: ' + idNumber + '\n\n' : '') + details,
        status: 'Received'
      };
      const { error } = await videoSupabase.from('cases').insert(row);
      if (error) {
        await videoSupabase.storage.from(VIDEO_BUCKET).remove([storedPath]);
        throw error;
      }
      citizenForm.reset();
      progress.hidden = true;
      const success = byId('publicSubmitSuccess');
      success.innerHTML = '<strong>Case submitted successfully.</strong><br>Your tracking reference is <b>' + trackingCode + '</b>. Save it to check your case status.';
      success.hidden = false;
    } catch (error) {
      formError.textContent = error.message || 'The case could not be submitted.';
      formError.hidden = false;
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  };
}

function posterData() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#e7f5ed"/><circle cx="320" cy="180" r="48" fill="#087b51"/><path d="M306 151v58l50-29z" fill="#fff"/><text x="320" y="265" text-anchor="middle" font-family="Arial" font-size="20" fill="#07583e">Case video</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

async function refreshCaseVideo(trackingCode) {
  const section = byId('caseVideoSection');
  if (!section) return;
  const content = section.querySelector('.case-video-content');
  const errorNode = section.querySelector('.video-error');
  content.innerHTML = '<p class="video-empty">Loading case video…</p>';
  errorNode.textContent = '';
  const { data, error } = await videoSupabase.storage.from(VIDEO_BUCKET).list(trackingCode, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) {
    content.innerHTML = '<p class="video-empty">Video could not be loaded.</p>';
    errorNode.textContent = storageErrorMessage(error);
    return;
  }
  const objects = (data || []).filter(item => /\.(mp4|mov|webm)$/i.test(item.name)).sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  const current = objects[0];
  if (!current) {
    section.dataset.videoPath = '';
    content.innerHTML = '<p class="video-empty">No video uploaded</p>';
    section.querySelector('#removeCaseVideo').hidden = true;
    return;
  }
  const path = trackingCode + '/' + current.name;
  const { data: signed, error: signedError } = await videoSupabase.storage.from(VIDEO_BUCKET).createSignedUrl(path, 3600);
  if (signedError || !signed?.signedUrl) {
    content.innerHTML = '<p class="video-empty">Video could not be played.</p>';
    errorNode.textContent = storageErrorMessage(signedError || new Error('Could not create a secure video link.'));
    return;
  }
  section.dataset.videoPath = path;
  const video = document.createElement('video');
  video.className = 'case-video-player';
  video.controls = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.poster = posterData();
  video.src = signed.signedUrl;
  content.replaceChildren(video);
  section.querySelector('#removeCaseVideo').hidden = false;
}

let mountedVideoCode = '';
function mountVideoPanel() {
  const detail = byId('detailbody');
  const trackingCode = detail?.querySelector('.detailid')?.textContent.trim();
  if (!detail || !trackingCode) return;
  let section = byId('caseVideoSection');
  let created = false;
  if (!section) {
    section = document.createElement('section');
    created = true;
    section.id = 'caseVideoSection';
    section.className = 'case-video-section';
    section.innerHTML = '<div class="sectiontitle">Case video</div><div class="case-video-card"><div class="case-video-content"></div><div class="video-error" role="alert"></div><div class="case-video-controls"><label class="btn" for="caseVideoFile">Add or replace video</label><input id="caseVideoFile" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"><button type="button" id="removeCaseVideo" class="btn" hidden>Remove video</button></div><div class="video-progress-wrap" id="officerVideoProgress" hidden><progress max="100" value="0"></progress><span>Uploading video: 0%</span></div><small class="video-upload-hint">MP4, MOV, or WebM. Maximum size 100 MB.</small></div>';
    const issue = detail.querySelector('.issuebox');
    if (issue) issue.insertAdjacentElement('afterend', section); else detail.append(section);
    section.querySelector('#caseVideoFile').addEventListener('change', async event => {
      const file = event.target.files?.[0];
      const errorNode = section.querySelector('.video-error');
      if (!file) return;
      errorNode.textContent = '';
      const validation = validateVideo(file);
      if (validation) { errorNode.textContent = validation; event.target.value = ''; return; }
      const oldPath = section.dataset.videoPath;
      const code = detail.querySelector('.detailid')?.textContent.trim();
      const removeButton = section.querySelector('#removeCaseVideo');
      removeButton.disabled = true;
      try {
        const newPath = await uploadVideo(code, file, byId('officerVideoProgress'));
        if (oldPath) {
          const { error } = await videoSupabase.storage.from(VIDEO_BUCKET).remove([oldPath]);
          if (error) throw error;
        }
        await refreshCaseVideo(code);
      } catch (error) {
        errorNode.textContent = storageErrorMessage(error);
      } finally {
        removeButton.disabled = false;
        event.target.value = '';
      }
    });
    section.querySelector('#removeCaseVideo').addEventListener('click', async event => {
      const button = event.currentTarget;
      const path = section.dataset.videoPath;
      const errorNode = section.querySelector('.video-error');
      if (!path) return;
      button.disabled = true;
      errorNode.textContent = '';
      try {
        const { error } = await videoSupabase.storage.from(VIDEO_BUCKET).remove([path]);
        if (error) throw error;
        await refreshCaseVideo(detail.querySelector('.detailid').textContent.trim());
      } catch (error) {
        errorNode.textContent = storageErrorMessage(error);
      } finally { button.disabled = false; }
    });
  }
  if (created || mountedVideoCode !== trackingCode) {
    mountedVideoCode = trackingCode;
    refreshCaseVideo(trackingCode);
  }
}

const detailBody = byId('detailbody');
if (detailBody) new MutationObserver(mountVideoPanel).observe(detailBody, { childList: true, subtree: true });
