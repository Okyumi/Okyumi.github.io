// The category list is also the keyboard and visual order of the paper tabs.
const categories = [
  ['reading', 'Reading notes', 'M3 5q5-2 9 1v14q-4-3-9-1z M12 6q4-3 9-1v14q-5-2-9 1'],
  ['journals', 'Journals', 'M4 3h13v18H4z M7 3v18 M10 9h4 M10 13h4'],
  ['arts', 'Arts & places', 'M3 4h18v16H3z M4 17l5-6 4 4 3-3 4 4 M16 8h1'],
  ['questions', 'Questions', 'M7 8a5 5 0 1 1 8 4q-3 2-3 5 M12 20v1']
];

export function archiveCategoryId(label) {
  return categories.find(category => category[1] === label)[0];
}

export function archiveFolder(posts, esc) {
  const sheets = [];
  const lists = [];
  for (const [id, label, drawing] of categories) {
    const files = posts.filter(post => post.category === label);
    sheets.push(`<a class="archive-sheet" href="#archive-${id}" aria-controls="archive-${id}">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="${drawing}"/></svg>
      <span>${esc(label)}</span><small>${files.length}</small></a>`);
    lists.push(`<section class="archive-files" id="archive-${id}"><h3>${esc(label)}</h3><ul>${files.map(post =>
      `<li><a href="/blog/${post.slug}/"><span>${esc(post.title)}</span><time datetime="${post.date}">${post.date}</time></a></li>`
    ).join('')}</ul></section>`);
  }
  return `<section class="writing-archive" id="archive" aria-label="Writing archive">
    <div class="archive-desk"><a href="#archive-drawer" class="archive-folder" aria-controls="archive-drawer">
      <span class="folder-back"></span><span class="folder-pages"></span><span class="folder-front"><strong>Archive</strong><small>${posts.length} posts</small></span>
    </a><nav class="archive-fan" id="archive-drawer" aria-label="Archive categories">${sheets.join('')}</nav></div>
    ${lists.join('')}
  </section>`;
}
