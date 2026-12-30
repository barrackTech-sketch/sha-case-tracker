import './afyalinks-banner.css';
import { listPublicVideos } from './public-video-manager.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const gate = document.getElementById('loginGate');
const track = document.getElementById('publicTrackPanel');
if (gate && track) mountBanner(gate, track);

function mountBanner(gate, track) {
  const banner = element('section', 'afya-video-banner'); banner.hidden = true; banner.setAttribute('aria-label', 'Afyalinks videos');
  const stage = element('div', 'afya-video-stage');
  const video = element('video', 'afya-video-player');
  video.autoplay = true; video.defaultMuted = true; video.muted = true; video.playsInline = true; video.preload = 'metadata';
  const overlay = element('div', 'afya-video-caption');
  const title = element('h2'); overlay.append(element('span', '', 'Afyalinks'), title);
  const controls = element('div', 'afya-video-controls');
  const sound = element('button', '', 'Unmute'); sound.type = 'button';
  const playback = element('button', '', 'Pause'); playback.type = 'button'; controls.append(sound, playback);
  const dots = element('div', 'afya-video-dots'); dots.setAttribute('aria-label', 'Choose a video');
  stage.append(video, overlay, controls); banner.append(stage, dots); gate.prepend(banner);
  let rows = [], index = 0, visible = false, userPaused = false, request = 0, touchX = null, failed = new Set();
  const landingVisible = () => !gate.hidden && !track.hidden && !document.hidden;
  function updateControls() {
    sound.textContent = video.muted ? 'Unmute' : 'Mute'; sound.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
    playback.textContent = video.paused ? 'Play' : 'Pause'; playback.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
  }
  function pause() { video.pause(); video.muted = true; updateControls(); }
  function play() {
    if (!visible || !landingVisible() || banner.hidden || userPaused) return;
    video.play().catch(() => updateControls());
  }
  function drawDots() {
    dots.replaceChildren(); dots.hidden = rows.length < 2;
    rows.forEach((row, i) => {
      const dot = element('button', 'afya-video-dot'); dot.type = 'button'; dot.setAttribute('aria-label', 'Show video ' + (i + 1));
      dot.setAttribute('aria-current', String(i === index)); dot.onclick = () => show(i); dots.append(dot);
    });
  }
  function show(next) {
    if (!rows.length) return;
    index = (next + rows.length) % rows.length; userPaused = false; pause();
    const row = rows[index]; title.textContent = row.title || 'Afyalinks video';
    video.loop = rows.length === 1; video.removeAttribute('poster');
    if (row.poster_url) video.poster = row.poster_url;
    video.src = row.video_url; video.load(); drawDots(); play();
  }
  video.onended = () => { if (rows.length > 1) show(index + 1); };
  video.onerror = () => {
    if (!rows[index]) return;
    failed.add(rows[index].id);
    const next = rows.findIndex((row, i) => i > index && !failed.has(row.id));
    const first = rows.findIndex(row => !failed.has(row.id));
    if (first < 0) { banner.hidden = true; pause(); }
    else show(next >= 0 ? next : first);
  };
  video.onplay = video.onpause = video.onvolumechange = updateControls;
  sound.onclick = () => { video.muted = !video.muted; updateControls(); };
  playback.onclick = () => { if (video.paused) { userPaused = false; play(); } else { userPaused = true; video.pause(); } updateControls(); };
  stage.addEventListener('touchstart', event => { touchX = event.touches[0]?.clientX ?? null; }, { passive: true });
  stage.addEventListener('touchend', event => {
    if (touchX == null || rows.length < 2) return;
    const delta = (event.changedTouches[0]?.clientX ?? touchX) - touchX; touchX = null;
    if (Math.abs(delta) > 45) show(index + (delta < 0 ? 1 : -1));
  }, { passive: true });
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting && entries[0].intersectionRatio >= 0.15;
    if (visible && landingVisible()) play(); else pause();
  }, { threshold: [0, 0.15] });
  observer.observe(banner);
  async function refresh() {
    if (!landingVisible()) { pause(); return; }
    const version = ++request;
    try {
      const latest = (await listPublicVideos({ includeOptionalFields: true })).filter(row => row.video_url);
      if (version !== request || !landingVisible()) return;
      if (!latest.length) { banner.hidden = true; pause(); return; }
      const unchanged = latest.length === rows.length && latest.every((row, i) => row.id === rows[i].id && row.video_url === rows[i].video_url && row.title === rows[i].title);
      if (unchanged && !banner.hidden) { play(); return; }
      const previousId = rows[index]?.id; rows = latest; failed = new Set();
      index = Math.max(0, rows.findIndex(row => row.id === previousId)); banner.hidden = false; show(index);
    } catch { if (version === request) { banner.hidden = true; pause(); } }
  }
  const layoutObserver = new MutationObserver(() => { if (landingVisible()) refresh(); else pause(); });
  layoutObserver.observe(gate, { attributes: true, attributeFilter: ['hidden'] });
  layoutObserver.observe(track, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => { if (landingVisible()) refresh(); else pause(); });
  refresh();
}
