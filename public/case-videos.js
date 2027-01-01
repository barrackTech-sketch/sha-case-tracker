import { openCaseReels } from './case-reels.js';
import { normalizeKenyanPhone, validKenyanPhone } from '../src/kenyan-phone.js';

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

const publicVideoInput = byId('publicCaseVideo');
if (publicVideoInput) {
  publicVideoInput.multiple = true;
  const label = document.querySelector('label[for="publicCaseVideo"]');
  if (label) label.textContent = 'Videos (optional)';
  const hint = publicVideoInput.nextElementSibling;
  if (hint?.tagName === 'SMALL') hint.textContent = 'Choose multiple MP4, MOV, or WebM files. Maximum 100 MB each.';
}
const citizenForm = byId('publicSubmitForm');
if (citizenForm) {
  const defaultSubmit = citizenForm.onsubmit;
  citizenForm.onsubmit = async event => {
    const files = [...(byId('publicCaseVideo')?.files || [])];
    if (!files.length) return defaultSubmit?.call(citizenForm, event);
    event.preventDefault();
    const formError = byId('publicSubmitError');
    const categoryError = byId('publicCategoryError');
    const progress = byId('publicVideoProgress');
    byId('publicSubmitSuccess').hidden = true;
    const categories = [...byId('publicCategoryOptions').querySelectorAll('input[type=checkbox]:checked')].map(input => input.value);
    const name = byId('publicName').value.trim();
    const phoneInput = byId('publicPhone').value.trim();
    const countyInput = byId('publicCounty').value.trim();
    const description = byId('publicDescription').value.trim();
    const otherIssue = byId('publicOtherIssue')?.value.trim() || '';
    formError.textContent = '';
    formError.hidden = true;
    categoryError.textContent = '';
    categoryError.hidden = true;
    const validation = files.map(validateVideo).find(Boolean);
    if (validation) { formError.textContent = validation; formError.hidden = false; return; }
    if (!categories.length) {
      categoryError.textContent = 'Choose at least one case type.';
      categoryError.hidden = false;
      byId('publicCategoryOptions').querySelector('input').focus();
      return;
    }
    if (!name) { formError.textContent = 'Full name is required.'; formError.hidden = false; byId('publicName').focus(); return; }
    if (!validKenyanPhone(phoneInput)) { formError.textContent = 'Enter a valid Kenyan phone number or leave the field empty.'; formError.hidden = false; byId('publicPhone').focus(); return; }
    if (categories.includes('Other') && !otherIssue) { categoryError.textContent = 'Please describe your issue type.'; categoryError.hidden = false; byId('publicOtherIssue')?.focus(); return; }
    const button = citizenForm.querySelector('[type=submit]');
    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'Uploading video…';
    const storedPaths = [];
    try {
      const { data: trackingCode, error: referenceError } = await videoSupabase.rpc('next_case_reference');
      if (referenceError) throw referenceError;
      if (typeof trackingCode !== 'string' || !trackingCode) throw Error('The case reference could not be generated.');
      for (const [index, file] of files.entries()) {
        await uploadVideo(trackingCode, file, progress).then(path => storedPaths.push(path));
        const label = progress?.querySelector('span');
        if (label) label.textContent = 'Uploaded video ' + (index + 1) + ' of ' + files.length;
      }
      button.textContent = 'Saving case…';
      const idNumber = byId('publicIdNumber').value.trim();
      const row = {
        tracking_code: trackingCode,
        full_name: name,
        phone: phoneInput ? '+' + normalizeKenyanPhone(phoneInput) : null,
        county: countyInput || null,
        category: categories.join(' | '),
        description: ((idNumber ? 'ID number: ' + idNumber + '\n\n' : '') + (categories.includes('Other') ? 'Issue type: ' + otherIssue + '\n\n' : '') + description).trim() || null,
        status: 'Received'
      };
      const { error } = await videoSupabase.from('cases').insert(row);
      if (error) throw error;
      citizenForm.reset();
      progress.hidden = true;
      const success = byId('publicSubmitSuccess');
      success.innerHTML = '<strong>Case submitted successfully.</strong><br>Your reference number is <b>' + trackingCode + '</b>. Save it to check your case status.';
      success.hidden = false;
      Promise.resolve(window.__refreshOfficerCases?.()).catch(() => {});
    } catch (error) {
      console.error('Public case submission or video upload failed:', error);
      if (storedPaths.length) await videoSupabase.storage.from(VIDEO_BUCKET).remove(storedPaths);
      formError.textContent = 'We could not submit your case. Please try again or contact support.';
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
  const data = [];
  let error;
  for (let offset = 0; ; offset += 100) {
    const result = await videoSupabase.storage.from(VIDEO_BUCKET).list(trackingCode, { limit: 100, offset, sortBy: { column: 'created_at', order: 'desc' } });
    if (result.error) { error = result.error; break; }
    data.push(...(result.data || []));
    if ((result.data || []).length < 100) break;
  }
  if (error) {
    content.innerHTML = '<p class="video-empty">Video could not be loaded.</p>';
    errorNode.textContent = storageErrorMessage(error);
    return;
  }
  const objects = (data || []).filter(item => /\.(mp4|mov|webm)$/i.test(item.name)).sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  if (!objects.length) {
    section.dataset.videoPath = '';
    content.innerHTML = '<p class="video-empty">No video uploaded</p>';
    section.querySelector('#removeCaseVideo').hidden = true;
    return;
  }
  section.dataset.videoPath = '';
  section.querySelector('#removeCaseVideo').hidden = true;
  const entries = await Promise.all(objects.map(async object => {
    const path = trackingCode + '/' + object.name;
    const { data: signed, error: signedError } = await videoSupabase.storage.from(VIDEO_BUCKET).createSignedUrl(path, 3600);
    if (signedError || !signed?.signedUrl) return null;
    const entry = document.createElement('div');
    const video = document.createElement('video');
    video.className = 'case-video-player'; video.controls = true; video.playsInline = true;
    video.preload = 'metadata'; video.poster = posterData(); video.src = signed.signedUrl;
    video.addEventListener('play', () => content.querySelectorAll('video').forEach(other => { if (other !== video) other.pause(); }));
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'btn'; remove.textContent = 'Remove video';
    remove.onclick = async () => {
      remove.disabled = true; errorNode.textContent = '';
      const { error } = await videoSupabase.storage.from(VIDEO_BUCKET).remove([path]);
      if (error) { errorNode.textContent = storageErrorMessage(error); remove.disabled = false; }
      else await refreshCaseVideo(trackingCode);
    };
    entry.append(video, remove); return entry;
  }));
  if (section !== byId('caseVideoSection') || mountedVideoCode !== trackingCode) return;
  content.replaceChildren(...entries.filter(Boolean));
  const videos = [...content.querySelectorAll('video')];
  if (videos.length) {
    const watch = document.createElement('button'); watch.type = 'button'; watch.className = 'btn primary'; watch.textContent = 'Watch case videos';
    watch.onclick = () => openCaseReels(videos.map(video => ({ url: video.src, poster: video.poster })));
    content.prepend(watch);
  }
  if (entries.some(entry => !entry)) errorNode.textContent = 'Some videos could not be played.';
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
    section.innerHTML = '<div class="sectiontitle">Case videos</div><div class="case-video-card"><div class="case-video-content"></div><div class="video-error" role="alert"></div><div class="case-video-controls"><label class="btn" for="caseVideoFile">Add videos</label><input id="caseVideoFile" type="file" multiple accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"><button type="button" id="removeCaseVideo" class="btn" hidden>Remove video</button></div><div class="video-progress-wrap" id="officerVideoProgress" hidden><progress max="100" value="0"></progress><span>Uploading video: 0%</span></div><small class="video-upload-hint">MP4, MOV, or WebM. Maximum size 100 MB per video.</small></div>';
    const issue = detail.querySelector('.issuebox');
    if (issue) issue.insertAdjacentElement('afterend', section); else detail.append(section);
    section.querySelector('#caseVideoFile').addEventListener('change', async event => {
      const files = [...(event.target.files || [])];
      const errorNode = section.querySelector('.video-error');
      if (!files.length) return;
      errorNode.textContent = '';
      const validation = files.map(validateVideo).find(Boolean);
      if (validation) { errorNode.textContent = validation; event.target.value = ''; return; }
      const code = detail.querySelector('.detailid')?.textContent.trim();
      event.target.disabled = true;
      try {
        for (const [index, file] of files.entries()) {
          await uploadVideo(code, file, byId('officerVideoProgress'));
          const label = byId('officerVideoProgress')?.querySelector('span');
          if (label) label.textContent = 'Uploaded video ' + (index + 1) + ' of ' + files.length;
        }
        await refreshCaseVideo(code);
      } catch (error) {
        errorNode.textContent = storageErrorMessage(error);
        await refreshCaseVideo(code);
      } finally {
        event.target.disabled = false;
        byId('officerVideoProgress').hidden = true;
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
