import './afyalinks-images.css';

const slides = [
  'Afyalinks — Register for SHA in Minutes',
  'Afyalinks — SHA Support, Anytime',
  'Afyalinks — Check Your SHA Status',
  'Afyalinks — Pay SHA Contributions Easily',
  'Afyalinks — Your Health, Covered',
];

const gate = document.getElementById('loginGate');
const track = document.getElementById('publicTrackPanel');
if (gate && track) mountCarousel(gate, track);

function mountCarousel(gate, track) {
  const carousel = document.createElement('section'); carousel.className = 'afya-image-carousel';
  carousel.setAttribute('aria-label', 'Afyalinks banners');
  const stage = document.createElement('div'); stage.className = 'afya-image-stage';
  const dots = document.createElement('div'); dots.className = 'afya-image-dots';
  const images = [], buttons = [];
  let active = 0, timer, touchX = null;
  const available = () => !gate.hidden && !track.hidden && !document.hidden;

  function schedule(delay = 4000) {
    clearTimeout(timer);
    if (available()) timer = setTimeout(() => { show(active + 1); schedule(); }, delay);
  }
  function show(index) {
    active = (index + slides.length) % slides.length;
    images.forEach((image, i) => { image.classList.toggle('active', i === active); image.setAttribute('aria-hidden', String(i !== active)); });
    buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === active)));
  }
  function manual(index) { show(index); schedule(10000); }
  slides.forEach((label, index) => {
    const image = document.createElement('img'); image.src = '/afyalinks-' + (index + 1) + '.jpg'; image.alt = label;
    image.decoding = 'async'; if (index === 0) image.fetchPriority = 'high';
    images.push(image); stage.append(image);
    const dot = document.createElement('button'); dot.type = 'button'; dot.className = 'afya-image-dot';
    dot.setAttribute('aria-label', 'Show banner ' + (index + 1)); dot.onclick = () => manual(index);
    buttons.push(dot); dots.append(dot);
  });
  stage.addEventListener('touchstart', event => { touchX = event.touches[0]?.clientX ?? null; }, { passive: true });
  stage.addEventListener('touchend', event => {
    if (touchX == null) return;
    const delta = (event.changedTouches[0]?.clientX ?? touchX) - touchX; touchX = null;
    if (Math.abs(delta) > 45) manual(active + (delta < 0 ? 1 : -1));
  }, { passive: true });
  stage.addEventListener('touchcancel', () => { touchX = null; }, { passive: true });
  carousel.append(stage, dots); gate.prepend(carousel);
  const observer = new MutationObserver(() => schedule());
  observer.observe(gate, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(track, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => schedule());
  show(0); schedule();
}
