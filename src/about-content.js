import './about-content.css';
import { setPortalLink } from './portal-links.js';

const fields = [
  ['ngo_name', 'Organisation name', 'Afyalink'],
  ['tagline', 'Tagline', 'Connecting Kenyans to Quality Healthcare'],
  ['who_we_are', 'Who we are', 'Afyalink is a community health support organisation helping Kenyans understand, register for, and benefit from the Social Health Authority (SHA). We walk with citizens step by step, from registration and adding dependants, to checking cover status and resolving hospital and payment challenges.'],
  ['mission', 'Mission', 'To make healthcare access simple for every Kenyan by providing free guidance, digital support, and community outreach on SHA registration and benefits.'],
  ['vision', 'Vision', 'A Kenya where every citizen is covered, informed, and able to access quality healthcare without confusion or delay.'],
  ['what_we_do', 'What we do', 'Our trained officers assist citizens in person and online. We help with SHA registration, updating details, adding dependants, contribution guidance, and following up cases until they are resolved.'],
  ['services', 'Services', 'SHA registration assistance\nAdding and updating dependants\nChecking SHA cover status\nContribution payment guidance\nHospital and claims follow-up\nCommunity health education', 'One service per line'],
  ['impact_stats', 'Impact statistics', '5,000+ | Citizens Assisted\n47 | Counties Reached\n100% | Free Guidance', 'One per line: Number | Label'],
  ['phone', 'Phone', ''],
  ['phone2', 'Phone 2', ''],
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
const serviceGroups = [
  ['Registrar of Persons Services', ['National Identification & Civil Documentation', 'National Identity Cards (IDs) - New Applications & Replacements', 'Birth Certificates - Applications & Processing', 'Temporary ID Cards', 'Other Civil Registration Services']],
  ['Afyalink & Health Insurance Services', ['Social Health Authority (SHA) Support', 'SHA Registration Guidance & Facilitation', 'SHA Contribution Payment Facilitation', 'Health Insurance Enrolment Assistance', 'Insurance Advisory & Benefit Verification', 'Understanding Insurance Requirements']],
  ['Baptismal Cards', ['Application and Processing']],
  ['Other Civil Services', ['General Support and Assistance', 'Document Guidance', 'Registration Support Services']],
];
function posterViewer() {
  const open = el('button', 'about-poster-button'); open.type = 'button'; open.setAttribute('aria-label', 'Open JOOTRH services poster full screen');
  const image = el('img'); image.src = '/about-jootrh.jpg'; image.alt = 'Afyalink services at JOOTRH information poster'; open.append(image);
  open.onclick = () => {
    const dialog = el('dialog', 'about-poster-viewer'); dialog.setAttribute('aria-label', 'JOOTRH services poster');
    const toolbar = el('div', 'about-poster-tools');
    const zoom = el('button', '', 'Zoom in'); zoom.type = 'button';
    const close = el('button', '', 'Close'); close.type = 'button';
    const viewport = el('div', 'about-poster-viewport'); const full = el('img'); full.src = image.src; full.alt = image.alt; viewport.append(full);
    zoom.onclick = () => { const enlarged = viewport.classList.toggle('zoomed'); zoom.textContent = enlarged ? 'Zoom out' : 'Zoom in'; };
    close.onclick = () => dialog.close();
    toolbar.append(zoom, close); dialog.append(toolbar, viewport); document.body.append(dialog);
    dialog.addEventListener('close', () => { dialog.remove(); open.focus(); }, { once: true }); dialog.showModal();
  };
  return open;
}
function renderPublic(container, row) {
  const section = el('section', 'about-public about-poster-layout');
  section.setAttribute('aria-label', 'About Us');
  const brand = el('img', 'about-brand-logo'); brand.src = '/afyalink-logo.png'; brand.alt = 'Afyalink'; section.append(brand, posterViewer());
  const heading = el('header', 'about-services-heading');
  heading.append(el('span', 'about-eyebrow', 'ABOUT US'),
    el('h2', '', 'Afyalink Services Now Available at JOOTRH'),
    el('p', 'about-service-subtitle', 'Convenient One-Stop Service Desk for Healthcare & Civil Registration'),
    el('p', 'about-service-tagline', 'Together for Better Healthcare.'));
  section.append(heading);
  const services = el('div', 'about-service-grid');
  serviceGroups.forEach(([title, entries], index) => {
    const card = el('section', 'about-service-card');
    const head = el('header'); head.append(el('span', 'about-service-number', String(index + 1).padStart(2, '0')), el('h3', '', title));
    const list = el('ul');
    entries.forEach(entry => { const item = el('li'); const tick = el('span', 'about-service-tick', '✓'); tick.setAttribute('aria-hidden', 'true'); item.append(tick, el('span', '', entry)); list.append(item); });
    card.append(head, list); services.append(card);
  });
  section.append(services);
  if (text(row.who_we_are) || text(row.what_we_do) || lines(row.services).length) {
    const who = el('section', 'about-part about-who'); who.append(el('h3', '', 'Who We Are'));
    if (text(row.ngo_name)) who.append(el('strong', 'about-org-name', text(row.ngo_name).replace(/\b(?:Afyalinks|AfyaLink)\b/g, 'Afyalink')));
    if (text(row.tagline)) who.append(el('p', 'about-tagline', text(row.tagline)));
    if (text(row.who_we_are)) who.append(el('p', '', text(row.who_we_are)));
    if (text(row.what_we_do) || lines(row.services).length) {
      const more = el('details', 'about-more'); more.append(el('summary', '', 'More about our work'));
      if (text(row.what_we_do)) more.append(el('h4', '', 'What We Do'), el('p', '', text(row.what_we_do)));
      if (lines(row.services).length) { const list = el('ul'); lines(row.services).forEach(item => list.append(el('li', '', item))); more.append(el('h4', '', 'Our Services'), list); }
      who.append(more);
    }
    section.append(who);
  }
  const cards = el('div', 'about-cards');
  if (text(row.mission)) cards.append(block('Our Mission', text(row.mission), '◎'));
  if (text(row.vision)) cards.append(block('Our Vision', text(row.vision), '◉'));
  if (cards.children.length) section.append(cards);
  const gallery = el('div', 'about-gallery'); gallery.setAttribute('aria-label', 'Afyalink photo gallery');
  ['Register for SHA in Minutes', 'SHA Support, Anytime', 'Check Your SHA Status'].forEach((label, index) => {
    const image = el('img'); image.src = '/afyalinks-' + (index + 1) + '.jpg'; image.alt = 'Afyalink - ' + label; image.loading = 'lazy'; image.decoding = 'async'; gallery.append(image);
  });
  section.append(gallery);
  const station = el('section', 'about-station');
  const pin = el('span', 'about-station-pin'); pin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  const details = el('div', 'about-station-details');
  details.append(el('h3', '', 'Our Current Station'), el('p', 'about-station-name', text(row.location) || 'JOOTRH - Jaramogi Oginga Odinga Teaching and Referral Hospital, Kisumu'),
    el('p', '', 'Visit our officers at ' + (text(row.location) || 'JOOTRH') + ' for free SHA registration and Afyalink support.'));
  const directions = el('a', 'about-directions', 'Get Directions'); const maps = new URL('https://www.google.com/maps/search/');
  maps.searchParams.set('api', '1'); maps.searchParams.set('query', text(row.location) || 'JOOTRH Kisumu');
  setPortalLink(directions, 'Google Maps - Directions', maps.href);
  const stationPhones = el('div', 'about-station-phones');
  [[text(row.phone) || '0743162843', 'Operation Line 1'], [text(row.phone2), 'Operation Line 2']].forEach(([value, label]) => {
    if (!value) return;
    const link = el('a', '', label + ': ' + value); link.href = 'tel:' + value.replace(/[^+\d]/g, ''); stationPhones.append(link);
  });
  station.append(pin, details, directions, stationPhones); section.append(station);
  const stats = lines(row.impact_stats).map(line => { const split = line.indexOf('|'); return split > 0 ? [line.slice(0, split).trim(), line.slice(split + 1).trim()] : null; }).filter(pair => pair && pair[0] && pair[1]);
  if (stats.length) {
    const strip = el('section', 'about-impact'); strip.append(el('h3', '', 'Our Impact')); const grid = el('div', 'about-stat-grid');
    stats.forEach(([number, label]) => { const stat = el('div'); stat.append(el('strong', '', number), el('span', '', label)); grid.append(stat); });
    strip.append(grid); section.append(strip);
  }
  const contact = el('section', 'about-contact-strip');
  const contacts = [['Operating Hours', '24/7', ''], ['Email Us', text(row.email) || 'contact@afyalinks.org', 'mailto:'], ['Operation Line 1', text(row.phone) || '0743162843', 'tel:']];
  if (text(row.phone2)) contacts.push(['Operation Line 2', text(row.phone2), 'tel:']);
  contacts.forEach(([label, value, prefix]) => {
    const item = el('div'); item.append(el('small', '', label));
    const valueNode = el(prefix ? 'a' : 'strong', '', value); if (prefix) valueNode.href = prefix + value;
    item.append(valueNode); contact.append(item);
  });
  const partners = el('section', 'partner-strip'); partners.append(el('h3', '', 'Our Partners'));
  ['JOOTRH','Social Health Authority (SHA)','Registrar of Persons','Civil Registration Services'].forEach(name => partners.append(el('span', '', name))); section.append(partners);
  const footerLogo = el('img', 'brand-contact-logo'); footerLogo.src = '/afyalink-logo.png'; footerLogo.alt = 'Afyalink'; section.append(footerLogo);
  section.append(contact, el('p', 'about-closing', 'Linking You to Better Healthcare and Essential Services'));
  container.replaceChildren(section);
}


async function mountPublic() {
  const home = $('publicHomePanel'); if (!home || $('publicAbout')) return;
  const container = el('div', 'about-public-container'); container.id = 'publicAbout'; container.hidden = true;
  const notices = $('publicNotifications'); if (notices) notices.after(container); else home.append(container);
  const footer = el('footer', 'public-access-footer');
  const access = el('a', '', 'Officer Access'); access.href = '/officer-access';
  const install = el('button', 'install-app', 'Install Afyalink App'); install.type = 'button';
  footer.append(install, access); home.append(footer);
  renderPublic(container, {}); container.hidden = false;
  try {
    const { data } = await loadContent();
    renderPublic(container, data);
  } catch { /* Keep the poster and default contact details available. */ }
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
      else if (key === 'phone' || key === 'phone2') input.type = 'tel';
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
