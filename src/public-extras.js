import './public-extras.css';

const el = (tag, cls = '', text = '') => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
const faq = [
  ['How do I register for SHA?', 'Come to our desk at JOOTRH with your National ID and phone, or submit Request Help and we will call you.'],
  ['Can I add my children to SHA?', 'Yes. Bring their birth certificates and we will add them as dependants.'],
  ['What if I do not have a National ID?', 'We also help with ID applications at our desk. Bring your birth certificate.'],
  ['How much do Afyalink services cost?', 'Our guidance is free. Official government charges, where they apply, will be explained before you pay.'],
  ['Where are you located?', 'JOOTRH, Jaramogi Oginga Odinga Teaching and Referral Hospital, Kisumu. We operate 24/7.'],
  ['Can you help me on phone?', 'Yes. Call 0743162843 or 0712691911, or tap the WhatsApp button.'],
];
const path = location.pathname.replace(/\/+$/, '') || '/';
if (path === '/privacy') {
  document.title = 'Privacy Policy | Afyalink';
  const page = el('main', 'privacy-page');
  const logo = el('a', 'privacy-logo'); logo.href = '/'; const image = el('img'); image.src = '/afyalink-logo.png'; image.alt = 'Afyalink Home'; logo.append(image);
  page.append(logo, el('h1', '', 'Privacy Policy'),
    el('p', '', 'Afyalink collects name, phone number, and service requested only to contact you and provide assistance. We do not sell your information. Your details are only seen by authorised Afyalink officers. To request deletion of your details, call 0743162843 or email contact@afyalinks.org.'));
  const contacts = el('div', 'privacy-contacts'); const phone = el('a', '', '0743162843'); phone.href = 'tel:0743162843';
  const email = el('a', '', 'contact@afyalinks.org'); email.href = 'mailto:contact@afyalinks.org';
  const home = el('a', '', 'Home'); home.href = '/'; contacts.append(phone, email, home); page.append(contacts); document.body.append(page);
} else {
  const carry = document.getElementById('whatToCarry');
  if (carry) {
    const section = el('section', 'public-faq'); section.append(el('h2', '', 'Frequently Asked Questions'));
    const entries = [];
    faq.forEach(([question, answer], index) => {
      const row = el('div', 'faq-item'); const button = el('button', 'faq-question', question); button.type = 'button';
      const panel = el('p', 'faq-answer', answer); panel.id = 'faq-answer-' + index; panel.hidden = true;
      button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', panel.id);
      button.onclick = () => { const open = panel.hidden; entries.forEach(([b, p]) => { b.setAttribute('aria-expanded','false'); p.hidden = true; }); panel.hidden = !open; button.setAttribute('aria-expanded', String(open)); };
      entries.push([button, panel]); row.append(button, panel); section.append(row);
    });
    carry.after(section);
  }
  const footer = document.querySelector('.public-access-footer');
  if (footer) { const link = el('a', 'privacy-link', 'Privacy Policy'); link.href = '/privacy'; footer.append(link); }
}
