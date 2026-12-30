import './about-content.css';

const fields = [
  ['ngo_name', 'Organisation name', 'Afyalinks'],
  ['tagline', 'Tagline', 'Connecting Kenyans to Quality Healthcare'],
  ['who_we_are', 'Who we are', 'Afyalinks is a community health support organisation helping Kenyans understand, register for, and benefit from the Social Health Authority (SHA). We walk with citizens step by step, from registration and adding dependants, to checking cover status and resolving hospital and payment challenges.'],
  ['mission', 'Mission', 'To make healthcare access simple for every Kenyan by providing free guidance, digital support, and community outreach on SHA registration and benefits.'],
  ['vision', 'Vision', 'A Kenya where every citizen is covered, informed, and able to access quality healthcare without confusion or delay.'],
  ['what_we_do', 'What we do', 'Our trained officers assist citizens in person and online. We help with SHA registration, updating details, adding dependants, contribution guidance, and following up cases until they are resolved.'],
  ['services', 'Services', 'SHA registration assistance\nAdding and updating dependants\nChecking SHA cover status\nContribution payment guidance\nHospital and claims follow-up\nCommunity health education', 'One service per line'],
  ['impact_stats', 'Impact statistics', '5,000+ | Citizens Assisted\n47 | Counties Reached\n100% | Free Guidance', 'One per line: Number | Label'],
  ['phone', 'Phone', ''],
  ['email', 'Email', ''],
  ['location', 'Current Station / Location', ''],
];
const columns = fields.map(([key]) => key).join(',');
const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('About Us service is unavailable. Please reload.');
  return window.sb;
}
async function loadContent() {
  const sb = await client();
  const { data, error } = await sb.from('about_content').select(columns).eq('id', 1).maybeSingle();
  if (error) throw error;
  if (!data) throw Error('About Us record was not found.');
  return { sb, data };
}
const text = value => typeof value === 'string' ? value.trim() : '';
const lines = value => text(value).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
function block(title, content, icon) {
  const section = el('section', 'about-block');
  if (icon) section.append(el('span', 'about-icon', icon));
  section.append(el('h3', '', title), el('p', '', content));
  return section;
}
function renderPublic(container, row) {
  const section = el('section', 'about-public');
  section.append(el('span', 'about-eyebrow', 'ABOUT US'));
  if (text(row.ngo_name)) section.append(el('h2', '', text(row.ngo_name)));
  if (text(row.tagline)) section.append(el('p', 'about-tagline', text(row.tagline)));
  if (text(row.who_we_are)) section.append(el('p', 'about-intro', text(row.who_we_are)));
  const gallery = el('div', 'about-gallery');
  gallery.setAttribute('aria-label', 'Afyalinks photo gallery');
  ['Register for SHA in Minutes', 'SHA Support, Anytime', 'Check Your SHA Status'].forEach((label, index) => {
    const image = el('img'); image.src = '/afyalinks-' + (index + 1) + '.jpg';
    image.alt = 'Afyalinks - ' + label; image.loading = 'lazy'; image.decoding = 'async';
    gallery.append(image);
  });
  section.append(gallery);
  const station = el('section', 'about-station');
  const pin = el('span', 'about-station-pin');
  pin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  const stationName = text(row.location) || 'JOOTRH - Jaramogi Oginga Odinga Teaching and Referral Hospital, Kisumu';
  const details = el('div', 'about-station-details');
  details.append(el('h3', '', 'Our Current Station'), el('p', 'about-station-name', stationName),
    el('p', '', 'Visit our officers at JOOTRH for free SHA registration and Afyalinks support.'.replace('JOOTRH', text(row.location) || 'JOOTRH')));
  const directions = el('a', 'about-directions', 'Get Directions');
  const maps = new URL('https://www.google.com/maps/search/');
  maps.searchParams.set('api', '1'); maps.searchParams.set('query', text(row.location) || 'JOOTRH Kisumu');
  directions.href = maps.href; directions.target = '_blank'; directions.rel = 'noopener noreferrer';
  station.append(pin, details, directions); section.append(station);
  const cards = el('div', 'about-cards');
  if (text(row.mission)) cards.append(block('Our Mission', text(row.mission), '◎'));
  if (text(row.vision)) cards.append(block('Our Vision', text(row.vision), '◉'));
  if (cards.children.length) section.append(cards);
  if (text(row.what_we_do)) {
    const part = el('section', 'about-part');
    part.append(el('h3', '', 'What We Do'), el('p', '', text(row.what_we_do))); section.append(part);
  }
  const services = lines(row.services);
  if (services.length) {
    const part = el('section', 'about-part'); part.append(el('h3', '', 'Our Services'));
    const list = el('ul', 'about-services');
    services.forEach(service => { const item = el('li'); item.append(el('span', 'about-check', '✓'), el('span', '', service)); list.append(item); });
    part.append(list); section.append(part);
  }
  const stats = lines(row.impact_stats).map(line => {
    const split = line.indexOf('|'); return split > 0 ? [line.slice(0, split).trim(), line.slice(split + 1).trim()] : null;
  }).filter(pair => pair && pair[0] && pair[1]);
  if (stats.length) {
    const strip = el('section', 'about-impact'); strip.append(el('h3', '', 'Our Impact'));
    const grid = el('div', 'about-stat-grid');
    stats.forEach(([number, label]) => { const stat = el('div'); stat.append(el('strong', '', number), el('span', '', label)); grid.append(stat); });
    strip.append(grid); section.append(strip);
  }
  const contact = el('section', 'about-contact');
  [['Phone', '☎', row.phone, 'tel:'], ['Email', '✉', row.email, 'mailto:'], ['Location', '⌖', row.location, '']].forEach(([label, icon, value, prefix]) => {
    if (!text(value)) return;
    const item = el('div', 'about-contact-item'); item.append(el('span', 'about-icon', icon));
    const detail = el('div'); detail.append(el('small', '', label));
    if (prefix) { const link = el('a', '', text(value)); link.href = prefix + text(value); detail.append(link); }
    else detail.append(el('span', '', text(value)));
    item.append(detail); contact.append(item);
  });
  if (contact.children.length) { const wrap = el('section', 'about-part'); wrap.append(el('h3', '', 'Contact Us'), contact); section.append(wrap); }
  container.replaceChildren(section);
}
async function mountPublic() {
  const home = $('publicHomePanel'); if (!home || $('publicAbout')) return;
  const container = el('div', 'about-public-container'); container.id = 'publicAbout'; container.hidden = true;
  const notices = $('publicNotifications'); if (notices) notices.after(container); else home.append(container);
  const footer = el('footer', 'public-access-footer');
  const access = el('a', '', 'Officer Access'); access.href = '/officer-access';
  footer.append(access); home.append(footer);
  try {
    const { data } = await loadContent();
    if (fields.some(([key]) => text(data[key]))) { renderPublic(container, data); container.hidden = false; }
  } catch { /* Hide the optional public section when content is unavailable. */ }
}
export async function renderAboutEditor() {
  if ($('appLayout')?.hidden || $('pagetitle')?.textContent !== 'About Us') return;
  const container = $('otherStats'); $('otherTitle').textContent = 'About Us'; $('otherText').hidden = true;
  const form = el('form', 'about-editor');
  const feedback = el('p', 'about-feedback', 'Loading About Us content…'); feedback.setAttribute('role', 'status');
  container.replaceChildren(feedback);
  try {
    const { sb, data } = await loadContent();
    if (!form.isConnected && ($('appLayout')?.hidden || $('pagetitle')?.textContent !== 'About Us')) return;
    const inputs = {};
    fields.forEach(([key, label, fallback, hint]) => {
      const wrap = el('label', 'about-field'); wrap.append(el('span', '', label));
      const multiline = ['who_we_are', 'mission', 'vision', 'what_we_do', 'services', 'impact_stats'].includes(key);
      const input = el(multiline ? 'textarea' : 'input');
      if (multiline) input.rows = 4;
      else if (key === 'email') input.type = 'email';
      else if (key === 'phone') input.type = 'tel';
      input.name = key; input.value = text(data[key]) || fallback; inputs[key] = input; wrap.append(input);
      if (hint) wrap.append(el('small', '', hint));
      form.append(wrap);
    });
    const save = el('button', 'btn primary', 'Save About Us'); save.type = 'submit';
    feedback.textContent = ''; form.append(save, feedback); container.replaceChildren(form);
    form.onsubmit = async event => {
      event.preventDefault(); save.disabled = true; feedback.textContent = 'Saving…'; feedback.classList.remove('error');
      try {
        const changes = Object.fromEntries(fields.map(([key]) => [key, inputs[key].value.trim()]));
        const { data: updated, error } = await sb.from('about_content').update(changes).eq('id', 1).select('id').maybeSingle();
        if (error || !updated) throw error || Error('About Us record could not be updated.');
        feedback.textContent = 'Saved';
      } catch (error) { feedback.textContent = error.message || 'Could not save About Us.'; feedback.classList.add('error'); }
      finally { save.disabled = false; }
    };
  } catch (error) { feedback.textContent = error.message || 'About Us could not be loaded.'; feedback.classList.add('error'); }
}
mountPublic();

