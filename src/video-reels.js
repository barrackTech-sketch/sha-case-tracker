import './video-reels.css';
import { listPublicVideos, mountPublicVideoManager } from './public-video-manager.js';

// Replace these sample entries with your own video URLs. The sample uses the
// same CC0 flower clip at different timestamps and requires an internet connection.
const sampleVideos = [
  { id: 'sample-1', title: 'Sample video 1', caption: 'Replace this caption with your first awareness message.', src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4#t=0,2' },
  { id: 'sample-2', title: 'Sample video 2', caption: 'Replace this caption with your second awareness message.', src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4#t=2,4' },
  { id: 'sample-3', title: 'Sample video 3', caption: 'Replace this caption with your third awareness message.', src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4#t=3,5' },
];

const storageKey = 'sha-public-video-reels-v1';
const icons = {
  like: '<path d="M20.8 8.6c0 4.2-8.8 10.3-8.8 10.3S3.2 13 3.2 8.6a4.5 4.5 0 0 1 8.8-1.4 4.5 4.5 0 0 1 8.8 1.4Z"/>',
  comment: '<path d="M20 11.5a8 8 0 0 1-8 8H5l1.5-3A8 8 0 1 1 20 11.5Z"/>',
  share: '<path d="m14 4 7 6-7 6v-4c-5 0-8 2-11 7 1-8 5-11 11-11Z"/>',
  save: '<path d="M6 4h12v16l-6-4-6 4Z"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9H4Zm12-1a6 6 0 0 1 0 8m2-11a10 10 0 0 1 0 14"/>',
};

function readState() {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || '{}');
    return { liked: Array.isArray(raw.liked) ? raw.liked : [], saved: Array.isArray(raw.saved) ? raw.saved : [], comments: raw.comments && typeof raw.comments === 'object' ? raw.comments : {} };
  } catch { return { liked: [], saved: [], comments: {} }; }
}
let state = readState();
function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); return true; }
  catch { notify('Browser storage is unavailable. Changes may not survive refresh.'); return false; }
}
function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}
function iconButton(action, label) {
  const button = node('button', 'reel-action'); button.type = 'button'; button.setAttribute('aria-label', label);
  const icon = node('span', 'reel-icon'); icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[action]}</svg>`;
  const caption = node('span', 'reel-action-label', label); button.append(icon, caption); return button;
}
let dialog, scroll, observer, videos = [], feedItems = [], active = -1, savedOnly = false, toastTimer, loadVersion = 0;
function notify(message) {
  if (!dialog?.open) return;
  let toast = dialog.querySelector('.reel-toast');
  if (!toast) { toast = node('div', 'reel-toast'); toast.setAttribute('role', 'status'); dialog.append(toast); }
  toast.textContent = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.remove(), 2500);
}
function commentsFor(id) { return Array.isArray(state.comments[id]) ? state.comments[id] : []; }
function updatePlayback(index) {
  if (index === active) return;
  active = index;
  videos.forEach((video, i) => {
    if (i !== index) { video.pause(); video.muted = true; }
    video.preload = i === index || i === index + 1 ? 'auto' : 'metadata';
  });
  if (index >= 0 && videos[index]) {
    videos[index].muted = true;
    // Public playback starts only after an explicit tap.
  }
}
function makeSlide(item, index) {
  const slide = node('section', 'reel-slide'); slide.dataset.index = index;
  const video = node('video', 'reel-video'); video.src = item.src; video.muted = true; video.playsInline = true; video.loop = true; video.preload = 'metadata'; video.setAttribute('aria-label', item.title);
  videos.push(video);
  const loading = node('div', 'reel-loading'); loading.hidden = true; loading.setAttribute('role', 'status'); loading.append(node('span', 'reel-spinner'), node('span', '', 'Loading video'));
  video.onwaiting = () => { loading.hidden = false; };
  const playButton = node('button', 'reel-manual-play', '▶ Play video'); playButton.type = 'button';
  playButton.onclick = () => { video.muted = false; video.play().catch(() => { loading.hidden = true; }); };
  video.onplaying = () => { loading.hidden = true; playButton.hidden = true; };
  video.onpause = () => { playButton.hidden = false; };
  video.onerror = () => { loading.replaceChildren(node('span', '', 'Video could not load. Please try again later.')); loading.hidden = false; };
  const sound = iconButton('sound', 'Unmute'); sound.classList.add('reel-sound');
  function updateSound() { sound.querySelector('.reel-action-label').textContent = video.muted ? 'Unmute' : 'Mute'; sound.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video'); }
  sound.onclick = () => { video.muted = !video.muted; updateSound(); };
  video.onvolumechange = updateSound;
  video.onclick = () => { if (video.paused) { video.muted = false; video.play().catch(() => {}); } else video.pause(); };
  const shade = node('div', 'reel-shade');
  const details = node('div', 'reel-details'); details.append(node('h2', '', item.title), node('p', '', item.caption));
  const actions = node('div', 'reel-actions');
  const like = iconButton('like', 'Like'), comment = iconButton('comment', 'Comment'), share = iconButton('share', 'Share'), save = iconButton('save', 'Save');
  function refreshActions() {
    const liked = state.liked.includes(item.id), saved = state.saved.includes(item.id);
    like.classList.toggle('selected', liked); like.setAttribute('aria-pressed', String(liked)); like.querySelector('.reel-action-label').textContent = `Like · ${liked ? 1 : 0}`;
    save.classList.toggle('selected', saved); save.setAttribute('aria-pressed', String(saved)); save.querySelector('.reel-action-label').textContent = saved ? 'Saved' : 'Save';
    comment.querySelector('.reel-action-label').textContent = `Comment · ${commentsFor(item.id).length}`;
  }
  function toggle(key) { state[key] = state[key].includes(item.id) ? state[key].filter(id => id !== item.id) : [...state[key], item.id]; persist(); refreshActions(); }
  like.onclick = () => toggle('liked');
  save.onclick = () => { toggle('saved'); if (savedOnly && !state.saved.includes(item.id)) renderFeed(); };
  comment.onclick = () => openComments(item, refreshActions, video);
  share.onclick = () => shareVideo(item);
  refreshActions(); actions.append(like, comment, share, save);
  slide.append(video, loading, playButton, shade, details, actions, sound); return slide;
}
async function shareVideo(item) {
  const url = new URL(location.href); url.hash = `videos/${encodeURIComponent(item.id)}`;
  try {
    if (navigator.share) { await navigator.share({ title: item.title, text: item.caption, url: url.href }); return; }
  } catch (error) { if (error.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url.href); notify('Link copied'); }
  catch { window.prompt('Copy this video link', url.href); }
}
function openComments(item, refresh, video) {
  video.pause();
  const panel = node('dialog', 'reel-comments');
  const header = node('div', 'reel-comments-header'); header.append(node('h2', '', 'Comments'));
  const close = node('button', 'reel-panel-close', 'Close'); close.type = 'button'; close.onclick = () => panel.close(); header.append(close);
  const list = node('div', 'reel-comment-list');
  function render() {
    list.replaceChildren();
    if (!commentsFor(item.id).length) list.append(node('p', 'reel-comment-empty', 'No comments yet.'));
    for (const entry of commentsFor(item.id)) {
      const row = node('article', 'reel-comment'); row.append(node('strong', '', entry.name), node('p', '', entry.text)); list.append(row);
    }
  }
  const form = node('form', 'reel-comment-form');
  const name = node('input'); name.placeholder = 'Your name'; name.setAttribute('aria-label', 'Your name'); name.required = true; name.maxLength = 60;
  const text = node('textarea'); text.placeholder = 'Write a comment'; text.setAttribute('aria-label', 'Comment'); text.required = true; text.maxLength = 1000;
  const submit = node('button', '', 'Post comment'); submit.type = 'submit';
  form.onsubmit = event => {
    event.preventDefault(); if (!name.value.trim() || !text.value.trim()) return;
    state.comments[item.id] = [...commentsFor(item.id), { name: name.value.trim(), text: text.value.trim() }];
    persist(); text.value = ''; render(); refresh();
  };
  form.append(name, text, submit); panel.append(header, list, form); render(); dialog.append(panel);
  panel.addEventListener('close', () => { panel.remove(); });
  panel.showModal();
}
function renderFeed(targetId) {
  observer?.disconnect(); updatePlayback(-1); videos = []; active = -1; scroll.replaceChildren();
  const items = savedOnly ? feedItems.filter(item => state.saved.includes(item.id)) : feedItems;
  if (!items.length) { scroll.append(node('div', 'reel-empty', 'No saved videos yet. Save a video to see it here.')); return; }
  items.forEach((item, index) => scroll.append(makeSlide(item, index)));
  observer = new IntersectionObserver(entries => {
    const visible = entries.find(entry => entry.isIntersecting && entry.intersectionRatio >= 0.7);
    if (visible) updatePlayback(Number(visible.target.dataset.index));
    else if (entries.some(entry => Number(entry.target.dataset.index) === active && !entry.isIntersecting)) updatePlayback(-1);
  }, { root: scroll, threshold: [0, 0.7] });
  [...scroll.children].forEach(slide => observer.observe(slide));
  const targetIndex = items.findIndex(item => item.id === targetId);
  if (targetIndex > 0) scroll.children[targetIndex].scrollIntoView({ block: 'start' });
}
async function loadFeed(targetId) {
  if (!dialog?.open) return;
  const version = ++loadVersion;
  observer?.disconnect(); updatePlayback(-1); videos = [];
  scroll.replaceChildren(node('div', 'reel-empty', 'Loading public videos…'));
  try {
    const rows = await listPublicVideos();
    if (!dialog?.open || version !== loadVersion) return;
    feedItems = rows.length ? rows.filter(row => row.video_url).map(row => ({
      id: 'public-' + row.id, title: row.title || 'Public video', caption: row.caption || '', src: row.video_url,
    })) : sampleVideos;
    renderFeed(targetId);
  } catch (error) {
    if (!dialog?.open || version !== loadVersion) return;
    const errorBox = node('div', 'reel-empty');
    const retry = node('button', 'reels-header-button', 'Retry'); retry.type = 'button'; retry.onclick = () => loadFeed(targetId);
    errorBox.append(node('p', '', 'Public videos could not be loaded. ' + (error.message || 'Please try again.')), retry);
    scroll.replaceChildren(errorBox);
  }
}
function closeFeed() { if (dialog?.open) dialog.close(); }
function openFeed(targetId) {
  if (document.getElementById('appLayout')?.hidden !== false || dialog?.open) return;
  savedOnly = false;
  dialog = node('dialog', 'reels-page'); dialog.setAttribute('aria-label', 'Public Videos');
  const header = node('header', 'reels-header');
  const close = node('button', 'reels-header-button', 'Close'); close.type = 'button'; close.onclick = closeFeed;
  const title = node('h1', '', 'Public Videos');
  const saved = node('button', 'reels-header-button', 'Saved'); saved.type = 'button'; saved.setAttribute('aria-pressed', 'false');
  saved.onclick = () => { savedOnly = !savedOnly; saved.setAttribute('aria-pressed', String(savedOnly)); saved.textContent = savedOnly ? 'All videos' : 'Saved'; renderFeed(); };
  header.append(close, title, saved); scroll = node('main', 'reels-scroll'); dialog.append(header, scroll); document.body.append(dialog);
  dialog.addEventListener('close', () => {
    ++loadVersion; observer?.disconnect(); videos.forEach(video => video.pause()); videos = []; active = -1; dialog.remove();
    if (location.hash.startsWith('#videos')) history.replaceState(null, '', location.pathname + location.search);
  }, { once: true });
  dialog.showModal(); loadFeed(targetId);
}
function syncHash() {
  const match = location.hash.match(/^#videos(?:\/(.*))?$/);
  if (match && document.getElementById('appLayout')?.hidden !== false) { history.replaceState(null, '', location.pathname + location.search); return; }
  if (match) { let id; try { id = decodeURIComponent(match[1] || ''); } catch {} openFeed(id); }
  else closeFeed();
}
const sidebarNav = document.querySelector('#sidebar .nav');
if (sidebarNav) {
  const link = node('a', 'reels-sidebar-link', 'Videos'); link.href = '#videos';
  link.onclick = event => { event.preventDefault(); document.getElementById('sidebar')?.classList.remove('open'); openFeed(); }; sidebarNav.append(link);
}
window.addEventListener('hashchange', syncHash);
window.addEventListener('storage', event => { if (event.key === storageKey) { state = readState(); if (dialog?.open) renderFeed(); } });
mountPublicVideoManager(() => { if (dialog?.open) loadFeed(feedItems[active]?.id); });
syncHash();
