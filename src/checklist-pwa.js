import './checklist-pwa.css';

const el = (tag, cls = '', text = '') => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
const groups = [
  ['SHA Registration', [['', ['National ID', 'Phone number registered in your name', 'Birth certificates for children to be added', 'Spouse ID if adding spouse']]]],
  ['National ID', [['New', ['Original birth certificate', 'Parents ID copies', 'School leaving certificate if available', 'Chief letter if required']], ['Replacement', ['Police abstract', 'Copy of lost ID if available', 'KSh payment as advised at the desk']]]],
  ['Birth Certificate', [['', ['Notification of birth from hospital', 'Mother ID copy', 'Father ID copy if available']]]],
  ['Temporary ID', [['', ['National ID or waiting card', 'Passport photo if requested']]]],
  ['Baptismal Card', [['', ['Child birth certificate or notification', 'Parents details', 'Godparent details']]]],
];
function mountChecklist() {
  const request = document.getElementById('publicHelpRequest'); if (!request || document.getElementById('whatToCarry')) return;
  const section = el('section', 'carry-section'); section.id = 'whatToCarry';
  section.append(el('h2', '', 'What to Carry'), el('p', '', 'Check documents needed before you come to JOOTRH'));
  const accordion = el('div', 'carry-accordion'); const entries = [];
  groups.forEach(([service, parts], index) => {
    const item = el('div', 'carry-item'); const button = el('button', 'carry-toggle', service); button.type = 'button';
    const panel = el('div', 'carry-panel'); panel.id = 'carry-panel-' + index; panel.hidden = true;
    button.setAttribute('aria-controls', panel.id); button.setAttribute('aria-expanded', 'false');
    parts.forEach(([label, docs]) => {
      if (label) panel.append(el('h3', '', label));
      const list = el('ul', 'carry-list');
      docs.forEach(doc => { const row = el('li'); const tick = el('span', 'carry-tick', '✓'); tick.setAttribute('aria-hidden', 'true'); row.append(tick, el('span', '', doc)); list.append(row); });
      panel.append(list);
    });
    const help = el('button', 'btn primary', 'Request Help With This'); help.type = 'button';
    help.onclick = () => {
      const select = request.querySelector('select'); if (select) { select.value = service; select.dispatchEvent(new Event('change', { bubbles: true })); }
      request.scrollIntoView({ behavior: 'smooth', block: 'start' }); request.querySelector('input')?.focus({ preventScroll: true });
    };
    panel.append(help); item.append(button, panel); accordion.append(item); entries.push({ button, panel });
    button.onclick = () => {
      const opening = panel.hidden;
      entries.forEach(entry => { entry.panel.hidden = true; entry.button.setAttribute('aria-expanded', 'false'); });
      panel.hidden = !opening; button.setAttribute('aria-expanded', String(opening));
    };
  });
  section.append(accordion); request.after(section);
}
function mountInstall() {
  const footer = document.querySelector('.public-access-footer'); if (!footer) return;
  const button = el('button', 'install-app', 'Install Afyalink App'); button.type = 'button'; footer.prepend(button);
  let promptEvent = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function update() { button.hidden = standalone(); }
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptEvent = event; update(); });
  window.addEventListener('appinstalled', () => { promptEvent = null; button.hidden = true; });
  matchMedia('(display-mode: standalone)').addEventListener('change', update); update();
  button.onclick = async () => {
    if (promptEvent) { const event = promptEvent; promptEvent = null; await event.prompt(); await event.userChoice; update(); return; }
    const dialog = el('dialog', 'install-instructions'); dialog.setAttribute('aria-label', 'Install Afyalink');
    const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    dialog.append(el('h2', '', 'Install Afyalink App'), el('p', '', ios ? 'Tap Share, then Add to Home Screen.' : 'Open your browser menu and choose Install app or Add to Home Screen.'));
    const close = el('button', 'btn primary', 'Close'); close.type = 'button'; close.onclick = () => dialog.close(); dialog.append(close); document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true }); dialog.showModal();
  };
}
mountChecklist(); mountInstall();
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
