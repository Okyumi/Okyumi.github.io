(() => {
  const archive = document.querySelector('.writing-archive');
  if (!archive) return;
  const folder = archive.querySelector('.archive-folder');
  const drawer = archive.querySelector('.archive-fan');
  const sheets = [...drawer.querySelectorAll('.archive-sheet')];
  const panels = [...archive.querySelectorAll('.archive-files')];
  let pinned = false;
  function openDrawer(open) {
    folder.setAttribute('aria-expanded', String(open));
    archive.classList.toggle('is-open', open);
    drawer.inert = !open;
    if (!open) {
      pinned = false;
      panels.forEach(panel => panel.hidden = true);
      sheets.forEach(sheet => sheet.removeAttribute('aria-current'));
    }
  }
  function select(sheet) {
    openDrawer(true);
    pinned = true;
    sheets.forEach(item => item === sheet ? item.setAttribute('aria-current','true') : item.removeAttribute('aria-current'));
    panels.forEach(panel => panel.hidden = '#' + panel.id !== sheet.hash);
  }
  function fromHash() {
    const match = sheets.find(sheet => sheet.hash === location.hash);
    if (match) select(match);
    else if (location.hash === '#archive' || location.hash === '#archive-drawer') openDrawer(true);
  }
  archive.classList.add('interactive');
  openDrawer(false);
  fromHash();
  window.addEventListener('hashchange', fromHash);
  folder.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') openDrawer(true); });
  archive.addEventListener('pointerleave', () => {
    if (!pinned && !archive.contains(document.activeElement)) openDrawer(false);
  });
  folder.addEventListener('click', event => {
    event.preventDefault();
    const open = !pinned;
    openDrawer(open);
    pinned = open;
  });
  folder.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); folder.click(); } });
  sheets.forEach(sheet => sheet.addEventListener('click', e => {
    e.preventDefault();
    select(sheet);
    history.replaceState(null, '', sheet.hash);
  }));
  archive.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      openDrawer(false);
      folder.focus();
    }
  });
})();
