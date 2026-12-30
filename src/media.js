import './media.css';
import { Room, RoomEvent, Track } from 'livekit-client';

const sb = window.sb;
const BUCKET = 'officer-media';
const MAX_FILE = 200 * 1024 * 1024;
const $ = id => document.getElementById(id);
function setHidden(id, hidden) { const node = $(id); if (node) node.hidden = hidden; }
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const state = { user: null, room: null, hostSession: null, feedTimer: null, posts: [], comments: [], fileUrls: [] };
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };

async function currentOfficer() {
  const { data, error } = await sb.auth.getUser();
  if (error || !data?.user) throw Error('Your officer session has expired. Sign in again.');
  const role = data.user.app_metadata?.role;
  if (role && !['officer', 'admin'].includes(role)) throw Error('This Media section is available to SHA officers only.');
  state.user = data.user;
  return data.user;
}
function nameOf(user = state.user) { return user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'SHA Officer'; }
function dateOf(value) { const date = new Date(value); return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : ''; }
function errorText(message = '') { const node = $('mediaError'); if (node) { node.textContent = message; node.hidden = !message; } }
function successText(message = '') { const node = $('mediaSuccess'); if (node) { node.textContent = message; node.hidden = !message; } }
function setBusy(button, busy, label) { if (!button) return; if (busy) { button.dataset.prior = button.textContent; button.disabled = true; if (label) button.textContent = label; } else { button.disabled = false; button.textContent = button.dataset.prior || button.textContent; delete button.dataset.prior; } }

function mediaPageMarkup() {
  return '<div class="media-page"><p class="media-intro">Share officer updates, images, videos, and live briefings with the authenticated SHA team.</p><div id="mediaError" class="media-error" role="alert" hidden></div><div id="mediaSuccess" class="media-success" role="status" hidden></div><div class="media-grid"><section class="media-card"><h3>Go Live</h3><p class="media-intro">Start a live video session. Other logged-in officers can join to watch and comment.</p><div class="media-live-tools"><label class="media-field">Live title<input id="mediaLiveTitle" maxlength="180" placeholder="Briefing title" required></label><button class="btn primary" id="mediaStartLive" type="button">Go Live</button></div><div id="mediaLiveStatus" class="media-live-status" hidden><span class="media-live-dot"></span><b>LIVE</b><span id="mediaLiveLabel"></span><button class="btn" id="mediaEndLive" type="button">End Live</button></div><div id="mediaHostStage" class="media-live-stage" hidden></div></section><section class="media-card"><h3>Create a post</h3><form id="mediaUploadForm" class="media-form"><label class="media-field">Caption<textarea id="mediaCaption" maxlength="5000" placeholder="Write an update for other officers"></textarea></label><div class="media-file-picker"><label class="media-field media-file-label" for="mediaImages">Images (optional)</label><input id="mediaImages" class="media-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif" multiple aria-describedby="mediaImageHelp mediaImageSelection"><small id="mediaImageHelp">Select one or more images from your camera or gallery. 200 MB max each.</small><div id="mediaImageSelection" class="media-selected-files" aria-live="polite">No images selected</div><div id="mediaImagePreviews" class="media-preview-grid"></div></div><div class="media-file-picker"><label class="media-field media-file-label" for="mediaVideo">Video (optional)</label><input id="mediaVideo" class="media-file-input" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" aria-describedby="mediaVideoHelp mediaVideoSelection"><small id="mediaVideoHelp">One MP4, MOV, or WebM video; maximum 200 MB.</small><div id="mediaVideoSelection" class="media-selected-files" aria-live="polite">No video selected</div><div id="mediaVideoPreview" class="media-video-preview"></div></div><label class="media-field">Link to case (optional)<input id="mediaCaseCode" list="mediaCaseOptions" placeholder="SHA-2026-ABC123"><datalist id="mediaCaseOptions"></datalist></label><div id="mediaUploadProgress" class="media-upload-progress" hidden><progress max="100" value="0"></progress><span>Uploading 0%</span></div><button class="btn primary" id="mediaUploadButton" type="submit">Post</button></form></section></div><section id="mediaWatchPanel" class="media-card" hidden><div class="media-post-meta"><h3 id="mediaWatchTitle">Live session</h3><button class="btn" id="mediaStopWatching" type="button">Stop watching</button></div><div id="mediaWatchStage" class="media-watch-stage"></div></section><div class="media-post-meta"><h3>Media feed</h3><button class="btn" id="mediaRefresh" type="button">Refresh</button></div><div id="mediaFeed" class="media-feed"><div class="media-empty">Loading media…</div></div></div>';
}

export async function openMediaPage(isCurrent = () => true) {
  if (state.feedTimer) clearInterval(state.feedTimer);
  await currentOfficer();
  if (!isCurrent()) return;
  document.querySelectorAll('[data-page="media"]').forEach(button => button.classList.add('active'));
  document.querySelectorAll('.nav button[data-page]:not([data-page="media"])').forEach(button => button.classList.remove('active'));
  setHidden('dashboardView', true); setHidden('caseView', true); setHidden('otherView', false); setHidden('metrics', true);
  const pageTitle = $('pagetitle'); if (pageTitle) pageTitle.textContent = 'Media';
  const pageIntro = $('pageintro'); if (pageIntro) pageIntro.textContent = 'Officer media and live sessions.';
  const otherTitle = $('otherTitle'); if (otherTitle) otherTitle.textContent = 'Media';
  setHidden('otherText', true);
  $('sidebar').classList.remove('open'); $('otherStats').innerHTML = mediaPageMarkup();
  $('mediaStartLive').onclick = startLive; $('mediaEndLive').onclick = endLive;
  $('mediaUploadForm').onsubmit = createPost; $('mediaRefresh').onclick = loadFeed; $('mediaStopWatching').onclick = stopWatching;
  $('mediaImages').onchange = () => { updateFileSelection('mediaImages', 'mediaImageSelection', 'image'); previewImages(); }; $('mediaVideo').onchange = () => { updateFileSelection('mediaVideo', 'mediaVideoSelection', 'video'); previewVideo(); };
  $('mediaCaseCode').setAttribute('list', 'mediaCaseOptions');
  await loadCaseOptions(); await loadFeed();
  if (state.room && state.hostSession) restoreHostControls();
  state.feedTimer = setInterval(() => { if ($('otherView') && !$('otherView').hidden && $('pagetitle')?.textContent === 'Media') loadFeed(); }, 12000);
}

async function loadCaseOptions() {
  const { data, error } = await sb.from('cases').select('tracking_code,full_name').order('created_at', { ascending: false }).limit(200);
  if (!error && $('mediaCaseOptions')) $('mediaCaseOptions').innerHTML = (data || []).map(item => '<option value="' + esc(item.tracking_code) + '">' + esc(item.full_name) + '</option>').join('');
}
function clearPreviews() { state.fileUrls.forEach(url => URL.revokeObjectURL(url)); state.fileUrls = []; }
function updateFileSelection(inputId, outputId, kind) { const input = $(inputId); const output = $(outputId); if (!input || !output) return; const files = [...(input.files || [])]; if (!files.length) { output.textContent = kind === 'image' ? 'No images selected' : 'No video selected'; return; } const label = kind === 'image' ? (files.length === 1 ? '1 image selected' : files.length + ' images selected') : '1 video selected'; output.textContent = label + ': ' + files.map(file => file.name).join(', '); }
function previewImages() {
  const container = $('mediaImagePreviews'); container.replaceChildren(); clearPreviews();
  [...$('mediaImages').files].forEach(file => { const url = URL.createObjectURL(file); state.fileUrls.push(url); const image = document.createElement('img'); image.src = url; image.alt = file.name; image.title = file.name; container.append(image); });
  previewVideo();
}
function previewVideo() {
  const container = $('mediaVideoPreview'); container.replaceChildren();
  const file = $('mediaVideo').files?.[0];
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['mp4', 'mov', 'webm'].includes(ext)) { errorText('Unsupported video. Choose MP4, MOV, or WebM.'); $('mediaVideo').value = ''; updateFileSelection('mediaVideo', 'mediaVideoSelection', 'video'); return; }
  if (file.size > MAX_FILE) { errorText('Video is too large. Maximum size is 200 MB.'); $('mediaVideo').value = ''; updateFileSelection('mediaVideo', 'mediaVideoSelection', 'video'); return; }
  const video = document.createElement('video'); video.src = URL.createObjectURL(file); state.fileUrls.push(video.src); video.controls = true; video.playsInline = true; video.preload = 'metadata'; container.replaceChildren(video);
}
function setProgress(percent, label) {
  const wrap = $('mediaUploadProgress'); if (!wrap) return; wrap.hidden = false;
  wrap.querySelector('progress').value = percent; wrap.querySelector('span').textContent = label || 'Uploading ' + percent + '%';
}
async function uploadFile(path, file, progressOffset, progressSpan) {
  const ext = file.name.split('.').pop().toLowerCase(); const mime = MIME[ext];
  if (!mime) throw Error('Unsupported file format: ' + file.name);
  if (file.size > MAX_FILE) throw Error('File is too large: ' + file.name + '. Maximum size is 200 MB.');
  const { data, error } = await sb.auth.getSession();
  if (error || !data.session?.access_token) throw Error('Sign in again before uploading media.');
  const url = sb.supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/' + BUCKET + '/' + path.split('/').map(encodeURIComponent).join('/');
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('POST', url, true);
    xhr.setRequestHeader('apikey', sb.supabaseKey); xhr.setRequestHeader('Authorization', 'Bearer ' + data.session.access_token);
    xhr.setRequestHeader('Content-Type', mime); xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = event => { if (event.lengthComputable) { const filePct = event.loaded / event.total; const percent = Math.min(99, Math.round((progressOffset + filePct) * progressSpan)); setProgress(percent, 'Uploading ' + percent + '%'); } };
    xhr.onerror = () => reject(Error('Upload failed. Check your connection and try again.'));
    xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) resolve(); else { let message = 'Upload failed.'; try { const body = JSON.parse(xhr.responseText); message = body.message || body.error || message; } catch {} reject(Error(message)); } };
    xhr.send(file);
  });
}

async function createPost(event) {
  event.preventDefault(); errorText(''); successText('');
  const button = $('mediaUploadButton'); const images = [...$('mediaImages').files]; const video = $('mediaVideo').files?.[0] || null;
  const caption = $('mediaCaption').value.trim(); const caseCode = $('mediaCaseCode').value.trim();
  if (!caption && !images.length && !video) return errorText('Write a caption or choose at least one image or video.');
  for (const file of [...images, ...(video ? [video] : [])]) { if (!MIME[file.name.split('.').pop().toLowerCase()]) return errorText('Unsupported file: ' + file.name); if (file.size > MAX_FILE) return errorText(file.name + ' is larger than the 200 MB limit.'); }
  setBusy(button, true, 'Uploading…'); const uploaded = [];
  try {
    const officer = await currentOfficer();
    if (caseCode) { const { data, error } = await sb.from('cases').select('tracking_code').eq('tracking_code', caseCode).maybeSingle(); if (error) throw error; if (!data) throw Error('No case was found with that tracking number.'); }
    const files = [...images, ...(video ? [video] : [])];
    const imagePaths = []; let videoPath = null;
    for (let index = 0; index < files.length; index++) {
      const file = files[index]; const ext = file.name.split('.').pop().toLowerCase(); const path = officer.id + '/' + crypto.randomUUID() + '.' + ext;
      await uploadFile(path, file, index, 100 / files.length); uploaded.push(path);
      if (file === video) videoPath = path; else imagePaths.push(path);
      setProgress(Math.round((index + 1) / files.length * 100), 'Uploaded ' + (index + 1) + ' of ' + files.length + ' file(s)');
    }
    const { error } = await sb.from('officer_posts').insert({ officer_id: officer.id, officer_name: nameOf(officer), officer_email: officer.email || '', caption, image_paths: imagePaths, video_path: videoPath, post_type: 'post', case_tracking_code: caseCode || null });
    if (error) throw error;
    $('mediaUploadForm')?.reset(); $('mediaImagePreviews')?.replaceChildren(); $('mediaVideoPreview')?.replaceChildren(); updateFileSelection('mediaImages', 'mediaImageSelection', 'image'); updateFileSelection('mediaVideo', 'mediaVideoSelection', 'video'); clearPreviews(); setHidden('mediaUploadProgress', true);
    successText('Post shared with officers.'); await loadFeed();
  } catch (error) {
    if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded);
    errorText(error.message || 'Post could not be created.');
  } finally { setBusy(button, false); }
}

async function liveToken(sessionId, mode) {
  const { data, error } = await sb.auth.getSession();
  if (error || !data.session?.access_token) throw Error('Sign in again to use live video.');
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '');
  if (!apiBaseUrl) throw Error('Live video service is not configured. Set VITE_API_BASE_URL in the frontend deployment.');
  const endpoint = `${apiBaseUrl}/api/livekit/token`;
  const requestedUrl = endpoint;
  let response;
  try {
    response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ sessionId, mode }) });
  } catch (requestError) {
    throw Error('Token request to ' + requestedUrl + ' failed: ' + (requestError.message || 'network error'));
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Error((result.error || 'Token endpoint returned HTTP ' + response.status + '.') + ' Requested URL: ' + requestedUrl);
  return result;
}
async function startLive() {
  const button = $('mediaStartLive'); const title = $('mediaLiveTitle').value.trim(); errorText(''); successText('');
  if (!title) { errorText('Enter a title before going live.'); $('mediaLiveTitle').focus(); return; }
  setBusy(button, true, 'Starting…'); let room; let postId;
  try {
    const officer = await currentOfficer();
    const { data: post, error: postError } = await sb.from('officer_posts').insert({ officer_id: officer.id, officer_name: nameOf(officer), officer_email: officer.email || '', caption: title, post_type: 'live' }).select('*').single();
    if (postError) throw postError;
    postId = post.id;
    const roomName = 'sha-officer-' + crypto.randomUUID();
    const { data: session, error: sessionError } = await sb.from('officer_live_sessions').insert({ post_id: post.id, room_name: roomName, title, host_id: officer.id, host_name: nameOf(officer), host_email: officer.email || '', status: 'live' }).select('*').single();
    if (sessionError) throw sessionError;
    const credentials = await liveToken(session.id, 'host');
    room = new Room({ adaptiveStream: true, dynacast: true });
    await room.connect(credentials.url, credentials.token);
    await room.localParticipant.setCameraEnabled(true);
    await room.localParticipant.setMicrophoneEnabled(true);
    state.room = room; state.hostSession = session;
    restoreHostControls(); await loadFeed();
  } catch (error) {
    if (room) room.disconnect();
    if (state.hostSession) { await sb.from('officer_live_sessions').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', state.hostSession.id); state.hostSession = null; }
    if (postId && !state.hostSession) await sb.from('officer_posts').delete().eq('id', postId);
    const denied = error.name === 'NotAllowedError' || /permission|denied/i.test(error.message || '');
    errorText(denied ? 'Camera or microphone access was denied. Allow camera and microphone in your browser settings, then try again.' : (error.message || 'Live video could not start.'));
  } finally { setBusy(button, false); }
}
function restoreHostControls() {
  setHidden('mediaLiveStatus', false); const liveLabel = $('mediaLiveLabel'); if (liveLabel) liveLabel.textContent = state.hostSession.title;
  setHidden('mediaStartLive', true); setHidden('mediaHostStage', false); $('mediaHostStage')?.replaceChildren();
  const track = state.room?.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
  if (track) { const video = track.attach(); video.autoplay = true; video.muted = true; video.playsInline = true; $('mediaHostStage').append(video); }
}
async function endLive() {
  if (!state.hostSession || !state.room) return;
  const button = $('mediaEndLive'); setBusy(button, true, 'Ending…');
  try {
    const { error } = await sb.from('officer_live_sessions').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', state.hostSession.id);
    if (error) throw error;
    state.room.disconnect(); state.room = null; state.hostSession = null;
    $('mediaHostStage')?.replaceChildren(); setHidden('mediaHostStage', true); setHidden('mediaLiveStatus', true); setHidden('mediaStartLive', false);
    successText('Live session ended.'); await loadFeed();
  } catch (error) { errorText(error.message || 'The live session could not be marked ended.'); }
  finally { setBusy(button, false); }
}

async function loadFeed() {
  if (!$('mediaFeed')) return;
  try {
    const [{ data: posts, error: postsError }, { data: sessions, error: sessionsError }] = await Promise.all([
      sb.from('officer_posts').select('*').order('created_at', { ascending: false }).limit(100),
      sb.from('officer_live_sessions').select('*').order('started_at', { ascending: false }).limit(100),
    ]);
    if (postsError) throw postsError; if (sessionsError) throw sessionsError;
    const allPosts = posts || []; const liveSessions = sessions || []; const postIds = allPosts.map(post => post.id);
    let comments = [];
    if (postIds.length) { const { data, error } = await sb.from('officer_post_comments').select('*').in('post_id', postIds).order('created_at', { ascending: true }); if (error) throw error; comments = data || []; }
    state.posts = allPosts; state.comments = comments;
    const signed = new Map();
    for (const post of allPosts) {
      for (const path of [...(post.image_paths || []), ...(post.video_path ? [post.video_path] : [])]) {
        const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
        if (!error && data?.signedUrl) signed.set(path, data.signedUrl);
      }
    }
    $('mediaFeed').innerHTML = allPosts.map(post => renderPost(post, liveSessions.find(session => session.post_id === post.id), signed)).join('') || '<div class="media-empty">No media posts or live sessions yet.</div>';
    bindFeed();
  } catch (error) { $('mediaFeed').innerHTML = '<div class="media-empty">Media feed could not load. ' + esc(error.message || '') + '</div>'; }
}
function renderPost(post, session, signed) {
  const isOwn = post.officer_id === state.user?.id; const comments = state.comments.filter(item => item.post_id === post.id);
  const images = (post.image_paths || []).map(path => signed.get(path) ? '<img src="' + esc(signed.get(path)) + '" alt="Media image" loading="lazy">' : '').join('');
  const video = post.video_path && signed.get(post.video_path) ? '<video controls playsinline preload="metadata" src="' + esc(signed.get(post.video_path)) + '"></video>' : '';
  const live = session?.status === 'live';
  const commentRows = comments.map(comment => '<div class="media-comment"><div class="media-comment-main"><div class="media-comment-meta"><b>' + esc(comment.officer_name || comment.officer_email) + '</b><time>' + esc(dateOf(comment.created_at)) + '</time></div><p>' + esc(comment.comment_text) + '</p></div>' + (comment.officer_id === state.user?.id ? '<button class="media-comment-delete" type="button" data-comment-delete="' + esc(comment.id) + '">Delete</button>' : '') + '</div>').join('');
  return '<article class="media-post" data-post="' + esc(post.id) + '"><div class="media-post-assets">' + images + video + '</div><div class="media-post-body"><div class="media-post-meta"><span class="media-post-kind">' + (live ? '<span class="media-live-badge">LIVE</span>' : post.post_type === 'live' ? 'Live session' : 'Officer post') + '</span><time>' + esc(dateOf(post.created_at)) + '</time></div><p class="media-caption">' + esc(post.caption) + '</p><div class="media-post-meta"><span>' + esc(post.officer_name || post.officer_email) + '</span>' + (post.case_tracking_code ? '<span>Case ' + esc(post.case_tracking_code) + '</span>' : '') + '</div>' + (live ? '<div class="media-post-actions"><button class="btn primary" type="button" data-watch="' + esc(session.id) + '">Join live</button></div>' : session?.status === 'ended' ? '<div class="media-ended-label">LIVE ENDED · ' + esc(dateOf(session.ended_at)) + '</div>' : '') + (isOwn ? '<div class="media-post-actions"><button class="btn media-post-delete" type="button" data-post-delete="' + esc(post.id) + '">Delete post</button></div>' : '') + '<section class="media-comments"><h4>Comments (' + comments.length + ')</h4>' + (commentRows || '<p class="media-intro">No comments yet.</p>') + '<form class="media-comment-form" data-comment-form="' + esc(post.id) + '"><input name="comment" maxlength="2000" required placeholder="Add a comment"><button class="btn" type="submit">Comment</button></form></section></div></article>';
}
function bindFeed() {
  document.querySelectorAll('[data-watch]').forEach(button => button.onclick = () => watchLive(button.dataset.watch));
  document.querySelectorAll('[data-post-delete]').forEach(button => button.onclick = () => deletePost(button.dataset.postDelete));
  document.querySelectorAll('[data-comment-delete]').forEach(button => button.onclick = () => deleteComment(button.dataset.commentDelete));
  document.querySelectorAll('[data-comment-form]').forEach(form => form.onsubmit = event => addComment(event, form));
}
async function watchLive(sessionId) {
  try {
    await stopWatching();
    const { data: session, error } = await sb.from('officer_live_sessions').select('*').eq('id', sessionId).eq('status', 'live').maybeSingle();
    if (error) throw error; if (!session) throw Error('This live session has ended. Refresh the Media feed.');
    await stopWatching(); const credentials = await liveToken(session.id, 'viewer');
    const room = new Room({ adaptiveStream: true, dynacast: true });
    setHidden('mediaWatchPanel', false); const watchTitle = $('mediaWatchTitle'); if (watchTitle) watchTitle.textContent = session.title; const watchStage = $('mediaWatchStage'); if (!watchStage) throw Error('The live player is unavailable in this view.'); watchStage.innerHTML = '<span>Connecting…</span>';
    room.on(RoomEvent.TrackSubscribed, track => {
      const element = track.attach(); element.autoplay = true; element.playsInline = true;
      if (track.kind === 'video') { element.controls = true; $('mediaWatchStage').replaceChildren(element); }
      else { element.style.display = 'none'; $('mediaWatchStage').append(element); }
    });
    await room.connect(credentials.url, credentials.token); state.watchRoom = room;
  } catch (error) { errorText(error.name === 'NotAllowedError' ? 'Camera or microphone permission was denied.' : error.message || 'Live video could not be opened.'); }
}
async function stopWatching() { state.watchRoom?.disconnect(); state.watchRoom = null; setHidden('mediaWatchPanel', true); $('mediaWatchStage')?.replaceChildren(); }
export function closeMediaPage() { if (state.feedTimer) clearInterval(state.feedTimer); state.feedTimer = null; stopWatching(); }
async function addComment(event, form) {
  event.preventDefault(); errorText(''); const text = String(new FormData(form).get('comment') || '').trim(); if (!text) return;
  try { const officer = await currentOfficer(); const { error } = await sb.from('officer_post_comments').insert({ post_id: form.dataset.commentForm, officer_id: officer.id, officer_name: nameOf(officer), officer_email: officer.email || '', comment_text: text }); if (error) throw error; await loadFeed(); }
  catch (error) { errorText(error.message || 'Comment could not be added.'); }
}
async function deleteComment(id) { const { error } = await sb.from('officer_post_comments').delete().eq('id', id); if (error) errorText(error.message || 'Comment could not be deleted.'); else await loadFeed(); }
async function deletePost(id) {
  const post = state.posts.find(item => item.id === id); if (!post || post.officer_id !== state.user?.id) return;
  const paths = [...(post.image_paths || []), ...(post.video_path ? [post.video_path] : [])];
  if (paths.length) { const { error } = await sb.storage.from(BUCKET).remove(paths); if (error) return errorText(error.message || 'Media files could not be deleted.'); }
  const { error } = await sb.from('officer_posts').delete().eq('id', id); if (error) errorText(error.message || 'Post could not be deleted.'); else await loadFeed();
}

document.querySelectorAll('[data-page]').forEach(button => { if (button.dataset.page !== 'media') button.addEventListener('click', () => { if (state.feedTimer) { clearInterval(state.feedTimer); state.feedTimer = null; } stopWatching(); }); });
window.addEventListener('beforeunload', event => { if (state.room) { event.preventDefault(); event.returnValue = ''; } });
