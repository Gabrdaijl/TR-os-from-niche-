'use strict';

(() => {
  const sdk = window.TR_OS_GAMES;
  const grid = document.getElementById('grid');
  const pills = document.getElementById('pills');
  const status = document.getElementById('status');
  const search = document.getElementById('q');
  const random = document.getElementById('rand');
  const sourceOrder = ['Lumin', 'Truffled', 'Nebula', 'CKV'];
  const hiddenSources = new Set(['GNMath', 'Daknux']);
  const perPage = 84;
  const order = new WeakMap();
  const backIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7m0 7h14"/></svg>';
  const fullscreenIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/></svg>';
  let games = [];
  let matches = [];
  let source = 'All';
  let shown = 0;
  let playing = false;

  function sourceRank(name) {
    const index = sourceOrder.indexOf(name);
    return index === -1 ? sourceOrder.length : index;
  }

  function displayName(name) {
    return name === 'Nebula' ? 'UGS' : name;
  }

  function addPill(name, count) {
    const active = name === source;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = active ? 'gpill on' : 'gpill';
    button.setAttribute('aria-pressed', String(active));
    button.textContent = displayName(name);
    const total = document.createElement('span');
    total.className = 'gcount';
    total.textContent = String(count);
    button.append(total);
    button.addEventListener('click', () => {
      if (source === name) return;
      source = name;
      renderFilters();
      renderMatches();
      pills.querySelector('[aria-pressed="true"]')?.focus();
    });
    pills.append(button);
  }

  function renderFilters() {
    const counts = new Map();
    for (const game of games) counts.set(game.source, (counts.get(game.source) ?? 0) + 1);
    pills.replaceChildren();
    addPill('All', games.length);
    for (const name of [...counts.keys()].sort((a, b) => sourceRank(a) - sourceRank(b) || a.localeCompare(b))) {
      addPill(name, counts.get(name));
    }
    search.placeholder = games.length ? 'search ' + games.length + ' games' : 'search games';
  }

  function thumbnail(game) {
    const placeholder = document.createElement('span');
    placeholder.className = 'gph lumi-noimg';
    placeholder.setAttribute('aria-hidden', 'true');
    placeholder.textContent = game.title;
    if (!/^https:\/\//i.test(game.cover ?? '') ||
        game.cover.endsWith('/inline_image_preview.jpg')) return placeholder;

    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.src = game.cover;
    image.addEventListener('error', () => image.replaceWith(placeholder), { once: true });
    return image;
  }

  function card(game) {
    const button = document.createElement('button');
    button.className = 'gcard';
    button.type = 'button';
    const thumb = document.createElement('span');
    thumb.className = 'gthumb';
    thumb.append(thumbnail(game));
    const meta = document.createElement('span');
    meta.className = 'gmeta';
    const name = document.createElement('span');
    name.className = 'gname';
    name.textContent = game.title;
    const provider = document.createElement('span');
    provider.className = 'gsrc';
    provider.textContent = displayName(game.source);
    meta.append(name, provider);
    button.append(thumb, meta);
    button.addEventListener('click', () => void play(game));
    return button;
  }

  function appendMatches() {
    const batch = matches.slice(shown, shown + perPage);
    const cards = batch.map(card);
    grid.append(...cards);
    shown += cards.length;
    cards.forEach((element, index) => sdk.queueCover(batch[index], element));
  }

  function renderMatches() {
    const query = search.value.trim().toLowerCase();
    matches = games.filter(game => (source === 'All' || game.source === source)
      && game.title.toLowerCase().includes(query));
    shown = 0;
    grid.replaceChildren();
    appendMatches();
    random.disabled = !matches.length;
    status.textContent = matches.length ? '' : games.length ? 'no games match that search.'
      : sdk.loaded ? 'no games are available right now.' : 'loading games…';
  }

  function syncCatalog() {
    games = sdk.games.filter(game => typeof game?.title === 'string' && typeof game.source === 'string'
      && game.url && !hiddenSources.has(game.source));
    for (const game of games) {
      if (!order.has(game)) order.set(game, Math.random());
    }
    games.sort((a, b) => sourceRank(a.source) - sourceRank(b.source)
      || a.source.localeCompare(b.source)
      || (a.source === 'Lumin' ? order.get(a) - order.get(b) : a.title.localeCompare(b.title)));
    if (source !== 'All' && !games.some(game => game.source === source)) source = 'All';
    renderFilters();
    renderMatches();
  }

  function stylePlayer() {
    const player = document.querySelector('.lumin-player');
    if (!player) return;
    const back = player.querySelector('.lumin-player-close');
    const fullscreen = player.querySelector('.lumin-player-fullscreen');
    for (const [button, style, label, icon] of [
      [back, 'gbtn-back', 'Back', backIcon],
      [fullscreen, 'gbtn-fs', 'Fullscreen', fullscreenIcon]
    ]) {
      button.classList.add('gbtn', style);
      button.setAttribute('aria-label', label);
      button.title = label;
      button.innerHTML = icon;
    }
    player.querySelector('.lumin-player-back')?.classList.add('gbtn-hidden');
  }

  async function play(game) {
    const index = sdk.games.indexOf(game);
    if (playing || index === -1) return;
    playing = true;
    status.textContent = '';
    try {
      const result = sdk.loadGame(sdk._gameId(game, index));
      stylePlayer();
      if (!await result) status.textContent = 'that game could not be opened – try another.';
    } catch {
      status.textContent = 'that game could not be opened – try another.';
    } finally {
      playing = false;
    }
  }

  search.addEventListener('input', renderMatches);
  random.addEventListener('click', () => {
    if (matches.length) void play(matches[Math.floor(Math.random() * matches.length)]);
  });
  window.addEventListener('scroll', () => {
    if (shown >= matches.length) return;
    if (document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 900) appendMatches();
  }, { passive: true });

  sdk.init({ headless: true, onCatalog: syncCatalog })
    .then(syncCatalog)
    .catch(() => { status.textContent = 'the game library could not load.'; });
})();
