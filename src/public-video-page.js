import './public-video-page.css';
import { listPublicVideos } from './public-video-manager.js';

const home = document.getElementById('publicHomePanel');
const card = home?.closest('.login-card');
if (home && card) {
  const nav = document.createElement('nav'); nav.className = 'public-nav public-page-nav'; nav.setAttribute('aria-label', 'Public services');
  const homeButton = document.createElement('button'); homeButton.type = 'button'; homeButton.textContent = 'Home'; homeButton.className = 'public-nav-btn';
  const videosButton = document.createElement('button'); videosButton.type = 'button'; videosButton.textContent = 'Videos'; videosButton.className = 'public-nav-btn';
  nav.append(homeButton, videosButton);
  [['About', '/about'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['FAQ', '/faq']].forEach(([label, href]) => {
    const link = document.createElement('a'); link.className = 'public-nav-btn'; link.textContent = label; link.href = href; nav.append(link);
  });
  home.before(nav);
  const panel = document.createElement('section'); panel.className = 'public-video-page'; panel.hidden = true; panel.setAttribute('aria-label', 'Videos');
  const title = document.createElement('h1'); title.textContent = 'Videos';
  const list = document.createElement('div'); list.className = 'public-video-list';
  panel.append(title, list); home.after(panel);
  let loaded = false, request = 0;
  function showMessage(message) { const p = document.createElement('p'); p.textContent = message; list.replaceChildren(p); }
  async function load() {
    const version = ++request; showMessage('Loading videos…');
    try {
      const rows = await listPublicVideos();
      if (version !== request || panel.hidden) return;
      const playable = rows.filter(row => row.video_url);
      if (!playable.length) { showMessage('No videos at this time.'); loaded = true; return; }
      const cards = playable.map(row => {
        const article = document.createElement('article'); article.className = 'public-video-card';
        const heading = document.createElement('h2'); heading.textContent = row.title || 'Public video';
        const video = document.createElement('video'); video.controls = true; video.playsInline = true; video.preload = 'none'; video.src = row.video_url;
        video.setAttribute('aria-label', row.title || 'Public video');
        const play = document.createElement('button'); play.type = 'button'; play.className = 'btn primary public-video-play'; play.textContent = 'Play video';
        play.onclick = () => { video.play().catch(() => { play.textContent = 'Could not play — try again'; }); };
        video.addEventListener('play', () => { play.hidden = true; list.querySelectorAll('video').forEach(other => { if (other !== video) other.pause(); }); });
        video.addEventListener('pause', () => { play.hidden = false; });
        article.append(heading, video, play);
        if (row.caption) { const caption = document.createElement('p'); caption.textContent = row.caption; article.append(caption); }
        return article;
      });
      list.replaceChildren(...cards); loaded = true;
    } catch (error) {
      if (version !== request || panel.hidden) return;
      showMessage('Videos could not be loaded. Please try again.');
      const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'btn primary'; retry.textContent = 'Retry'; retry.onclick = load; list.append(retry);
    }
  }
  function display() {
    if (!document.getElementById('loginPanel').hidden) return;
    if (location.pathname.replace(/\/+$/, '') === '/officer') history.replaceState(null, '', '/');
    const videos = location.hash === '#public-videos' && !document.getElementById('loginGate').hidden;
    home.hidden = videos; panel.hidden = !videos;
    homeButton.classList.toggle('active', !videos); videosButton.classList.toggle('active', videos);
    homeButton.setAttribute('aria-current', videos ? 'false' : 'page'); videosButton.setAttribute('aria-current', videos ? 'page' : 'false');
    if (videos && !loaded) load();
    if (!videos) { ++request; panel.querySelectorAll('video').forEach(video => video.pause()); }
  }
  homeButton.onclick = () => { if (location.hash === '#public-videos') history.pushState(null, '', location.pathname + location.search); display(); };
  videosButton.onclick = () => { if (location.hash !== '#public-videos') history.pushState(null, '', '#public-videos'); display(); };
  window.addEventListener('popstate', display); window.addEventListener('hashchange', display);
  const gate = document.getElementById('loginGate');
  new MutationObserver(() => { if (gate.hidden) { ++request; panel.querySelectorAll('video').forEach(video => video.pause()); } }).observe(gate, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(display).observe(document.getElementById('loginPanel'), { attributes: true, attributeFilter: ['hidden'] });
  display();
}

