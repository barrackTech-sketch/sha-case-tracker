import './public-extras.css';
import { publicContact, publicServices, publicDisclaimer } from './public-config.js';

const el = (tag, cls = '', text = '') => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
const path = location.pathname.replace(/\/+$/, '') || '/';
const pageTitles = { '/about': 'About Us', '/privacy': 'Privacy Policy', '/terms': 'Terms of Service', '/faq': 'Frequently Asked Questions' };
const faq = [
  ['Is Afyalink free?', 'Our guidance is free. Official government charges, where they apply, will be explained before you pay.'],
  ['How long does SHA activation take?', 'Processing time depends on SHA systems and the information provided. We can help you follow up, but the final timeline is set by SHA.'],
  ['What do I need for ID replacement?', 'Bring a police abstract and a copy of your lost ID if available. Any official payment will be explained at the desk.'],
  ['How do I track my case?', 'Use your case reference number or the phone number submitted with your case on the Track My Case page.'],
  ['What is a temporary ID?', 'A temporary ID is a document issued while a National ID application or replacement is being processed. Ask the relevant government office about eligibility and collection.'],
];

function pageShell(title, intro) {
  document.title = `${title} | Afyalink`;
  const main = el('main', 'trust-page');
  const top = el('header', 'trust-page-header');
  const logo = el('a', 'trust-logo'); logo.href = '/'; const image = el('img'); image.src = '/afyalink-logo.png'; image.alt = 'Afyalink home'; logo.append(image);
  const brand = el('span', 'trust-eyebrow', 'AFYALINK · VERIFY · CONNECT · PLACE');
  const language = el('div', 'trust-language');
  const langButtons = ['EN', 'SW'].map(code => { const button = el('button', '', code); button.type = 'button'; button.setAttribute('aria-pressed', String(code === 'EN')); button.onclick = () => { const sw = code === 'SW'; try { localStorage.setItem('afyalink-language', sw ? 'sw' : 'en'); } catch {} document.documentElement.lang = sw ? 'sw' : 'en'; const map = { 'About Us': 'Kuhusu Sisi', 'Privacy Policy': 'Sera ya Faragha', 'Terms of Service': 'Masharti ya Huduma', 'Frequently Asked Questions': 'Maswali Yanayoulizwa Mara kwa Mara', 'Who Afyalink Is': 'Afyalink ni Nani', 'Services Offered': 'Huduma Zinazotolewa', 'Working Hours': 'Saa za Kazi', 'Contact Afyalink': 'Wasiliana na Afyalink', 'Using Afyalink support': 'Kutumia Msaada wa Afyalink', 'Government processing': 'Uchakataji wa Serikali', 'No guaranteed approval': 'Hakuna Dhamana ya Kuidhinishwa', 'AFYALINK · VERIFY · CONNECT · PLACE': 'AFYALINK · THIBITISHA · UNGANISHA · WEKA', 'Citizen support for SHA and government services at JOOTRH, Kisumu.': 'Msaada kwa wananchi wa huduma za SHA na serikali JOOTRH, Kisumu.', 'Clear information about Afyalink and the support we provide.': 'Maelezo wazi kuhusu Afyalink na msaada tunaotoa.' }; main.querySelectorAll('h1,h2,.trust-intro,.trust-eyebrow').forEach(node => { const base = node.dataset.en || node.textContent; node.dataset.en = base; node.textContent = sw ? (map[base] || base) : base; }); langButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button))); }; return button; });
  language.append(...langButtons); top.append(logo, brand, language);
  main.append(top, el('h1', '', title), el('p', 'trust-intro', intro));
  try { if (localStorage.getItem('afyalink-language') === 'sw') langButtons[1].click(); } catch {}
  return main;
}
function addFooterLinks() {
  const footer = document.querySelector('.public-access-footer');
  if (!footer || footer.querySelector('.trust-footer-links')) return;
  const links = el('nav', 'trust-footer-links'); links.setAttribute('aria-label', 'Public information');
  [['About', '/about'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['FAQ', '/faq'], ['Track My Case', '/#public-case-tracking']].forEach(([label, href]) => { const a = el('a', '', label); a.href = href; links.append(a); });
  const disclaimer = el('p', 'trust-disclaimer', publicDisclaimer);
  footer.prepend(el('small', 'trust-copyright', '© 2027 Afyalink. All rights reserved.'), links, disclaimer);
}
function renderStandalone() {
  const title = pageTitles[path]; if (!title) return;
  document.documentElement.classList.add('trust-route');
  const main = pageShell(title, path === '/about' ? 'Citizen support for SHA and government services at JOOTRH, Kisumu.' : 'Clear information about Afyalink and the support we provide.');
  const content = el('div', 'trust-content');
  if (path === '/about') {
    content.append(el('h2', '', 'Who Afyalink Is'), el('p', '', 'Afyalink is a citizen support service helping people understand and access SHA and government services. We guide citizens through common service steps and help them connect with the right offices.'));
    content.append(el('h2', '', 'Services Offered'));
    const services = el('ul', 'trust-service-grid'); publicServices.forEach(service => services.append(el('li', '', service))); content.append(services);
    content.append(el('h2', '', 'Working Hours'), el('p', '', publicContact.workingHours));
    const contact = el('section', 'trust-contact'); contact.append(el('h2', '', 'Contact Afyalink'));
    const phone = el('a', '', publicContact.phone); phone.href = `tel:${publicContact.phone.replace(/[^+\d]/g, '')}`;
    const wa = el('a', '', 'WhatsApp Afyalink'); wa.href = `https://wa.me/${publicContact.whatsapp}?text=Hello%20Afyalink%2C%20I%20need%20help`; wa.target = '_blank'; wa.rel = 'noopener noreferrer';
    const email = el('a', '', publicContact.email); email.href = `mailto:${publicContact.email}`;
    contact.append(el('p', '', 'Phone'), phone, el('p', '', 'WhatsApp'), wa, el('p', '', 'Email'), email, el('p', '', 'Location'), el('span', '', publicContact.location)); content.append(contact);
    content.append(el('p', 'trust-disclaimer trust-page-disclaimer', publicDisclaimer));
  } else if (path === '/privacy') {
    content.append(el('p', '', 'Afyalink collects your name, phone number, county, and case details when you request assistance or submit a support case. We use this information to contact you, understand your request, and provide or follow up on the help you asked for.'));
    content.append(el('p', '', 'We do not sell your personal data. Case details are available only to authorised Afyalink officers who need them to handle your request. We keep information for as long as needed to provide support, maintain service records, and meet applicable legal requirements, then securely delete or anonymise it when it is no longer needed.'));
    content.append(el('p', '', 'You may request access, correction, or deletion of your information by calling ' + publicContact.phone + ' or emailing ' + publicContact.email + '. We handle personal information in line with the Kenya Data Protection Act, 2019.'));
    const contact = el('p', 'trust-contact-line'); const call = el('a', '', publicContact.phone); call.href = `tel:${publicContact.phone}`; const mail = el('a', '', publicContact.email); mail.href = `mailto:${publicContact.email}`; contact.append(call, document.createTextNode(' · '), mail); content.append(contact);
  } else if (path === '/terms') {
    content.append(el('h2', '', 'Using Afyalink support'), el('p', '', 'Please provide correct and complete information when asking for help. We use the details you provide to understand your request and contact you about it.'));
    content.append(el('h2', '', 'Government processing'), el('p', '', 'Timelines depend on SHA and the relevant government offices, their systems, and the documents provided. Afyalink can guide you and help with follow-up, but we do not control those offices or their decisions.'));
    content.append(el('h2', '', 'No guaranteed approval'), el('p', '', 'Afyalink does not guarantee approval, registration, activation, payment, or any other outcome. Final decisions are made by the relevant authority. Official charges, where applicable, should be explained before you pay.'));
    content.append(el('p', 'trust-disclaimer trust-page-disclaimer', publicDisclaimer));
  } else {
    const list = el('div', 'trust-faq');
    faq.forEach(([question, answer], index) => { const item = el('section', 'trust-faq-item'); const button = el('button', 'trust-faq-question', question); button.type = 'button'; button.setAttribute('aria-expanded', 'false'); const response = el('p', 'trust-faq-answer', answer); response.hidden = true; button.onclick = () => { const opening = response.hidden; list.querySelectorAll('.trust-faq-answer').forEach(panel => { panel.hidden = true; }); list.querySelectorAll('.trust-faq-question').forEach(control => control.setAttribute('aria-expanded', 'false')); response.hidden = !opening; button.setAttribute('aria-expanded', String(opening)); }; item.append(button, response); list.append(item); });
    content.append(list);
  }
  const nav = el('nav', 'trust-page-actions'); [['Home', '/'], ['About', '/about'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['FAQ', '/faq']].filter(([label, href]) => href !== path).forEach(([label, href]) => { const a = el('a', 'btn', label); a.href = href; nav.append(a); });
  main.append(content, nav); document.body.append(main);
}

if (path === '/') {
  const observer = new MutationObserver(() => addFooterLinks());
  observer.observe(document.body, { childList: true, subtree: true });
  addFooterLinks();
} else renderStandalone();

// Preserve the existing home-page FAQ accordion and add its footer links when its async footer appears.
if (path === '/') {
  const carry = document.getElementById('whatToCarry');
  if (carry && !document.querySelector('.public-faq')) {
    const section = el('section', 'public-faq'); section.append(el('h2', '', 'Frequently Asked Questions'));
    faq.forEach(([question, answer], index) => {
      const row = el('div', 'faq-item'); const button = el('button', 'faq-question', question); button.type = 'button';
      const panel = el('p', 'faq-answer', answer); panel.id = 'faq-answer-' + index; panel.hidden = true;
      button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', panel.id);
      button.onclick = () => { const opening = panel.hidden; section.querySelectorAll('.faq-answer').forEach(p => { p.hidden = true; }); section.querySelectorAll('.faq-question').forEach(b => b.setAttribute('aria-expanded', 'false')); panel.hidden = !opening; button.setAttribute('aria-expanded', String(opening)); };
      row.append(button, panel); section.append(row);
    });
    carry.after(section);
  }
}
