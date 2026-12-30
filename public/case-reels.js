// A case video viewer. The caller supplies videos already available in the case view.
export function openCaseReels(items) {
  if (!items.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'case-reels-dialog';
  dialog.setAttribute('aria-label', 'Case videos');
  const style = document.createElement('style');
  style.textContent = `
    .case-reels-dialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#101b19;color:white}
    .case-reels-dialog::backdrop{background:#101b19}
    .case-reels-scroll{height:100%;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain}
    .case-reels-slide{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:grid;place-items:center;background:#101b19}
    .case-reels-slide video{width:100%;height:100%;object-fit:contain;cursor:pointer}
    .case-reels-dialog button{border:1px solid #ffffff55;border-radius:24px;background:#173c34;color:white;padding:10px 16px;font:700 14px system-ui;cursor:pointer}
    .case-reels-close{position:absolute;top:14px;right:14px;z-index:3}
    .case-reels-tools{position:absolute;bottom:18px;left:14px;right:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;pointer-events:none}
    .case-reels-tools button{pointer-events:auto}
    .case-reels-loading{position:absolute;pointer-events:none;background:#173c34;border-radius:20px;padding:8px 14px;font:600 14px system-ui}
    .case-reels-loading[hidden]{display:none}
  `;
  const close = document.createElement('button'); close.className = 'case-reels-close'; close.textContent = 'Close';
  const scroll = document.createElement('div'); scroll.className = 'case-reels-scroll';
  const videos = [];
  let active = -1;
  function play(index) {
    if (index < 0 || index >= videos.length) return;
    active = index;
    videos.forEach((video, i) => { if (i !== index) video.pause(); });
    videos[index].play().catch(() => {});
    if (videos[index + 1]) videos[index + 1].preload = 'auto';
  }
  items.forEach((item, index) => {
    const slide = document.createElement('section'); slide.className = 'case-reels-slide'; slide.dataset.index = index;
    const video = document.createElement('video'); video.src = item.url; video.muted = true; video.playsInline = true; video.preload = index < 2 ? 'auto' : 'metadata';
    if (item.poster) video.poster = item.poster;
    videos.push(video);
    const loading = document.createElement('span'); loading.className = 'case-reels-loading'; loading.textContent = 'Loading video';
    video.onwaiting = () => { loading.hidden = false; }; video.onplaying = () => { loading.hidden = true; }; video.onerror = () => { loading.textContent = 'Video could not load'; loading.hidden = false; };
    const tools = document.createElement('div'); tools.className = 'case-reels-tools';
    const toggle = document.createElement('button'); toggle.textContent = 'Pause';
    const sound = document.createElement('button'); sound.textContent = 'Unmute';
    function togglePlayback() { if (video.paused) play(index); else video.pause(); }
    video.onclick = togglePlayback; toggle.onclick = togglePlayback;
    video.onplay = () => { toggle.textContent = 'Pause'; }; video.onpause = () => { toggle.textContent = 'Play'; };
    sound.onclick = () => { video.muted = !video.muted; sound.textContent = video.muted ? 'Unmute' : 'Mute'; };
    const label = document.createElement('span'); label.textContent = `${index + 1} / ${items.length}`;
    tools.append(label, toggle, sound); slide.append(video, loading, tools); scroll.append(slide);
  });
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= 0.7) {
      const index = Number(entry.target.dataset.index); if (index !== active) play(index);
    }
  }, { root: scroll, threshold: 0.7 });
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => { observer.disconnect(); videos.forEach(video => video.pause()); dialog.remove(); });
  dialog.append(style, close, scroll); document.body.append(dialog); dialog.showModal();
  scroll.querySelectorAll('section').forEach(slide => observer.observe(slide));
}
