let mediaModule;
document.querySelector('[data-page="media"]')?.addEventListener('click', async event => {
  event.preventDefault();
  try {
    mediaModule ||= import('./media.js');
    const module = await mediaModule;
    await module.openMediaPage();
  } catch (error) {
    const notice = document.getElementById('dashboardError');
    if (notice) {
      notice.textContent = error.message || 'Media could not be opened.';
      notice.hidden = false;
    }
  }
});
