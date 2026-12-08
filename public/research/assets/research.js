const bib = {
  reward: `@article{dong2026minimal,
  title = {Minimal Ingredients for Reward Assignment from Expert Demonstrations},
  author = {Dong, Zixuan and Omori, Yumi and Ross, Keith W.},
  journal = {Reinforcement Learning Journal},
  volume = {7},
  year = {2026},
  url = {https://rlj.org/papers/dong2026minimal}
}`,
  continual: `@inproceedings{omori2026decomposed,
  title = {Decomposed Contrastive Critics for Continual Reinforcement Learning},
  author = {Omori, Yumi and Dong, Zixuan and Nepal, Aadim and Timsina, Ashok and Ross, Keith W.},
  booktitle = {Continual Reinforcement Learning Workshop at RLC},
  year = {2026},
  url = {https://openreview.net/forum?id=65n0NStQUi}
}`,
  offline: `@misc{omori2025should,
  title = {Should We Ever Prefer {Decision Transformer} for Offline Reinforcement Learning?},
  author = {Omori, Yumi and Dong, Zixuan and Ross, Keith},
  year = {2025},
  eprint = {2507.10174},
  archivePrefix = {arXiv},
  primaryClass = {cs.AI},
  url = {https://arxiv.org/abs/2507.10174}
}`
};
const dialog = document.querySelector('dialog');
const detail = document.getElementById('detail');
const title = document.getElementById('detail-heading');
const copy = document.getElementById('copy');
function openEntry(entry) {
  const figure = entry.querySelector('.figure');
  title.textContent = entry.querySelector('h3').textContent;
  const info = entry.querySelector('template').content.cloneNode(true);
  const meta = info.querySelector('.meta');
  const authors = info.querySelector('.authors');
  const note = document.createElement('p');
  note.className = 'equal';
  note.textContent = '* Equal contribution';
  const caption = document.createElement('p');
  caption.textContent = figure.dataset.caption;
  const full = figure.querySelector('img').cloneNode();
  if (full.dataset.full) full.src = full.dataset.full;
  copy.hidden = true;
  copy.textContent = 'Copy BibTeX';
  detail.replaceChildren(authors, ...(authors.textContent.includes('*') ? [note] : []), meta, info.querySelector('.finding'), full, caption);
  const bibButton = meta.querySelector('[data-bib]');
  if (bibButton) {
    const pre = document.createElement('pre');
    pre.hidden = true;
    pre.id = 'reference';
    pre.textContent = bib[bibButton.dataset.bib];
    detail.append(pre);
    bibButton.setAttribute('aria-controls', 'reference');
    bibButton.setAttribute('aria-expanded', 'false');
    bibButton.addEventListener('click', () => {
      pre.hidden = !pre.hidden;
      copy.hidden = pre.hidden;
      copy.textContent = 'Copy BibTeX';
      bibButton.setAttribute('aria-expanded', String(!pre.hidden));
      if (!pre.hidden) copy.scrollIntoView({block:'nearest'});
    });
  }
  dialog.showModal();
  dialog.scrollTop = 0;
}
document.querySelectorAll('.show,.figure').forEach(el =>
  el.addEventListener('click', () => openEntry(el.closest('article')))
);
document.querySelectorAll('[data-cite]').forEach(button => {
  button.addEventListener('click', () => {
    title.textContent = 'BibTeX';
    const pre = document.createElement('pre');
    pre.textContent = bib[button.dataset.cite];
    detail.replaceChildren(pre);
    copy.hidden = false;
    copy.textContent = 'Copy BibTeX';
    dialog.showModal();
    dialog.scrollTop = 0;
  });
});
document.querySelector('.close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
copy.addEventListener('click',async()=>{
  try {
    await navigator.clipboard.writeText(detail.querySelector('pre').textContent);
    copy.textContent = 'Copied';
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(detail.querySelector('pre'));
    copy.textContent = 'Text selected. Press Ctrl+C or ⌘C to copy.';
  }
});
if (['yumi-personal-free','yumi-personal-yes'].includes(window.name)) {
  document.getElementById('personal').href='https://okyumi.github.io/personal/';
}
