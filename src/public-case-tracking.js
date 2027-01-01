import './public-case-tracking.css';

const home = document.getElementById('publicHomePanel');
const card = home?.closest('.login-card');
const gate = document.getElementById('loginGate');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

if (home && card && gate) {
  const nav = card.querySelector('.public-page-nav');
  if (nav) {
    const trackButton = el('button', 'public-nav-btn', 'Track My Case');
    trackButton.type = 'button';
    trackButton.dataset.publicCaseTrack = '';
    nav.append(trackButton);

    const panel = el('section', 'public-case-tracking');
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Track My Case');
    const title = el('h1', '', 'Track My Case');
    const intro = el('p', 'public-case-track-intro', 'Enter your reference number or phone number to check your case.');
    const form = document.createElement('form'); form.className = 'public-case-track-form';
    const label = el('label', '', 'Reference number or phone number');
    const input = document.createElement('input'); input.type = 'text'; input.autocomplete = 'off'; input.inputMode = 'text'; input.placeholder = 'CASE-2026-1042 or 0712 345 678'; input.required = true;
    const submit = el('button', 'btn primary', 'Check case status'); submit.type = 'submit';
    label.append(input); form.append(label, submit);
    const feedback = el('p', 'public-case-track-feedback'); feedback.setAttribute('role', 'status');
    const results = el('div', 'public-case-track-results'); results.setAttribute('aria-live', 'polite');
    panel.append(title, intro, form, feedback, results);
    home.after(panel);

    const showTrack = () => location.hash === '#public-case-tracking' && !gate.hidden && document.getElementById('loginPanel')?.hidden !== false;
    function display() {
      const active = showTrack();
      panel.hidden = !active;
      if (active) { home.hidden = true; document.querySelector('.public-video-page')?.setAttribute('hidden', ''); }
      trackButton.classList.toggle('active', active);
      trackButton.setAttribute('aria-current', active ? 'page' : 'false');
    }
    trackButton.onclick = () => {
      if (location.hash !== '#public-case-tracking') history.pushState(null, '', location.pathname + location.search + '#public-case-tracking');
      display(); input.focus();
    };
    window.addEventListener('hashchange', display);
    window.addEventListener('popstate', display);
    new MutationObserver(display).observe(gate, { attributes: true, attributeFilter: ['hidden'] });

    const success = document.getElementById('publicSubmitSuccess');
    if (success) {
      const mountSuccessActions = () => {
        if (success.hidden || success.querySelector('.public-success-actions')) return;
        const match = success.textContent.match(/CASE-\d{4}-\d+/i);
        if (!match) return;
        const actions = el('div', 'public-success-actions');
        const copy = el('button', 'btn', 'Copy reference'); copy.type = 'button';
        copy.onclick = async () => { try { await navigator.clipboard.writeText(match[0]); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy unavailable'; } };
        const track = el('button', 'btn primary', 'Track My Case'); track.type = 'button';
        track.onclick = () => { location.hash = '#public-case-tracking'; };
        actions.append(copy, track); success.append(actions);
      };
      new MutationObserver(mountSuccessActions).observe(success, { attributes: true, childList: true, subtree: true });
      mountSuccessActions();
    }

    form.onsubmit = async event => {
      event.preventDefault();
      const lookup = input.value.trim();
      if (!lookup) return;
      if (!window.sb) { feedback.textContent = 'Case tracking is unavailable. Please reload and try again.'; return; }
      submit.disabled = true; submit.textContent = 'Checking…'; feedback.textContent = 'Looking up your case.'; results.replaceChildren();
      try {
        const { data, error } = await window.sb.rpc('track_public_case', { p_lookup: lookup });
        if (error) throw error;
        const rows = data || [];
        if (!rows.length) { feedback.textContent = 'No case found. Check the reference number or phone and try again.'; return; }
        feedback.textContent = '';
        rows.forEach(row => {
          const article = el('article', 'public-case-track-card');
          article.append(el('h2', '', row.reference_number || ''),
            el('p', '', 'Category: ' + (row.category || 'Not provided')),
            el('p', '', 'Status: ' + (row.status || '')),
            el('p', '', 'Date submitted: ' + (formatDate(row.date_submitted) || '')));
          if (row.status === 'Ready for Collection') article.append(el('p', 'public-case-ready-message', 'Your document is ready for collection.'), el('p', 'public-case-ready-time', formatDate(row.ready_at)));
          results.append(article);
        });
      } catch (error) {
        feedback.textContent = /track_public_case|schema cache|function.*not found/i.test(error.message || '')
          ? 'Case tracking is not configured yet. Ask the administrator to run the case tracking SQL migration.'
          : 'Case lookup could not be completed. Please try again.';
      } finally { submit.disabled = false; submit.textContent = 'Check case status'; }
    };
    display();
  }
}
