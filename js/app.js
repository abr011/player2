/**
 * app.js — Main application for Czech audiobook player PWA
 *
 * Wires together: DEMO_BOOKS (data), AudioPlayer (engine), DOM (views).
 * Stack-based navigation, event-driven UI updates, localStorage persistence.
 */

import { AudioPlayer } from './player.js';
import { DEMO_BOOKS } from './data.js';

// ── State ────────────────────────────────────────────────────────────────────

const books = DEMO_BOOKS;
const bookIndex = new Map(books.map(b => [b.id, b]));
const genres = [...new Set(books.map(b => b.genre))].sort();

let favorites = new Set();
let positions = {}; // { bookId: { chapter, position, updatedAt } }
let currentTab = 'favorites';
let activeGenre = null;
let searchQuery = '';
let viewStack = ['library'];
let currentBookId = null;

const player = new AudioPlayer();

// ── Persistence ──────────────────────────────────────────────────────────────

function loadState() {
  try {
    const f = localStorage.getItem('player2-favorites');
    if (f) favorites = new Set(JSON.parse(f));
  } catch { /* ignore */ }
  try {
    const p = localStorage.getItem('player2-positions');
    if (p) positions = JSON.parse(p);
  } catch { /* ignore */ }
}

function saveFavorites() {
  localStorage.setItem('player2-favorites', JSON.stringify([...favorites]));
}

function savePositions() {
  localStorage.setItem('player2-positions', JSON.stringify(positions));
}

function savePosition() {
  if (!player.book) return;
  positions[player.book.id] = {
    chapter: player.chapterIndex,
    position: player.getCurrentTime(),
    updatedAt: Date.now(),
  };
  savePositions();
}

// ── DOM refs ─────────────────────────────────────────────────────────────────

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const dom = {
  views: {
    library: $('#view-library'),
    detail: $('#view-detail'),
    player: $('#view-player'),
  },
  // Library
  bookGrid: $('#book-grid'),
  favCount: $('#fav-count'),
  filterToggle: $('#filter-toggle'),
  filterPanel: $('#filter-panel'),
  searchInput: $('#search-input'),
  genreFilters: $('#genre-filters'),
  // Detail
  detailBack: $('#detail-back'),
  detailHeaderTitle: $('#detail-header-title'),
  detailCover: $('#detail-cover'),
  detailTitle: $('#detail-title'),
  detailAuthor: $('#detail-author'),
  detailNarrator: $('#detail-narrator'),
  detailTags: $('#detail-tags'),
  detailDuration: $('#detail-duration'),
  detailSeries: $('#detail-series'),
  detailPlay: $('#detail-play'),
  detailFav: $('#detail-fav'),
  detailDescription: $('#detail-description'),
  detailChapters: $('#detail-chapters'),
  // Player
  playerBack: $('#player-back'),
  playerCover: $('#player-cover-img'),
  playerTitle: $('#player-title'),
  playerAuthor: $('#player-author'),
  playerNarrator: $('#player-narrator'),
  playerChapter: $('#player-chapter'),
  playerElapsed: $('#player-elapsed'),
  playerRemaining: $('#player-remaining'),
  btnSleep: $('#btn-sleep'),
  btnSkipBack: $('#btn-skip-back'),
  btnPlay: $('#btn-play'),
  btnSkipFwd: $('#btn-skip-fwd'),
  btnSpeed: $('#btn-speed'),
  bookProgressFill: $('#book-progress-fill'),
  bookElapsed: $('#book-elapsed'),
  bookTotal: $('#book-total'),
  sleepModal: $('#sleep-modal'),
  // Now playing bar
  npBar: $('#now-playing-bar'),
  npCover: $('#np-cover'),
  npTitle: $('#np-title'),
  npChapter: $('#np-chapter'),
  npPlayBtn: $('#np-play-btn'),
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function formatTime(s) {
  if (!s || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function formatHMS(s) {
  if (!s || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatDurationLabel(s) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

function getBookProgress(book) {
  const pos = positions[book.id];
  if (!pos) return 0;
  let cum = 0;
  for (let i = 0; i < pos.chapter && i < book.chapters.length; i++) {
    cum += book.chapters[i].duration;
  }
  const abs = cum + pos.position;
  return book.duration > 0 ? abs / book.duration : 0;
}

// ── Navigation ───────────────────────────────────────────────────────────────

const _scrollPositions = {};

function navigateToView(view) {
  const current = viewStack[viewStack.length - 1];
  if (current === view) return;

  _scrollPositions[current] = window.scrollY;
  dom.views[current].classList.remove('active');
  dom.views[view].classList.add('active');
  viewStack.push(view);
  window.scrollTo(0, 0);

  if (viewStack.length > 1) {
    history.pushState(null, '', '');
  }

  updateNowPlayingBar();
}

function goBack() {
  if (viewStack.length <= 1) return;

  const current = viewStack.pop();
  dom.views[current].classList.remove('active');

  const prev = viewStack[viewStack.length - 1];
  dom.views[prev].classList.add('active');

  const savedScroll = _scrollPositions[prev] || 0;
  requestAnimationFrame(() => window.scrollTo(0, savedScroll));

  updateNowPlayingBar();
}

// ── Library rendering ────────────────────────────────────────────────────────

function getFilteredBooks() {
  let list = books;

  if (currentTab === 'favorites') {
    list = list.filter(b => favorites.has(b.id));
  }

  if (activeGenre) {
    list = list.filter(b => b.genre === activeGenre);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(b =>
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.narrator.toLowerCase().includes(q)
    );
  }

  return list;
}

function renderLibrary() {
  const filtered = getFilteredBooks();

  dom.favCount.textContent = favorites.size > 0 ? `(${favorites.size})` : '';

  $$('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === currentTab);
  });

  if (filtered.length === 0) {
    dom.bookGrid.textContent = '';
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = currentTab === 'favorites'
      ? 'Zatím nemáte žádné oblíbené knihy. Přidejte je z karty Všechny.'
      : 'Žádné knihy neodpovídají vašemu hledání.';
    dom.bookGrid.appendChild(empty);
    return;
  }

  dom.bookGrid.textContent = '';
  const frag = document.createDocumentFragment();
  for (const book of filtered) {
    frag.appendChild(createBookCard(book));
  }
  dom.bookGrid.appendChild(frag);
}

function createBookCard(book) {
  const progress = getBookProgress(book);
  const isPlaying = player.book && player.book.id === book.id;

  const card = document.createElement('div');
  card.className = 'book-card' + (isPlaying ? ' playing' : '');
  card.dataset.bookId = book.id;

  const coverWrap = document.createElement('div');
  coverWrap.className = 'card-cover-wrap';

  const img = document.createElement('img');
  img.className = 'card-cover';
  img.src = book.coverUrl;
  img.alt = book.title;
  img.loading = 'lazy';
  coverWrap.appendChild(img);

  if (isPlaying) {
    const indicator = document.createElement('div');
    indicator.className = 'card-playing-indicator';
    indicator.textContent = '▶';
    coverWrap.appendChild(indicator);
  }

  const info = document.createElement('div');
  info.className = 'card-info';

  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = book.title;
  info.appendChild(title);

  const author = document.createElement('div');
  author.className = 'card-author';
  author.textContent = book.author;
  info.appendChild(author);

  if (progress > 0) {
    const progressBar = document.createElement('div');
    progressBar.className = 'card-progress';
    const fill = document.createElement('div');
    fill.className = 'card-progress-fill';
    fill.style.width = `${Math.round(progress * 100)}%`;
    progressBar.appendChild(fill);
    info.appendChild(progressBar);
  }

  card.appendChild(coverWrap);
  card.appendChild(info);
  return card;
}

function renderGenreFilters() {
  dom.genreFilters.textContent = '';
  const frag = document.createDocumentFragment();
  for (const g of genres) {
    const btn = document.createElement('button');
    btn.className = 'genre-pill' + (activeGenre === g ? ' active' : '');
    btn.dataset.genre = g;
    btn.textContent = g;
    frag.appendChild(btn);
  }
  dom.genreFilters.appendChild(frag);
}

// ── Detail view ──────────────────────────────────────────────────────────────

function showDetail(bookId) {
  const book = bookIndex.get(bookId);
  if (!book) return;

  currentBookId = bookId;

  dom.detailHeaderTitle.textContent = book.title;
  dom.detailCover.src = book.coverUrl;
  dom.detailTitle.textContent = book.title;
  dom.detailAuthor.textContent = book.author;
  dom.detailNarrator.textContent = `Čte: ${book.narrator}`;
  dom.detailDuration.textContent = formatDurationLabel(book.duration);
  dom.detailDescription.textContent = book.description;

  // Tags
  dom.detailTags.textContent = '';
  const tags = [book.genre, book.sub].filter(Boolean);
  for (const t of tags) {
    const span = document.createElement('span');
    span.className = 'tag';
    span.textContent = t;
    dom.detailTags.appendChild(span);
  }

  // Series
  if (book.series) {
    dom.detailSeries.textContent = `${book.series.name} — díl ${book.series.part} z ${book.series.total}`;
    dom.detailSeries.style.display = '';
  } else {
    dom.detailSeries.style.display = 'none';
  }

  updateDetailFavButton(bookId);

  // Play button label
  const pos = positions[bookId];
  dom.detailPlay.textContent = pos ? '▶ Pokračovat' : '▶ Přehrát';

  // Chapters
  dom.detailChapters.textContent = '';
  const heading = document.createElement('h3');
  heading.className = 'chapters-heading';
  heading.textContent = `Kapitoly (${book.chapters.length})`;
  dom.detailChapters.appendChild(heading);

  for (let i = 0; i < book.chapters.length; i++) {
    const ch = book.chapters[i];
    const isActive = player.book && player.book.id === bookId && player.chapterIndex === i;
    const row = document.createElement('div');
    row.className = 'chapter-row' + (isActive ? ' active' : '');
    row.dataset.chapter = String(i);

    const num = document.createElement('span');
    num.className = 'chapter-num';
    num.textContent = String(i + 1);
    row.appendChild(num);

    const titleEl = document.createElement('span');
    titleEl.className = 'chapter-title';
    titleEl.textContent = ch.title;
    row.appendChild(titleEl);

    const dur = document.createElement('span');
    dur.className = 'chapter-duration';
    dur.textContent = formatTime(ch.duration);
    row.appendChild(dur);

    dom.detailChapters.appendChild(row);
  }

  navigateToView('detail');
}

function updateDetailFavButton(bookId) {
  const isFav = favorites.has(bookId);
  dom.detailFav.textContent = isFav ? '♥' : '♡';
  dom.detailFav.classList.toggle('active', isFav);
}

// ── Player view ──────────────────────────────────────────────────────────────

function openPlayer(bookId, chapterIndex, position) {
  const book = bookIndex.get(bookId);
  if (!book) return;

  if (chapterIndex === undefined) {
    const pos = positions[bookId];
    if (pos) {
      chapterIndex = pos.chapter;
      position = pos.position;
    } else {
      chapterIndex = 0;
      position = 0;
    }
  }

  book.currentChapter = chapterIndex;
  book.currentPosition = position || 0;
  player.loadBook(book);
  player.play();

  dom.playerCover.src = book.coverUrl;
  dom.playerTitle.textContent = book.title;
  dom.playerAuthor.textContent = book.author;
  dom.playerNarrator.textContent = `Čte: ${book.narrator}`;

  navigateToView('player');
}

function updatePlayerTimeUI(data) {
  if (!player.book) return;

  dom.playerElapsed.textContent = formatTime(data.currentTime);
  const remaining = data.duration - data.currentTime;
  dom.playerRemaining.textContent = `-${formatTime(remaining)}`;

  const chapter = player.book.chapters[data.chapterIndex];
  if (chapter) {
    dom.playerChapter.textContent = `${data.chapterIndex + 1}/${player.book.chapters.length} — ${chapter.title}`;
  }

  dom.bookProgressFill.style.width = `${Math.round(data.bookProgress * 100)}%`;
  dom.bookElapsed.textContent = formatHMS(data.absolutePosition);
  dom.bookTotal.textContent = formatHMS(data.totalDuration);
}

function updatePlayButton() {
  const icon = player.isPlaying ? '⏸' : '▶';
  dom.btnPlay.textContent = icon;
  dom.npPlayBtn.textContent = icon;
}

function updateSpeedButton() {
  dom.btnSpeed.textContent = `${player.speed}×`;
}

// ── Now playing bar ──────────────────────────────────────────────────────────

function updateNowPlayingBar() {
  const currentView = viewStack[viewStack.length - 1];
  const hasBook = !!player.book;
  const show = hasBook && currentView !== 'player';

  dom.npBar.classList.toggle('hidden', !show);
  document.body.style.paddingBottom = show
    ? 'calc(var(--now-playing-height) + var(--safe-bottom))'
    : '';

  if (hasBook) {
    dom.npCover.src = player.book.coverUrl;
    dom.npTitle.textContent = player.book.title;
    const ch = player.book.chapters[player.chapterIndex];
    dom.npChapter.textContent = ch ? ch.title : '';
  }
}

// ── Sleep timer modal ────────────────────────────────────────────────────────

function openSleepModal() {
  dom.sleepModal.classList.remove('hidden');
}

function closeSleepModal() {
  dom.sleepModal.classList.add('hidden');
}

function updateSleepButton(data) {
  if (data.mode === 'time' && data.remaining != null) {
    const sec = Math.ceil(data.remaining / 1000);
    dom.btnSleep.textContent = formatTime(sec);
    dom.btnSleep.classList.add('active');
  } else if (data.mode === 'chapter') {
    dom.btnSleep.textContent = '📖';
    dom.btnSleep.classList.add('active');
  } else {
    dom.btnSleep.textContent = '🌙';
    dom.btnSleep.classList.remove('active');
  }
}

// ── Player event subscriptions ───────────────────────────────────────────────

player.onTimeUpdate((data) => {
  updatePlayerTimeUI(data);
  if (Math.floor(data.currentTime) % 5 === 0) {
    savePosition();
  }
});

player.onStateChange(() => {
  updatePlayButton();
  updateNowPlayingBar();
  renderLibrary();
});

player.onChapterChange((data) => {
  const ch = data.chapter;
  if (ch) {
    dom.playerChapter.textContent = `${data.index + 1}/${data.total} — ${ch.title}`;
  }
  updateNowPlayingBar();
  savePosition();
});

player.onSleepTick((data) => {
  updateSleepButton(data);
});

player.onSleepEnd(() => {
  updatePlayButton();
  updateSleepButton({ mode: null, remaining: null });
});

player.onError((err) => {
  console.warn('Player error:', err.message);
});

// ── DOM event handlers ───────────────────────────────────────────────────────

// Tab switching
$$('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    currentTab = tab.dataset.tab;
    renderLibrary();
  });
});

// Filter toggle
dom.filterToggle.addEventListener('click', () => {
  dom.filterPanel.classList.toggle('hidden');
  dom.filterToggle.textContent = dom.filterPanel.classList.contains('hidden')
    ? '▸ Hledání a filtrování'
    : '▾ Hledání a filtrování';
  if (!dom.filterPanel.classList.contains('hidden')) {
    dom.searchInput.focus();
  }
});

// Search
dom.searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value.trim();
  renderLibrary();
});

// Genre filters (event delegation)
dom.genreFilters.addEventListener('click', (e) => {
  const pill = e.target.closest('.genre-pill');
  if (!pill) return;
  const genre = pill.dataset.genre;
  activeGenre = activeGenre === genre ? null : genre;
  renderGenreFilters();
  renderLibrary();
});

// Book grid (event delegation)
dom.bookGrid.addEventListener('click', (e) => {
  const card = e.target.closest('.book-card');
  if (!card) return;
  showDetail(card.dataset.bookId);
});

// Detail — back
dom.detailBack.addEventListener('click', goBack);

// Detail — play
dom.detailPlay.addEventListener('click', () => {
  if (!currentBookId) return;
  openPlayer(currentBookId);
});

// Detail — favorite toggle
dom.detailFav.addEventListener('click', () => {
  if (!currentBookId) return;
  if (favorites.has(currentBookId)) {
    favorites.delete(currentBookId);
  } else {
    favorites.add(currentBookId);
  }
  saveFavorites();
  updateDetailFavButton(currentBookId);
  renderLibrary();
});

// Detail — chapter click (event delegation)
dom.detailChapters.addEventListener('click', (e) => {
  const row = e.target.closest('.chapter-row');
  if (!row || !currentBookId) return;
  const idx = parseInt(row.dataset.chapter, 10);
  openPlayer(currentBookId, idx, 0);
});

// Player — back
dom.playerBack.addEventListener('click', goBack);

// Player — play/pause
dom.btnPlay.addEventListener('click', () => player.togglePlay());

// Player — skip
dom.btnSkipBack.addEventListener('click', () => player.skip(-30));
dom.btnSkipFwd.addEventListener('click', () => player.skip(30));

// Player — speed
dom.btnSpeed.addEventListener('click', () => {
  player.cycleSpeed();
  updateSpeedButton();
});

// Player — seek circles (event delegation)
$$('.seek-circle-touch').forEach(btn => {
  btn.addEventListener('click', () => {
    const offset = parseInt(btn.dataset.offset, 10);
    player.skip(offset);
  });
});

// Player — sleep timer
dom.btnSleep.addEventListener('click', openSleepModal);

// Sleep modal
dom.sleepModal.addEventListener('click', (e) => {
  const opt = e.target.closest('.sleep-option');
  const backdrop = e.target.closest('.modal-backdrop');

  if (backdrop) {
    closeSleepModal();
    return;
  }

  if (!opt) return;

  if (opt.dataset.minutes) {
    player.setSleepTimer(parseInt(opt.dataset.minutes, 10));
  } else if (opt.dataset.mode === 'chapter') {
    player.setSleepEndOfChapter();
  } else if (opt.dataset.mode === 'cancel') {
    player.clearSleepTimer();
  }

  closeSleepModal();
});

// Now playing bar — tap to open player
dom.npBar.addEventListener('click', (e) => {
  if (e.target.closest('.np-play-btn')) return;
  if (player.book) {
    navigateToView('player');
  }
});

// Now playing bar — play/pause
dom.npPlayBtn.addEventListener('click', () => player.togglePlay());

// Browser back button
window.addEventListener('popstate', () => {
  if (viewStack.length > 1) {
    goBack();
  }
});

// ── Init ─────────────────────────────────────────────────────────────────────

function init() {
  loadState();

  // Starter favorites if none exist
  if (favorites.size === 0) {
    books.slice(0, 3).forEach(b => favorites.add(b.id));
    saveFavorites();
  }

  renderGenreFilters();
  renderLibrary();

  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

init();
