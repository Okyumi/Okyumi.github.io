// Shared behaviour for every page: the Personal visit pass, keyboard controls and a few small game touches.
// All of it is optional. Every page and link works without JavaScript.
(() => {
  const body = document.body;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const moving = () => !reducedMotion.matches;
  const isEntrance = body.classList.contains('cover-page') || body.classList.contains('detour-page');

  /* Typing, for the small game windows. The whole line is laid out from the start (the part still to come
     is transparent), so the window never changes size while it types, and screen readers get the full line. */
  const typing = new WeakMap();
  const typeInto = (el, line, speed = 24) => {
    window.clearTimeout(typing.get(el));
    if (!moving()) { el.textContent = line; return; }
    const shown = document.createElement('span');
    const rest = document.createElement('span');
    rest.className = 'type-rest';
    el.replaceChildren(shown, rest);
    let i = 0;
    const step = () => {
      if (i > line.length) { el.textContent = line; return; }
      shown.textContent = line.slice(0, i);
      rest.textContent = line.slice(i);
      i++;
      typing.set(el, window.setTimeout(step, speed));
    };
    step();
  };

  /* Visit pass. Research-side Personal links (the cover, the research page) go through the Bayesian detour.
     The second time through the detour hands out a free pass (entrance.js); after that these links go
     straight to /personal/ for the rest of the visit. The pass lives in window.name: this tab only, never
     stored on the device or sent anywhere. ('yumi-personal-yes' is the older pass, from before the free pass.) */
  const hasPass = () => { try { return window.name === 'yumi-personal-free' || window.name === 'yumi-personal-yes'; } catch { return false; } };
  const applyPass = () => {
    if (!hasPass()) return;
    for (const link of $$('a[data-personal-gate]')) link.setAttribute('href', link.dataset.personalDirect);
  };
  applyPass();
  window.addEventListener('pageshow', applyPass);

  /* Keyboard. Each page registers its keys; the Controls window (press ?) lists them. */
  const bindings = [];
  const rows = [];
  const bind = (keys, run) => bindings.push({keys, run});
  const describe = (keys, label) => rows.push({keys, label});
  const isTyping = el => el instanceof HTMLElement && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName)
    || (el.tagName === 'INPUT' && !/^(radio|checkbox|button|submit|reset|range|color|file|image)$/.test(el.type)));
  const scrollsSideways = el => el instanceof HTMLElement && el !== document.body && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible';

  /* Keycaps on the page go down while you hold their key, like the buttons when you press them. */
  const capNames = {' ': 'space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'esc'};
  const held = new Map();
  document.addEventListener('keydown', event => {
    const id = event.code || event.key;
    if (!event.key || !id || held.has(id)) return;
    const name = capNames[event.key] || event.key.toLowerCase();
    const caps = $$('kbd').filter(cap => cap.textContent.trim().toLowerCase() === name);
    held.set(id, caps);
    for (const cap of caps) cap.classList.add('is-down');
  });
  const release = id => { for (const cap of held.get(id) || []) cap.classList.remove('is-down'); held.delete(id); };
  document.addEventListener('keyup', event => release(event.code || event.key));
  window.addEventListener('blur', () => { for (const code of [...held.keys()]) release(code); });

  /* Cover: a title-screen menu. The pixel hand jumps to the word you hover; ↑ / ↓ (or j / k) and Enter work too. */
  const menu = $('.cover-choices');
  if (menu) {
    const items = $$('.cover-link', menu);
    const hand = $('.menu-hand', menu);
    let current = -1;
    const place = () => {
      if (current < 0) return;
      const item = items[current];
      menu.style.setProperty('--hand-y', `${item.offsetTop + item.offsetHeight / 2}px`);
    };
    const select = (index, focus = false) => {
      const firstTime = current < 0;
      current = (index + items.length) % items.length;
      items.forEach((item, i) => item.classList.toggle('is-current', i === current));
      if (firstTime) menu.classList.add('no-glide');
      place();
      if (firstTime) {
        void hand.offsetWidth;
        menu.classList.remove('no-glide');
      }
      menu.classList.add('has-pointer');
      if (focus) items[current].focus();
    };
    items.forEach((item, i) => {
      item.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' || current === i) return;
        // Keys and mouse share one pointer: if a word has keyboard focus, focus follows the mouse too.
        const keyboardFocus = items.includes(document.activeElement);
        select(i);
        if (keyboardFocus) items[i].focus({preventScroll: true});
      });
      item.addEventListener('focus', () => select(i));
    });
    const clearHand = () => {
      current = -1;
      menu.classList.remove('has-pointer');
      items.forEach(item => item.classList.remove('is-current'));
    };
    menu.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch' && !menu.querySelector(':focus-visible')) clearHand();
    });
    menu.addEventListener('focusout', event => {
      if (!menu.contains(event.relatedTarget) && !menu.matches(':hover')) clearHand();
    });
    window.addEventListener('pagehide', clearHand);
    window.addEventListener('resize', place);
    document.fonts?.ready.then(place);
    bind(['ArrowDown', 'j'], event => { event.preventDefault(); select(current < 0 ? 0 : current + 1, true); });
    bind(['ArrowUp', 'k'], event => { event.preventDefault(); select(current < 0 ? items.length - 1 : current - 1, true); });
    bind(['Enter', ' '], event => {
      if (current < 0 || (event.key === 'Enter' && items.includes(document.activeElement))) return;
      event.preventDefault();
      items[current].click();
    });
    describe(['↑', '↓', 'j', 'k'], 'move the pointer');
    describe(['Enter'], 'select');
  }

  /* Personal: step through the entries with j / k; the hand points at the selected one. */
  const cards = $$('.post-card');
  if (cards.length) {
    const step = direction => {
      const active = document.activeElement instanceof Element ? document.activeElement.closest('.post-card') : null;
      let index;
      if (active) index = cards.indexOf(active) + direction;
      else {
        index = cards.findIndex(card => card.getBoundingClientRect().bottom > 96);
        if (index < 0) index = cards.length - 1;
      }
      const card = cards[Math.max(0, Math.min(cards.length - 1, index))];
      $('.card-link', card).focus({preventScroll: true});
      // Centred, or for an entry taller than the screen, its top a little way down: either way with room above
      // it for the line from the post (say windows, below).
      const top = card.getBoundingClientRect().top + window.scrollY;
      const room = 132;
      const spare = window.innerHeight - card.offsetHeight;
      window.scrollTo({top: top - (spare >= 2 * room ? spare / 2 : room), behavior: moving() ? 'smooth' : 'auto'});
    };
    bind(['j'], () => step(1));
    bind(['k'], () => step(-1));
    describe(['j', 'k'], 'next / previous entry');
    describe(['Enter'], 'open the selected entry');
  }

  /* Say windows. Pointing at a word (travel, read, write, played on Personal; the research field on Research),
     a book on Reading, a cover on Games or a post on Writing opens a small game window above it that types a few
     lines about it, with a pixel arrow pointing down at it. Mouse, trackpad and keyboard focus; on touch, a tap on
     a book, a cover or a word that isn't a link. The window is decoration: everything in it is on the page, in
     the word's description or in the post. */
  const words = $$('[data-say]');
  const shelves = $('.book-shelves');
  const covers = $$('.game-tile');
  const postList = $('.post-list');
  if (words.length || shelves || covers.length || postList) {
    const say = document.createElement('div');
    say.className = 'say';
    say.hidden = true;
    say.setAttribute('aria-hidden', 'true');
    say.innerHTML = '<div class="say-box game-window"></div><span class="say-arrow"></span>';
    body.append(say);
    const box = $('.say-box', say);
    let current = null;
    let hideTimer = 0;
    let waiting = 0;

    // Lines typed one after another; the rest of each line is laid out from the start (see typeInto).
    const typeLines = (lines, perTick, tick) => {
      window.clearTimeout(typing.get(box));
      const els = lines.map(line => {
        const el = document.createElement('span');
        el.className = `say-line${line.cls ? ` ${line.cls}` : ''}`;
        if (line.lang) el.lang = line.lang;
        el.textContent = line.text;
        return el;
      });
      box.replaceChildren(...els);
      if (!moving()) return;
      const total = lines.reduce((n, line) => n + line.text.length, 0);
      let i = 0;
      const step = () => {
        let left = i;
        lines.forEach((line, n) => {
          const shown = Math.max(0, Math.min(line.text.length, left));
          left -= line.text.length;
          if (shown === line.text.length) { els[n].textContent = line.text; return; }
          const done = document.createElement('span');
          const rest = document.createElement('span');
          done.textContent = line.text.slice(0, shown);
          rest.className = 'type-rest';
          rest.textContent = line.text.slice(shown);
          els[n].replaceChildren(done, rest);
        });
        if (i >= total) return;
        i += perTick;
        typing.set(box, window.setTimeout(step, tick));
      };
      step();
    };

    // Where the target sits on the page, from its layout box rather than the popped (transformed) one, so the
    // window holds still. A word that wraps onto two lines is pointed at on its first line.
    const spot = el => {
      const rects = el.getClientRects();
      if (rects.length > 1) {
        const r = rects[0];
        return {x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height};
      }
      let x = 0;
      let y = 0;
      for (let node = el; node; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
      return {x, y, width: el.offsetWidth, height: el.offsetHeight};
    };
    const firstLineWidth = el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects()[0]?.width || el.offsetWidth;
    };
    // A post: the window sits just above the entry, lined up with its title. It never covers the entry itself:
    // with no room above it on screen (an entry at the top of the screen, or one being read further down), it
    // stays away (false).
    const placeOverPost = card => {
      const at = spot(card);
      const y = at.y - box.offsetHeight - 2;
      if (y < window.scrollY + 10) return false;
      const titleX = spot($('.card-title', card)).x;
      const left = window.scrollX + 12;
      const right = window.scrollX + document.documentElement.clientWidth - 12;
      const x = Math.max(left, Math.min(titleX - 17, right - box.offsetWidth));
      say.classList.remove('is-below');
      say.style.setProperty('--box-x', `${x}px`);
      say.style.setProperty('--box-y', `${y}px`);
      say.style.setProperty('--arrow-x', `${Math.min(titleX + 26, x + box.offsetWidth - 24)}px`);
      say.style.setProperty('--arrow-y', `${y + box.offsetHeight + 3}px`);
    };
    const place = target => {
      if (target.classList.contains('post-card')) return placeOverPost(target);
      const at = spot(target);
      let center = at.x + at.width / 2;
      if (target.classList.contains('book')) {
        const title = $('.book-title', target);
        center = at.x + title.offsetLeft + Math.min(firstLineWidth(title), title.offsetWidth) / 2;
      }
      const left = window.scrollX + 12;
      const right = window.scrollX + document.documentElement.clientWidth - 12;
      const x = Math.max(left, Math.min(center - 30, right - box.offsetWidth));
      // Covers and books lift when they pop, so the arrow keeps clear of the lifted edge.
      const lift = target.classList.contains('game-tile') ? 9 : target.classList.contains('book') ? 3 : 0;
      const above = at.y - lift - window.scrollY - box.offsetHeight - 18 >= 2; // below only when there is no room on screen
      const arrowY = above ? at.y - lift - 15 : at.y + at.height + lift + 1;
      say.classList.toggle('is-below', !above);
      say.style.setProperty('--arrow-x', `${center}px`);
      say.style.setProperty('--arrow-y', `${arrowY}px`);
      say.style.setProperty('--box-x', `${x}px`);
      say.style.setProperty('--box-y', `${above ? arrowY - 3 - box.offsetHeight : arrowY + 17}px`);
    };

    // What each kind of target says.
    const language = new Intl.DisplayNames(['en'], {type: 'language'});
    const nameOf = code => { try { return language.of(code); } catch { return ''; } };
    const authorsOf = text => text.split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s*[、&;；]\s*/)
      .map(name => name.replace(/\s*\((?:editor|editors|ed\.)\)$/i, '').replace(/主编$/, '').trim())
      .filter(name => name && !/^(various|多位作者)/i.test(name) && !/various contributors/i.test(name));
    let byAuthor = null;
    const shelfIndex = () => {
      byAuthor = new Map();
      for (const book of $$('.book', shelves)) {
        const author = $('.book-author [lang]', book)?.textContent || '';
        const title = $('.book-title', book).textContent;
        for (const name of authorsOf(author)) {
          if (!byAuthor.has(name)) byAuthor.set(name, []);
          if (!byAuthor.get(name).includes(title)) byAuthor.get(name).push(title);
        }
      }
    };
    const bookLines = book => {
      if (!byAuthor) shelfIndex();
      const title = $('.book-title', book);
      const author = $('.book-author', book);
      const year = $('h2', book.closest('.book-year'))?.textContent;
      const category = $('h3', book.closest('.book-category'))?.textContent;
      const lines = [{text: title.textContent, cls: 'say-title', lang: title.lang}];
      const translation = $('.book-translation', book);
      if (translation) lines.push({text: translation.textContent, cls: 'say-sub'});
      if (author) lines.push({text: `by ${author.textContent.trim()}`});
      // The year is the year the book sits under on the list (not proof of when it was read).
      lines.push({text: [category, /^\d{4}$/.test(year) ? year : '', title.lang !== 'en' ? nameOf(title.lang) : ''].filter(Boolean).join(' · '), cls: 'say-meta'});
      const name = authorsOf($('.book-author [lang]', book)?.textContent || '').find(n => (byAuthor.get(n) || []).length > 1);
      if (name) {
        const others = byAuthor.get(name).filter(t => t !== title.textContent);
        const listed = others.slice(0, 3).join(', ') + (others.length > 3 ? ` and ${others.length - 3} more` : '');
        lines.push({text: `Also by ${name}: ${listed}`, cls: 'say-also'});
      }
      return lines;
    };
    // A post says one of its lines, and the next one each time you come back to it (counted in show()).
    const turns = new WeakMap();
    const quoteFor = card => {
      const quotes = JSON.parse(card.dataset.quotes);
      const last = turns.get(card);
      let index = Math.floor(Math.random() * quotes.length);
      if (quotes.length > 1 && index === last) index = (index + 1 + Math.floor(Math.random() * (quotes.length - 1))) % quotes.length;
      turns.set(card, index);
      return `“${quotes[(turns.get(card) || 0) % quotes.length]}”`;
    };
    const linesFor = target => {
      if (target.classList.contains('post-card')) return {kind: 'quote', lines: [{text: quoteFor(target), cls: 'say-quote'}], perTick: 2, tick: 16};
      if (target.classList.contains('book')) return {kind: 'book', lines: bookLines(target), perTick: 3, tick: 16};
      if (target.classList.contains('game-tile')) {
        return {kind: 'game', lines: [{text: target.dataset.name, cls: 'say-title'}, {text: target.dataset.meta, cls: 'say-meta'}], perTick: 2, tick: 16};
      }
      return {kind: 'word', lines: [{text: target.dataset.say}], perTick: 1, tick: 22};
    };

    const show = target => {
      window.clearTimeout(hideTimer);
      if (current === target && !say.hidden) return;
      current?.classList.remove('is-said');
      current = target;
      target.classList.add('is-said');
      const {kind, lines, perTick, tick} = linesFor(target);
      say.dataset.kind = kind;
      say.hidden = false;
      typeLines(lines, perTick, tick); // every line is laid out in full from the first frame, so it can be placed now
      if (place(target) === false) { hideNow(); return; }

      box.style.animation = 'none';
      void box.offsetWidth;
      box.style.animation = '';
    };
    const hideNow = () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(waiting);
      window.clearTimeout(typing.get(box));
      say.hidden = true;
      current?.classList.remove('is-said');
      current = null;
    };
    const hide = () => {
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(hideNow, 140);
    };
    const toggle = target => { if (current === target && !say.hidden) hideNow(); else show(target); };

    for (const word of words) {
      word.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') show(word); });
      word.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && !word.matches(':focus-visible')) hide(); });
      word.addEventListener('focus', () => { if (word.matches(':focus-visible')) show(word); });
      word.addEventListener('blur', hide);
      // A link goes somewhere, so its window just closes. A word that is only a word keeps its window open under
      // the mouse, and opens and closes it with a tap or a key.
      word.addEventListener('click', event => {
        if (word.tagName === 'A') hideNow();
        else if (event.pointerType === 'mouse') show(word);
        else toggle(word);
      });
    }
    // Books and covers: one set of listeners for the whole shelf.
    const hosts = [shelves, covers[0]?.parentElement].filter(Boolean);
    const targetIn = el => el instanceof Element ? el.closest('.book, .game-tile') : null;
    for (const host of hosts) {
      host.addEventListener('pointerover', event => {
        const target = targetIn(event.target);
        if (target && event.pointerType !== 'touch') show(target);
      });
      host.addEventListener('pointerout', event => {
        const target = targetIn(event.target);
        if (target && event.pointerType !== 'touch' && !target.contains(event.relatedTarget) && !target.matches(':focus-visible')) hide();
      });
      host.addEventListener('click', event => {
        const target = targetIn(event.target);
        if (target && (event.pointerType === 'touch' || event.pointerType === '' || !matchMedia('(hover: hover)').matches)) toggle(target);
      });
      host.addEventListener('focusin', event => {
        const target = targetIn(event.target);
        if (target && target.matches(':focus-visible')) show(target);
      });
      host.addEventListener('focusout', event => { if (targetIn(event.target) === current) hide(); });
    }
    // Posts: the window waits for the pointer to settle on an entry, so scrolling past or crossing the list
    // doesn't flash one up on every post. Once one is up, the next comes up quickly. A click goes to the post.
    if (postList) {
      const postIn = el => el instanceof Element ? el.closest('.post-card[data-quotes]') : null;
      const keyFocused = card => !!card.querySelector(':focus-visible');
      postList.addEventListener('pointerover', event => {
        const card = postIn(event.target);
        if (!card || event.pointerType === 'touch') return;
        if (card === current && !say.hidden) { window.clearTimeout(hideTimer); return; }
        window.clearTimeout(waiting);
        waiting = window.setTimeout(() => show(card), say.hidden ? 260 : 90);
      });
      postList.addEventListener('pointerout', event => {
        const card = postIn(event.target);
        if (!card || event.pointerType === 'touch' || card.contains(event.relatedTarget)) return;
        window.clearTimeout(waiting);
        if (card === current && !keyFocused(card)) hide();
      });
      postList.addEventListener('focusin', event => {
        const card = postIn(event.target);
        if (card && event.target.matches(':focus-visible')) { window.clearTimeout(waiting); show(card); }
      });
      postList.addEventListener('focusout', event => { if (postIn(event.target) === current) hide(); });
      postList.addEventListener('click', event => { if (postIn(event.target)) hideNow(); });
      // When a scroll comes to rest (j / k glide to the next post), the window goes back over its post, steps
      // away if there is no room for it any more, or comes up for the post under the pointer or the keyboard.
      const canHover = window.matchMedia('(hover: hover)');
      const wanted = () => {
        const focused = postIn(document.activeElement);
        if (focused && keyFocused(focused)) return focused;
        return canHover.matches ? postList.querySelector('.post-card[data-quotes]:hover') : null;
      };
      let settle = 0;
      window.addEventListener('scroll', () => {
        window.clearTimeout(settle);
        settle = window.setTimeout(() => {
          if (current && !say.hidden) {
            if (current.classList.contains('post-card') && place(current) === false) hideNow();
            return;
          }
          const card = wanted();
          if (card) show(card);
        }, 120);
      }, {passive: true});
    }
    // A tap anywhere else closes a window opened by a tap.
    document.addEventListener('pointerdown', event => {
      if (current && event.pointerType === 'touch' && !current.contains(event.target)) hideNow();
    });
    $('#book-search')?.addEventListener('input', hideNow);
    for (const radio of $$('.theme-chips input')) radio.addEventListener('change', hideNow);
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && current) hideNow(); });
    window.addEventListener('resize', () => { if (current && place(current) === false) hideNow(); });
    window.addEventListener('pagehide', hideNow);
  }

  /* Articles: ← / → for the previous and next post, b to go back, and a reading-progress bar. */
  const previous = $('.post-navigation .previous');
  const next = $('.post-navigation .next');
  if (previous || next) {
    bind(['ArrowLeft'], event => { if (previous && !scrollsSideways(event.target)) previous.click(); });
    bind(['ArrowRight'], event => { if (next && !scrollsSideways(event.target)) next.click(); });
    describe(['←', '→'], 'previous / next post');
  }
  // The menu at the end of an article: the hand follows the mouse and the focus, and ↑ / ↓ move it.
  const postMenu = $('.post-navigation');
  if (postMenu) {
    const options = $$('.menu-option', postMenu);
    let selected = Math.max(0, options.findIndex(option => option.classList.contains('is-current')));
    const select = (index, focus = false) => {
      selected = (index + options.length) % options.length;
      options.forEach((option, i) => option.classList.toggle('is-current', i === selected));
      if (focus) options[selected].focus();
    };
    options.forEach((option, i) => {
      option.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') select(i); });
      option.addEventListener('focus', () => select(i));
    });
    postMenu.addEventListener('keydown', event => {
      if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      select(selected + (event.key === 'ArrowDown' ? 1 : -1), true);
    });
  }
  const back = $('.back-to-blog, .travel-back, .books-back');
  if (back) {
    bind(['b'], () => back.click());
    describe(['b'], back.classList.contains('back-to-blog') ? 'back to the blog' : 'back to writing');
  }
  const progress = $('.reading-progress');
  const article = $('.article-body');
  if (progress && article) {
    let queued = false;
    const update = () => {
      queued = false;
      const box = article.getBoundingClientRect();
      const distance = box.height - window.innerHeight;
      const value = distance > 0 ? -box.top / distance : (box.bottom <= window.innerHeight ? 1 : 0);
      progress.style.setProperty('--progress', Math.min(1, Math.max(0, value)).toFixed(4));
    };
    const queue = () => { if (!queued) { queued = true; window.requestAnimationFrame(update); } };
    progress.hidden = false;
    window.addEventListener('scroll', queue, {passive: true});
    window.addEventListener('resize', queue);
    update();
  }

  /* Travel and reading: j / k jump between the markers on the side track. */
  const track = $('.travel-contents, .book-years');
  if (track) {
    const go = direction => {
      const links = $$('.timeline-link', track).filter(link => !link.hidden);
      if (!links.length) return;
      let index = links.findIndex(link => link.getAttribute('aria-current') === 'true');
      const section = index < 0 ? null : document.getElementById(decodeURIComponent(links[index].hash.slice(1)));
      // Still above the marked section (reading the intro): the first j goes to that section itself.
      const line = track.classList.contains('book-years') ? 140 : window.innerHeight * .28; // same lines as books.js / timeline.js
      const reached = section && section.getBoundingClientRect().top <= line + 2;
      index = index < 0 ? 0 : (direction > 0 && !reached ? index : index + direction);
      if (index >= 0 && index < links.length) links[index].click();
    };
    bind(['j'], () => go(1));
    bind(['k'], () => go(-1));
    describe(['j', 'k'], track.classList.contains('book-years') ? 'next / previous year' : 'next / previous waypoint');
  }
  // Research: the Dino arena's keys work while the game has focus (dino.js handles them).
  if ($('.arena-canvas')) {
    describe(['Space', '↑'], 'jump (click the game first)');
    describe(['↓'], 'duck');
  }

  const search = $('#book-search');
  if (search) {
    bind(['/'], event => {
      if (search.closest('[hidden]')) return;
      event.preventDefault();
      search.focus();
      search.select();
    });
    describe(['/'], 'find a title or author');
    describe(['Esc'], 'clear the search');
  }

  /* Game windows that open from a toggle: the arena's score box (dino.js fills it in) and "How it learns?". */
  for (const toggle of $$('.game-toggle[aria-controls]')) {
    const panel = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!panel) continue;
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
      panel.dispatchEvent(new Event(open ? 'window-open' : 'window-close'));
    });
  }
  // KaTeX (the same version as the blog), loaded the first time "How it learns?" opens. Without it the
  // math stays as TeX.
  const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
  let math = null;
  const loadMath = () => math ||= new Promise(resolve => {
    const css = Object.assign(document.createElement('link'), {rel: 'stylesheet', href: KATEX + 'katex.min.css'});
    const script = Object.assign(document.createElement('script'), {src: KATEX + 'katex.min.js'});
    let waiting = 2;
    const loaded = () => { if (--waiting === 0) resolve(window.katex || null); };
    css.onload = css.onerror = script.onload = script.onerror = loaded;
    window.setTimeout(() => resolve(window.katex || null), 10000);
    document.head.append(css, script);
  });
  const typeset = async panel => {
    if (panel.classList.contains('is-typeset')) return;
    panel.classList.add('is-loading');
    const katex = await Promise.race([loadMath(), new Promise(resolve => window.setTimeout(resolve, 2500, null))]);
    panel.classList.remove('is-loading');
    if (!katex) { loadMath().then(late => late && typeset(panel)); return; }
    for (const el of $$('.tex', panel)) {
      try { katex.render(el.textContent, el, {displayMode: el.classList.contains('is-display'), throwOnError: false}); }
      catch { /* leave this one as TeX */ }
    }
    panel.classList.add('is-typeset');
  };
  const learn = $('.learn-box');
  if (learn) {
    const question = $('.learn-question', learn);
    const choices = $$('.learn-choice', learn);
    let asked = false;
    learn.addEventListener('window-open', () => {
      loadMath();
      if (asked) return;
      asked = true;
      typeInto(question, question.textContent, 30);
    });
    for (const choice of choices) {
      choice.addEventListener('click', () => {
        for (const other of choices) {
          other.setAttribute('aria-pressed', String(other === choice));
          document.getElementById(other.getAttribute('aria-controls')).hidden = other !== choice;
        }
        const answer = document.getElementById(choice.getAttribute('aria-controls'));
        const line = $('[data-type]', answer);
        if (line) typeInto(line, line.textContent, 18);
        else typeset(answer);
      });
    }
  }

  /* Game over: infinite continues. */
  const continues = $('.continue-count');
  if (continues) {
    continues.closest('.continue').hidden = false;
    let left = Number(continues.textContent) || 9;
    const timer = window.setInterval(() => {
      left -= 1;
      if (left >= 0) {
        continues.textContent = String(left);
        return;
      }
      window.clearInterval(timer);
      continues.textContent = '∞';
      continues.classList.add('is-infinite');
    }, 1000);
    const respawn = $('.respawn');
    bind(['Enter', 'r'], event => {
      if (document.activeElement && document.activeElement !== body && event.key === 'Enter') return;
      respawn.click();
    });
    describe(['Enter', 'r'], 'respawn');
  }

  /* Controls window. */
  const pageKeys = rows.length;
  describe(['?'], 'show or hide controls');
  let controls = null;
  const buildControls = () => {
    controls = document.createElement('dialog');
    controls.className = 'window-dialog controls-window';
    controls.setAttribute('aria-labelledby', 'controls-title');
    controls.innerHTML = `<header class="window-header"><h2 class="window-title" id="controls-title">Controls</h2>`
      + `<button class="game-button is-small is-square window-close" type="button" data-icon="close" aria-label="Close"><span class="icon" aria-hidden="true"></span></button></header>`
      + `<dl class="controls-list">${rows.map(row => `<div class="controls-row"><dt>${row.keys.map(key => `<kbd>${key}</kbd>`).join('')}</dt><dd>${row.label}</dd></div>`).join('')}</dl>`
      + `<p class="window-note">Every key is optional. Mouse, touch and Tab work everywhere.</p>`;
    body.append(controls);
    $('.window-close', controls).addEventListener('click', () => controls.close());
    let pressedOutside = false;
    const outside = event => {
      if (event.target !== controls) return false;
      const box = controls.getBoundingClientRect();
      return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    controls.addEventListener('pointerdown', event => { pressedOutside = outside(event); });
    controls.addEventListener('click', event => {
      if (pressedOutside && outside(event)) controls.close();
      pressedOutside = false;
    });
  };
  const toggleControls = () => {
    if (!controls) buildControls();
    if (controls.open) controls.close();
    else controls.showModal();
  };
  if (!isEntrance && pageKeys) {
    const hud = document.createElement('button');
    hud.type = 'button';
    hud.className = 'game-button is-small controls-hud';
    hud.innerHTML = 'controls <kbd aria-hidden="true">?</kbd>';
    hud.setAttribute('aria-label', 'Keyboard controls');
    hud.addEventListener('click', toggleControls);
    body.append(hud);
  }
  window.addEventListener('pagehide', () => { if (controls?.open) controls.close(); });

  /* One hidden cheat code. */
  const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let entered = 0;
  // Returns true when the key belongs to a code in progress, so ← / → and b don't also navigate.
  const trackCode = key => {
    const before = entered;
    if (key === CODE[before]) {
      entered = before + 1;
      if (entered === CODE.length) {
        entered = 0;
        cheat();
        return true;
      }
      return before >= 4;
    }
    entered = key === 'ArrowUp' ? (before === 2 ? 2 : 1) : 0;
    return false;
  };
  const bell = (() => {
    const points = Array.from({length: 41}, (_, i) => {
      const t = i / 40 * 6 - 3;
      return `${(6 + i / 40 * 24).toFixed(2)} ${(25 - 15 * Math.exp(-t * t / 2)).toFixed(2)}`;
    });
    const line = `M${points.join(' L')}`;
    return `<svg viewBox="0 0 36 36" width="36" height="36" focusable="false"><path d="${line} L30 25 L6 25 Z" fill="currentColor" opacity=".14"/><path d="${line}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  })();
  const confetti = origin => {
    const box = origin.getBoundingClientRect();
    const colors = ['#284ed1', '#20201e', '#7d8fd4', '#19399f'];
    for (let i = 0; i < 30; i++) {
      const bit = document.createElement('span');
      bit.className = 'confetti';
      bit.style.background = colors[i % colors.length];
      body.append(bit);
      const x = box.left + 24 + Math.random() * Math.max(40, box.width - 48);
      const y = box.top + 8;
      const drift = (Math.random() - .5) * 280;
      const rise = 110 + Math.random() * 170;
      const turn = Math.round(Math.random() * 4) * 90;
      bit.animate([
        {transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1},
        {transform: `translate(${x + drift * .6}px, ${y - rise}px) rotate(${turn}deg)`, opacity: 1, offset: .45},
        {transform: `translate(${x + drift}px, ${y - rise + 240}px) rotate(${turn * 2}deg)`, opacity: 0}
      ], {duration: 1100 + Math.random() * 600, easing: 'cubic-bezier(.2, .7, .4, 1)'}).onfinish = () => bit.remove();
    }
  };
  let toastTimer = 0;
  const cheat = () => {
    $('.toast')?.remove();
    window.clearTimeout(toastTimer);
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    body.append(toast);
    toast.innerHTML = `<span class="toast-avatar" aria-hidden="true">${bell}</span><div><p class="toast-title">cheat code accepted</p><p>Posterior on ‘you play games’ → <b>0.50</b></p></div>`;
    const value = $('b', toast);
    const start = performance.now();
    const duration = moving() ? 1200 : 0;
    const count = now => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      value.textContent = (0.5 + 0.49 * (1 - (1 - t) ** 3)).toFixed(2);
      if (t < 1) window.requestAnimationFrame(count);
    };
    window.requestAnimationFrame(count);
    if (moving()) confetti(toast);
    toastTimer = window.setTimeout(() => {
      if (!moving()) { toast.remove(); return; }
      toast.classList.add('is-leaving');
      toast.addEventListener('animationend', () => toast.remove(), {once: true});
    }, 5200);
  };

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (isTyping(event.target)) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (trackCode(key)) return;
    const openDialog = $('dialog[open]');
    if (key === '?') {
      if (openDialog && openDialog !== controls) return;
      event.preventDefault();
      toggleControls();
      return;
    }
    if (openDialog) return;
    const binding = bindings.find(({keys}) => keys.includes(key));
    if (binding) binding.run(event);
  });
})();

{
  const tabs = document.querySelector('.personal-tabs');
  if (tabs && document.documentElement.dataset.d) {
    const picker = document.createElement('div');
    picker.className = 'theme-picker';
    picker.setAttribute('role', 'group');
    const toggle = document.createElement('button');
    toggle.className = 'theme-toggle';
    toggle.type = 'button';
    toggle.innerHTML = '<span aria-hidden="true"><i></i><i></i><i></i></span>Theme';
    toggle.setAttribute('aria-expanded','false');
    const dock = document.createElement('div');
    dock.className = 'theme-dock';
    dock.append(toggle,picker);
    function expand(open) {
      picker.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }
    expand(false);
    toggle.onclick = () => expand(picker.hidden);
    document.addEventListener('click', e => { if (!dock.contains(e.target)) expand(false); });
    dock.addEventListener('keydown', e => {
      if (e.key === 'Escape') { expand(false); toggle.focus(); e.stopPropagation(); }
    });
    dock.addEventListener('focusout', e => { if (!dock.contains(e.relatedTarget)) expand(false); });
    picker.setAttribute('aria-label', 'Color theme');
    const samples = document.createElement('aside');
    samples.className = 'theme-samples';
    samples.innerHTML = '<span>Try a theme</span>';
    let savedTheme = document.documentElement.dataset.d;
    function apply(key) {
      savedTheme = key;
      for (const b of samples.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === key));
      document.documentElement.dataset.d = key;
      for (const b of picker.children) b.setAttribute('aria-pressed', String(b.value === key));
      toggle.setAttribute("aria-label", "Theme: " + picker.querySelector("[aria-pressed=true]").textContent + ". Change theme");
      document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor;
    }
    for (const [key,label] of Object.entries({paper:'Warm White',blue:'Deep Blue',mint:'Mint'})) {
      const button = document.createElement('button');
      button.type = 'button';
      button.value = key;
      button.textContent = label;
      button.onclick = () => {
        apply(key);
        toggle.focus({preventScroll:true}); expand(false);
        try { localStorage.setItem('yumi-theme', key); } catch {}
      };
      picker.append(button);
      const swatch = button.cloneNode(true);
      swatch.onpointerenter = e => {
        if (e.pointerType === 'mouse') document.documentElement.dataset.d = key;
      };
      swatch.onpointerleave = () => document.documentElement.dataset.d = savedTheme;
      swatch.onclick = () => {
        apply(key);
        try { localStorage.setItem('yumi-theme', key); } catch {}
      };
      samples.append(swatch);
    }
    const intro = document.querySelector('.personal-page .personal-intro');
    if (intro) {
      const row = document.createElement('div');
      row.className = 'writing-top';
      intro.before(row);
      row.append(intro,samples);
    }
    document.body.append(dock);
    apply(document.documentElement.dataset.d);
  }
}
