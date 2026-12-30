import './officer-alerts.css';

const $ = id => document.getElementById(id);
const layout = $('appLayout');
let channel, audio, active = false, generation = 0, permissionButton;
const el = (tag, cls = '', text = '') => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  return window.sb;
}
function toast(message) {
  let node = $('helpAlertToast');
  if (!node) { node = el('div', 'help-alert-toast'); node.id = 'helpAlertToast'; node.setAttribute('role', 'status'); document.body.append(node); }
  node.textContent = message; node.hidden = false; clearTimeout(node.dismissTimer); node.dismissTimer = setTimeout(() => { node.hidden = true; }, 6500);
}
function unlockAudio() {
  try { const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return; audio ||= new Audio(); if (audio.state === 'suspended') audio.resume().catch(() => {}); } catch {}
}
function chime() {
  if (!audio || audio.state !== 'running') return;
  try {
    const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
    oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(760, now); oscillator.frequency.setValueAtTime(980, now + .12);
    gain.gain.setValueAtTime(.001, now); gain.gain.exponentialRampToValueAtTime(.08, now + .02); gain.gain.exponentialRampToValueAtTime(.001, now + .32);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(now); oscillator.stop(now + .34);
  } catch {}
}
async function browserAlert(message) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (registration?.showNotification) await registration.showNotification('New Help Request', { body: message, icon: '/afyalink-icon-192.png' });
    else new Notification('New Help Request', { body: message, icon: '/afyalink-icon-192.png' });
  } catch {}
}
function onInsert(payload) {
  if (!active || layout.hidden) return;
  const row = payload.new || {}, message = 'New Help Request: ' + (row.full_name || 'Citizen') + ' - ' + (row.service || 'Help');
  const badge = $('helpRequestCount');
  if (badge && row.status === 'New') { badge.textContent = String((Number(badge.textContent) || 0) + 1); badge.hidden = false; }
  toast(message); chime(); browserAlert(message);
}
async function start() {
  if (active) return; active = true; const version = ++generation;
  const sb = await client(); if (!sb || !active || version !== generation || layout.hidden) return;
  channel = sb.channel('dashboard-help-requests').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'help_requests' }, onInsert).subscribe(status => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn('Help request alerts unavailable:', status);
  });
}
async function stop() {
  active = false; ++generation; const previous = channel; channel = null;
  if (previous) { const sb = await client(); if (sb) await sb.removeChannel(previous); }
  $('helpAlertToast')?.remove();
}
if (layout) {
  const controls = layout.querySelector('.topright');
  if (controls) {
    permissionButton = el('button', 'btn enable-alerts', 'Enable Alerts'); permissionButton.type = 'button'; controls.prepend(permissionButton);
    permissionButton.onclick = async () => {
      unlockAudio();
      if (!('Notification' in window)) return toast('Browser notifications are unavailable on this device.');
      try { const permission = await Notification.requestPermission(); toast(permission === 'granted' ? 'Browser alerts enabled.' : 'Browser alerts were not enabled.'); }
      catch { toast('Browser notifications are unavailable on this device.'); }
    };
  }
  const activity = () => { if (!layout.hidden) unlockAudio(); };
  window.addEventListener('pointerdown', activity, { passive: true }); window.addEventListener('keydown', activity);
  new MutationObserver(() => { if (layout.hidden) stop(); else start(); }).observe(layout, { attributes: true, attributeFilter: ['hidden'] });
  if (!layout.hidden) start();
}
