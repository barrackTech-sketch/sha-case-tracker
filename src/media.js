import './media.css';
import { Room, RoomEvent, Track } from 'livekit-client';

const sb = window.sb;
const MEDIA_BUCKET = 'officer-media';
const MEDIA_LIMIT = 200 * 1024 * 1024;
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const state = { user: null, posts: [], comments: [], room: null, recorder: null, recordingParts: [], hostPost: null, localTracks: [], watching: null, watchingRoom: null, polling: null, pendingRecording: null, loading: false };

async function getOfficer() {
  const { data, error } = await sb.auth.getUser();
  if (error || !data?.user) throw Error('Your officer session has expired. Sign in again.');
  state.user = data.user;
  return data.user;
}
function officerName(user = state.user) {
  return user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'SHA Officer';
}
function isAdmin() {
  return state.user?.app_metadata?.role === 'admin';
}
function showMediaError(message) {
  const node = $('mediaError');
  if (node) { node.textContent = message; node.hidden = !message; }
}
function showMediaSuccess(message) {
  const node = $('mediaSuccess');
  if (node) { node.textContent = message; node.hidden = !message; }
}
function mediaDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : '';
}
function disable(button, on, label) {
  if (!button) return;
  if (on) { button.dataset.oldLabel = button.textContent; button.disabled = true; if (label) button.textContent = label; }
  else { button.disabled = false; if (button.dataset.oldLabel) button.textContent = button.dataset.oldLabel; }
}

function installMediaPage() {
  const root = $('otherStats');
  root.innerHTML = '<div class="media-page"><p class="media-intro">Share officer updates, images, videos, and live briefings with the authenticated SHA team.</p><div id="mediaError" class="media-error" role="alert" hidden></div><div id="mediaSuccess" class="media-success" role="status" hidden></div><div class="media-grid"><section class="media-card"><h3>Start a live briefing</h3><p class="media-intro">Your camera and microphone will be shared with logged-in officers.</p><div class="media-live-tools"><label class="media-field">Live title<input id="mediaLiveTitle" maxlength="180" placeholder="Briefing title" required></label><button class="btn primary" id="mediaStartLive" type="button">Go live</button></div><div id="mediaLiveStatus" class="media-live-status" hidden><span class="media-live-dot"></span><b>LIVE</b><span id="mediaLiveLabel"></span><button class="btn" id="mediaEndLive" type="button">End live</button></div><div id="mediaHostStage" class="media-live-stage" hidden></div></section><section class="media-card"><h3>Post an image or video</h3><form id="mediaUploadForm" class="media-form"><label class="media-field">Title *<input id="mediaTitle" maxlength="180" required placeholder="Give this update a title"></label><label class="media-field">Caption or comment<textarea id="mediaCaption" maxlength="5000" placeholder="Add context for other officers"></textarea></label><label class="media-field">Link to case (optional)<input id="mediaCaseCode" list="mediaCaseOptions" placeholder="SHA-2026-ABC123"><datalist id="mediaCaseOptions"></datalist></label><label class="media-field">Image or video *<input id="mediaFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,.jpg,.jpeg,.png,.webp,.gif,.mp4,.mov,.webm" required><small>Images and MP4, MOV, or WebM videos; maximum 200 MB.</small></label><button class="btn primary" id="mediaUploadButton" type="submit">Post media</button></form></section></div><section id="mediaWatchPanel" class="media-card" hidden><div class="media-post-meta"><h3 id="mediaWatchTitle">Live briefing</h3><button class="btn" id="mediaStopWatching" type="button">Stop watching</button></div><div id="mediaWatchStage" class="media-watch-stage"></div></section><div class="media-post-meta"><h3>Media feed</h3><button class="btn" id="mediaRefresh" type="button">Refresh</button></div><div id="mediaFeed" class="media-feed"><div class="media-empty">Loading media…</div></div></div>';
  $('mediaStartLive').addEventListener('click', startLive);
  $('mediaEndLive').addEventListener('click', endLive);
  $('mediaUploadForm').addEventListener('submit', uploadPost);
  $('mediaRefresh').addEventListener('click', loadFeed);
  $('mediaStopWatching').addEventListener('click', stopWatching);
  if (state.room && state.hostPost) {
    $('mediaLiveStatus').hidden = false;
    $('mediaLiveLabel').textContent = state.hostPost.title;
    $('mediaStartLive').hidden = true;
    $('mediaHostStage').hidden = false;
    const camera = state.room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
    if (camera) { const video = camera.attach(); video.autoplay = true; video.muted = true; video.playsInline = true; $('mediaHostStage').replaceChildren(video); }
  }
  loadCaseOptions();
  loadFeed();
}

export async function openMediaPage() {
  if (state.polling) clearInterval(state.polling);
  document.querySelectorAll('[data-page="media"]').forEach(button => button.classList.add('active'));
  document.querySelectorAll('.nav button[data-page]:not([data-page="media"])').forEach(button => button.classList.remove('active'));
  $('dashboardView').hidden = true;
  $('caseView').hidden = true;
  $('otherView').hidden = false;
  $('metrics').hidden = true;
  $('pagetitle').textContent = 'Media';
  $('pageintro').textContent = 'Officer media and live briefings.';
  $('otherTitle').textContent = 'Media';
  $('otherText').textContent = 'Officer media and live briefings.';
  $('otherText').hidden = false;
  $('sidebar').classList.remove('open');
  await getOfficer();
  installMediaPage();
  state.polling = setInterval(() => { if (!$('otherView').hidden && $('pagetitle').textContent === 'Media') loadFeed(); }, 15000);
}

async function loadCaseOptions() {
  const { data, error } = await sb.from('cases').select('tracking_code,full_name').order('created_at', { ascending: false }).limit(200);
  const list = $('mediaCaseOptions');
  if (!list || error) return;
  list.innerHTML = (data || []).map(row => '<option value="' + escapeHtml(row.tracking_code) + '">' + escapeHtml(row.full_name) + '</option>').join('');
}

async function loadFeed() {
  if (state.loading || !$('mediaFeed')) return;
  state.loading = true;
  const feed = $('mediaFeed');
  feed.innerHTML = '<div class="media-empty">Loading media…</div>';
  try {
    const { data: posts, error } = await sb.from('media_posts').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    state.posts = posts || [];
    if (!state.posts.length) { feed.innerHTML = '<div class="media-empty">No media posts yet.</div>'; return; }
    const ids = state.posts.map(post => post.id);
    const { data: comments, error: commentError } = await sb.from('media_comments').select('*').in('post_id', ids).order('created_at', { ascending: true });
    if (commentError) throw commentError;
    state.comments = comments || [];
    const signed = {};
    for (const post of state.posts) {
      if (post.media_path) {
        const { data, error: signedError } = await sb.storage.from(MEDIA_BUCKET).createSignedUrl(post.media_path, 3600);
        if (!signedError) signed[post.id] = data?.signedUrl || '';
      }
    }
    feed.innerHTML = state.posts.map(post => renderPost(post, signed[post.id] || '')).join('');
    bindPostActions();
  } catch (error) {
    feed.innerHTML = '<div class="media-empty">Media could not be loaded. ' + escapeHtml(error.message || '') + '</div>';
  } finally { state.loading = false; }
}

function renderPost(post, mediaUrl) {
  const own = post.created_by === state.user?.id;
  const canDelete = own || isAdmin();
  const live = post.status === 'live';
  const failed = post.status === 'recording_failed';
  let asset = '';
  if (mediaUrl && post.post_type === 'image') asset = '<img src="' + escapeHtml(mediaUrl) + '" alt="' + escapeHtml(post.title) + '" loading="lazy">';
  else if (mediaUrl && post.post_type === 'video') asset = '<video controls playsinline preload="metadata" poster="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27640%27 height=%27360%27%3E%3Crect width=%27100%25%27 height=%27100%25%27 fill=%27%2310261d%27/%3E%3C/svg%3E" src="' + escapeHtml(mediaUrl) + '"></video>';
  const comments = state.comments.filter(comment => comment.post_id === post.id);
  const commentHtml = comments.length ? comments.map(comment => '<div class="media-comment"><div class="media-comment-main"><div class="media-comment-meta"><b>' + escapeHtml(comment.officer_name || comment.officer_email) + '</b><time>' + escapeHtml(mediaDate(comment.created_at)) + '</time></div><p>' + escapeHtml(comment.comment_text) + '</p></div>' + ((comment.author_id === state.user?.id || isAdmin()) ? '<button class="media-comment-delete" type="button" data-delete-comment="' + escapeHtml(comment.id) + '" aria-label="Delete comment">Delete</button>' : '') + '</div>').join('') : '<p class="media-intro">No comments yet.</p>';
  return '<article class="media-post" data-post="' + escapeHtml(post.id) + '">' + asset + '<div class="media-post-body"><div class="media-post-meta"><span class="media-post-kind">' + escapeHtml(post.post_type === 'live' ? 'Live stream' : post.post_type) + (live ? ' <span class="media-live-badge">LIVE</span>' : '') + '</span><time>' + escapeHtml(mediaDate(post.created_at)) + '</time></div><h3>' + escapeHtml(post.title) + '</h3><p>' + escapeHtml(post.caption || '') + '</p><div class="media-post-meta"><span>' + escapeHtml(post.officer_name || post.officer_email) + '</span>' + (failed ? '<span class="media-error">Recording failed</span>' : '') + '</div>' + (post.case_tracking_code ? '<a class="media-case-link" href="#" data-media-case="' + escapeHtml(post.case_tracking_code) + '">Related case: ' + escapeHtml(post.case_tracking_code) + '</a>' : '') + (live ? '<div class="media-post-actions"><button class="btn primary" type="button" data-watch-live="' + escapeHtml(post.id) + '">Watch live</button></div>' : '') + (failed && state.pendingRecording?.postId === post.id ? '<div class="media-post-actions"><button class="btn" type="button" data-retry-recording="' + escapeHtml(post.id) + '">Retry recording upload</button></div>' : '') + (canDelete ? '<div class="media-post-actions"><button class="btn media-post-delete" type="button" data-delete-post="' + escapeHtml(post.id) + '">Delete post</button></div>' : '') + '<section class="media-comments"><h4>Comments (' + comments.length + ')</h4>' + commentHtml + '<form class="media-comment-form" data-comment-form="' + escapeHtml(post.id) + '"><input name="comment" maxlength="2000" required placeholder="Add a comment"><button class="btn" type="submit">Comment</button></form></section></div></article>';
}

function bindPostActions() {
  document.querySelectorAll('[data-watch-live]').forEach(button => button.onclick = () => watchLive(button.dataset.watchLive));
  document.querySelectorAll('[data-delete-post]').forEach(button => button.onclick = () => deletePost(button.dataset.deletePost));
  document.querySelectorAll('[data-delete-comment]').forEach(button => button.onclick = () => deleteComment(button.dataset.deleteComment));
  document.querySelectorAll('[data-comment-form]').forEach(form => form.onsubmit = event => addComment(event, form));
  document.querySelectorAll('[data-retry-recording]').forEach(button => button.onclick = () => saveRecording(button.dataset.retryRecording, state.pendingRecording?.blob));
  document.querySelectorAll('[data-media-case]').forEach(link => link.onclick = event => { event.preventDefault(); const code = link.dataset.mediaCase; document.querySelector('[data-page="cases"]')?.click(); setTimeout(() => { const search = $('search'); if (search) { search.value = code; search.dispatchEvent(new Event('input', { bubbles: true })); } }, 50); });
}

async function uploadPost(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $('mediaUploadButton');
  const file = $('mediaFile').files?.[0];
  const title = $('mediaTitle').value.trim();
  const caption = $('mediaCaption').value.trim();
  const caseCode = $('mediaCaseCode').value.trim();
  showMediaError(''); showMediaSuccess('');
  if (!file || !title) return showMediaError('Add a title and choose an image or video file.');
  if (file.size > MEDIA_LIMIT) return showMediaError('This file is too large. Maximum size is 200 MB.');
  const extension = file.name.split('.').pop().toLowerCase();
  const mimeMap = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
  if (!mimeMap[extension]) return showMediaError('Choose a JPG, PNG, WebP, GIF, MP4, MOV, or WebM file.');
  disable(button, true, 'Uploading…');
  try {
    const user = await getOfficer();
    if (caseCode) {
      const { data: caseRow, error: caseError } = await sb.from('cases').select('tracking_code').eq('tracking_code', caseCode).maybeSingle();
      if (caseError) throw caseError;
      if (!caseRow) throw Error('No case was found with that tracking number.');
    }
    const path = user.id + '/' + crypto.randomUUID() + '.' + extension;
    const { error: uploadError } = await sb.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: mimeMap[extension], upsert: false });
    if (uploadError) throw uploadError;
    const post = { created_by: user.id, officer_name: officerName(user), officer_email: user.email || '', post_type: mimeMap[extension].startsWith('image/') ? 'image' : 'video', title, caption, case_tracking_code: caseCode || null, media_path: path, status: 'published' };
    const { error: insertError } = await sb.from('media_posts').insert(post);
    if (insertError) { await sb.storage.from(MEDIA_BUCKET).remove([path]); throw insertError; }
    form.reset(); showMediaSuccess('Media posted.'); await loadFeed();
  } catch (error) { showMediaError(error.message || 'The media post could not be saved.'); }
  finally { disable(button, false); }
}

async function tokenForRoom(roomName, mode) {
  const { data, error } = await sb.auth.getSession();
  if (error || !data?.session?.access_token) throw Error('Sign in again to use live streaming.');
  const response = await fetch('/api/livekit/token', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ roomName, mode }) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(payload.error || 'LiveKit could not create a room token.');
  return payload;
}

async function startLive() {
  const button = $('mediaStartLive');
  const title = $('mediaLiveTitle').value.trim();
  showMediaError(''); showMediaSuccess('');
  if (!title) { showMediaError('Enter a title before starting the live stream.'); $('mediaLiveTitle').focus(); return; }
  disable(button, true, 'Connecting…');
  let room;
  try {
    const user = await getOfficer();
    room = new Room({ adaptiveStream: true, dynacast: true });
    const roomName = 'sha-media-' + crypto.randomUUID();
    const credentials = await tokenForRoom(roomName, 'host');
    await room.connect(credentials.url, credentials.token);
    await room.localParticipant.setCameraEnabled(true);
    await room.localParticipant.setMicrophoneEnabled(true);
    const { data: post, error } = await sb.from('media_posts').insert({ created_by: user.id, officer_name: officerName(user), officer_email: user.email || '', post_type: 'live', title, caption: '', case_tracking_code: null, livekit_room_name: roomName, status: 'live' }).select('*').single();
    if (error) throw error;
    state.room = room;
    state.hostPost = post;
    state.localTracks = [room.localParticipant.getTrackPublication(Track.Source.Camera)?.track, room.localParticipant.getTrackPublication(Track.Source.Microphone)?.track].filter(Boolean);
    const hostStage = $('mediaHostStage'); hostStage.hidden = false; hostStage.replaceChildren();
    const camera = room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
    if (camera) { const video = camera.attach(); video.autoplay = true; video.muted = true; video.playsInline = true; hostStage.append(video); }
    $('mediaLiveStatus').hidden = false; $('mediaLiveLabel').textContent = title; $('mediaStartLive').hidden = true;
    beginLocalRecording();
    await loadFeed();
  } catch (error) {
    if (room) room.disconnect();
    showMediaError(error.name === 'NotAllowedError' || /permission|denied/i.test(error.message || '') ? 'Camera or microphone permission was denied. Allow access in your browser settings, then try again.' : (error.message || 'Live streaming could not start.'));
  } finally { disable(button, false); }
}

function beginLocalRecording() {
  state.recordingParts = [];
  state.recorder = null;
  try {
    const tracks = state.localTracks.map(track => track.mediaStreamTrack).filter(track => track?.readyState === 'live');
    if (!tracks.some(track => track.kind === 'video')) throw Error('Camera recording track is unavailable.');
    const stream = new MediaStream(tracks);
    const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw Error('This browser does not support recording the live stream.');
    const recorder = new MediaRecorder(stream, { mimeType });
    recorder.ondataavailable = event => { if (event.data?.size) state.recordingParts.push(event.data); };
    recorder.start(1000);
    state.recorder = recorder;
  } catch (error) {
    showMediaError('The live stream is on, but recording could not start: ' + (error.message || 'recording is unavailable') + '. The live post will remain in the feed.');
  }
}

async function endLive() {
  const button = $('mediaEndLive');
  disable(button, true, 'Saving recording…');
  const recorder = state.recorder;
  let blob = null;
  try {
    if (recorder && recorder.state !== 'inactive') {
      await new Promise(resolve => { recorder.addEventListener('stop', resolve, { once: true }); recorder.stop(); });
      const mimeType = recorder.mimeType || 'video/webm';
      blob = new Blob(state.recordingParts, { type: mimeType });
    }
    state.room?.disconnect();
    state.room = null;
    $('mediaHostStage').replaceChildren(); $('mediaHostStage').hidden = true;
    $('mediaLiveStatus').hidden = true; $('mediaStartLive').hidden = false;
    if (!state.hostPost) return;
    if (!blob?.size) {
      const { error } = await sb.from('media_posts').update({ status: 'recording_failed', updated_at: new Date().toISOString() }).eq('id', state.hostPost.id);
      if (error) throw error;
      state.pendingRecording = null;
      showMediaError('The stream ended, but no recording was available. The live post is saved in the Media feed.');
      state.hostPost = null; await loadFeed(); return;
    }
    state.pendingRecording = { postId: state.hostPost.id, blob };
    await saveRecording(state.hostPost.id, blob);
  } catch (error) {
    if (state.hostPost) {
      await sb.from('media_posts').update({ status: 'recording_failed', updated_at: new Date().toISOString() }).eq('id', state.hostPost.id);
      showMediaError('Recording upload failed. The live post is saved; use Retry recording upload in the feed. ' + (error.message || ''));
      await loadFeed();
    } else showMediaError(error.message || 'The live stream could not be ended cleanly.');
  } finally {
    state.recorder = null; state.recordingParts = []; state.localTracks = []; disable(button, false);
  }
}

async function saveRecording(postId, blob) {
  if (!blob?.size) { showMediaError('The recording is no longer available in this browser session.'); return; }
  showMediaError('');
  const extension = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const mime = extension === 'mp4' ? 'video/mp4' : 'video/webm';
  const path = state.user.id + '/' + crypto.randomUUID() + '.' + extension;
  try {
    const { error: uploadError } = await sb.storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: mime, upsert: false });
    if (uploadError) throw uploadError;
    const { error: updateError } = await sb.from('media_posts').update({ post_type: 'video', media_path: path, status: 'recorded', updated_at: new Date().toISOString() }).eq('id', postId);
    if (updateError) { await sb.storage.from(MEDIA_BUCKET).remove([path]); throw updateError; }
    state.pendingRecording = null; state.hostPost = null;
    showMediaSuccess('Live recording saved to the Media feed.');
    await loadFeed();
  } catch (error) {
    state.pendingRecording = { postId, blob };
    await sb.from('media_posts').update({ status: 'recording_failed', updated_at: new Date().toISOString() }).eq('id', postId);
    showMediaError('Recording upload failed. The live post is saved; retry the recording from the feed. ' + (error.message || ''));
    await loadFeed();
  }
}

async function watchLive(postId) {
  const post = state.posts.find(item => item.id === postId);
  if (!post || post.status !== 'live') return;
  showMediaError('');
  try {
    await stopWatching();
    const token = await tokenForRoom(post.livekit_room_name, 'viewer');
    const room = new Room({ adaptiveStream: true, dynacast: true });
    $('mediaWatchPanel').hidden = false; $('mediaWatchTitle').textContent = post.title; $('mediaWatchStage').innerHTML = '<span>Connecting to live stream…</span>';
    room.on(RoomEvent.TrackSubscribed, track => {
      const element = track.attach();
      if (track.kind === 'video') { element.controls = true; element.autoplay = true; element.playsInline = true; $('mediaWatchStage').replaceChildren(element); }
      else { element.autoplay = true; element.style.display = 'none'; $('mediaWatchStage').append(element); }
    });
    room.on(RoomEvent.ParticipantDisconnected, () => { if (room.remoteParticipants.size === 0) $('mediaWatchStage').innerHTML = '<span>The live stream has ended.</span>'; });
    await room.connect(token.url, token.token);
    state.watchingRoom = room; state.watching = postId;
  } catch (error) {
    showMediaError(error.name === 'NotAllowedError' ? 'Browser playback permission was denied. Allow media playback and try again.' : (error.message || 'The live stream could not be opened.'));
  }
}

async function stopWatching() {
  if (state.watchingRoom) state.watchingRoom.disconnect();
  state.watchingRoom = null; state.watching = null;
  const panel = $('mediaWatchPanel'); if (panel) panel.hidden = true;
  const stage = $('mediaWatchStage'); if (stage) stage.replaceChildren();
}

async function addComment(event, form) {
  event.preventDefault();
  const postId = form.dataset.commentForm;
  const text = String(new FormData(form).get('comment') || '').trim();
  if (!text) return;
  try {
    const user = await getOfficer();
    const { error } = await sb.from('media_comments').insert({ post_id: postId, author_id: user.id, officer_name: officerName(user), officer_email: user.email || '', comment_text: text });
    if (error) throw error;
    await loadFeed();
  } catch (error) { showMediaError(error.message || 'Comment could not be added.'); }
}

async function deleteComment(commentId) {
  const { error } = await sb.from('media_comments').delete().eq('id', commentId);
  if (error) showMediaError(error.message || 'Comment could not be deleted.'); else await loadFeed();
}

async function deletePost(postId) {
  const post = state.posts.find(item => item.id === postId);
  if (!post) return;
  showMediaError('');
  if (post.media_path) {
    const { error: storageError } = await sb.storage.from(MEDIA_BUCKET).remove([post.media_path]);
    if (storageError) return showMediaError(storageError.message || 'The media file could not be deleted.');
  }
  const { error } = await sb.from('media_posts').delete().eq('id', postId);
  if (error) showMediaError(error.message || 'The post could not be deleted.'); else await loadFeed();
}

document.querySelectorAll('[data-page]').forEach(button => {
  if (button.dataset.page !== 'media') button.addEventListener('click', () => {
    if (state.polling) { clearInterval(state.polling); state.polling = null; }
    if ($('otherText')) { $('otherText').textContent = 'Demonstration casework summaries.'; $('otherText').hidden = false; }
    stopWatching();
  });
});
window.addEventListener('beforeunload', event => {
  if (state.room) { event.preventDefault(); event.returnValue = ''; }
});
