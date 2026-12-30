import './brand.css';

function logoLink(className = '') {
  const link = document.createElement('a'); link.href = '/'; link.className = 'brand-logo-link ' + className; link.setAttribute('aria-label', 'Afyalink Home');
  const image = document.createElement('img'); image.src = '/afyalink-logo.png'; image.alt = 'Afyalink'; link.append(image); return link;
}
const gate = document.getElementById('loginGate');
if (gate) {
  const header = document.createElement('header'); header.className = 'brand-public-header';
  header.append(logoLink('brand-header-logo')); gate.prepend(header);
}
const identity = document.querySelector('.topbar .headidentity');
if (identity) {
  const mark = identity.querySelector('.headmark');
  if (mark) { const text = mark.nextElementSibling; mark.replaceWith(logoLink('brand-header-logo')); text?.remove(); }
}
const sidebarBrand = document.querySelector('#sidebar .brand');
if (sidebarBrand) sidebarBrand.replaceChildren(logoLink('brand-sidebar-logo'));
const loginBrand = document.querySelector('.login-brand');
if (loginBrand) {
  const mark = loginBrand.querySelector('.headmark');
  if (location.pathname.replace(/\/+$/, '') === '/officer') {
    if (mark) mark.remove(); loginBrand.prepend(logoLink('brand-login-logo')); loginBrand.classList.add('brand-login-identity');
  } else mark?.remove();
}
const access = document.querySelector('.access-card');
if (access) access.prepend(logoLink('brand-login-logo'));
const footer = document.querySelector('.app-footer');
if (footer) footer.prepend(logoLink('brand-footer-logo'));

