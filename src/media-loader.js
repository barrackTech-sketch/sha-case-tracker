let mediaModule;
document.querySelector('[data-page="media"]')?.addEventListener('click', async event => {
  event.preventDefault();
  // The dashboard's generic onclick handler also matches this nav item and
  // resets the pane to its generic "other" view. Claim the click first so
  // Media can own the page switch and render its form/feed.
  event.stopImmediatePropagation();
  try {
    mediaModule ||= import('./media.js');
    const module = await mediaModule;
    await module.openMediaPage();
  } catch (error) {
    const view = document.getElementById('otherView');
    const title = document.getElementById('otherTitle');
    const content = document.getElementById('otherStats');
    document.getElementById('dashboardView').hidden = true;
    document.getElementById('caseView').hidden = true;
    document.getElementById('otherView').hidden = false;
    document.getElementById('metrics').hidden = true;
    document.getElementById('pagetitle').textContent = 'Media';
    if (title) title.textContent = 'Media';
    if (content) content.innerHTML = '';
    const notice = document.createElement('div');
    notice.className = 'media-error';
    notice.textContent = error.message || 'Media could not be opened.';
    if (view && content) content.append(notice);
  }
}, { capture: true });
