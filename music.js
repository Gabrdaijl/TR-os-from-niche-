'use strict';

(() => {
  const audio = document.getElementById('music-audio');
  const currentLabel = document.getElementById('music-playing');
  const files = document.getElementById('music-files');
  const form = document.getElementById('music-url-form');
  const urlInput = document.getElementById('music-url');
  const status = document.getElementById('music-status');
  const list = document.getElementById('track-list');
  const prev = document.getElementById('music-prev');
  const next = document.getElementById('music-next');
  const repeat = document.getElementById('music-repeat');
  const shuffle = document.getElementById('music-shuffle');
  const searchForm = document.getElementById('music-search-form');
  const search = document.getElementById('music-search');
  const searchStatus = document.getElementById('music-search-status');
  const results = document.getElementById('music-results');
  const audioExtension = /\.(mp3|m4a|aac|wav|ogg|opus|flac|webm)$/i;
  const maxTracks = 100;
  const maxFileSize = 80 * 1024 * 1024;
  let tracks = [];
  let activeId = null;
  let searchQueue = null;
  let activeObjectUrl = null;
  let searchRequest = null;
  let database;

  function openLibrary() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('tr-os-music', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('tracks', { keyPath: 'id' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  const ready = (async () => {
    try {
      database = await openLibrary();
      tracks = await new Promise((resolve, reject) => {
        const request = database.transaction('tracks').objectStore('tracks').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      tracks.sort((left, right) => left.addedAt - right.addedAt);
    } catch {
      database = null;
      status.textContent = 'Biblioteket kan användas tillfälligt i den här vyn.';
    }
    render();
  })();

  async function persist(method, entries) {
    if (!database) return false;
    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction('tracks', 'readwrite');
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
        const store = transaction.objectStore('tracks');
        for (const entry of entries) store[method](entry);
      });
      return true;
    } catch { return false; }
  }

  function clearPlayer() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
    activeId = null;
    currentLabel.textContent = 'Välj ett spår';
  }

  function playTrack(track, queue = null) {
    searchQueue = queue;
    if (track.id !== activeId) {
      clearPlayer();
      if (track.file) activeObjectUrl = URL.createObjectURL(track.file);
      audio.src = activeObjectUrl || track.url;
      activeId = track.id;
      currentLabel.textContent = [track.name, track.creator, track.license].filter(Boolean).join(' · ');
    }
    status.textContent = '';
    audio.play().catch(error => {
      if (error.name !== 'AbortError' && activeId === track.id) {
        status.textContent = 'Spåret kunde inte spelas. Kontrollera formatet eller ljudlänken.';
      }
    });
    syncPlayer();
  }

  function syncPlayer() {
    const queue = searchQueue || tracks;
    const index = queue.findIndex(track => track.id === activeId);
    prev.disabled = index <= 0;
    next.disabled = index < 0 || (shuffle.getAttribute('aria-pressed') === 'true' ? queue.length < 2 : index >= queue.length - 1);
    for (const button of list.querySelectorAll('.track-play')) {
      button.setAttribute('aria-pressed', String(button.dataset.id === activeId));
    }
  }

  function control(label, className, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  function render() {
    list.replaceChildren();
    for (const track of tracks) {
      const row = document.createElement('li');
      const play = control(track.name, 'track-play', () => playTrack(track));
      play.dataset.id = track.id;
      const favorite = control(track.favorite ? '★' : '☆', 'track-favorite', async () => {
        track.favorite = !track.favorite;
        favorite.textContent = track.favorite ? '★' : '☆';
        favorite.setAttribute('aria-pressed', String(track.favorite));
        if (!await persist('put', [track])) status.textContent = 'Favoriten gäller tills vyn stängs.';
      });
      favorite.setAttribute('aria-label', 'Favorit ' + track.name);
      favorite.setAttribute('aria-pressed', String(track.favorite));
      const remove = control('Ta bort', 'track-remove', async () => {
        if (activeId === track.id) clearPlayer();
        tracks = tracks.filter(item => item.id !== track.id);
        render();
        files.focus();
        status.textContent = await persist('delete', [track.id])
          ? 'Spåret togs bort.'
          : 'Spåret togs bort från den öppna vyn.';
      });
      remove.setAttribute('aria-label', 'Ta bort ' + track.name);
      row.append(play, favorite, remove);
      list.append(row);
    }
    syncPlayer();
  }

  async function addTracks(entries, skipped = false) {
    const added = entries.slice(0, Math.max(0, maxTracks - tracks.length));
    if (!added.length) {
      status.textContent = entries.length ? 'Biblioteket är fullt.' : 'Välj en ljudfil på högst 80 MB.';
      return;
    }
    tracks.push(...added);
    render();
    let message = await persist('put', added) ? 'Biblioteket sparades.' : 'Spåren lades till för den här vyn.';
    if (skipped || added.length !== entries.length) message += ' Några spår kunde inte läggas till.';
    status.textContent = message;
  }

  files.addEventListener('change', async () => {
    const selected = Array.from(files.files);
    files.value = '';
    await ready;
    const valid = selected.filter(file => file.size > 0 && file.size <= maxFileSize
      && (file.type.startsWith('audio/') || audioExtension.test(file.name)));
    const start = Date.now();
    await addTracks(valid.map((file, index) => ({
      id: crypto.randomUUID(), name: file.name, file, addedAt: start + index
    })), valid.length !== selected.length);
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const url = httpsUrl(urlInput.value);
    if (!url) {
      status.textContent = 'Ange en direkt HTTPS-länk till ett ljudspår.';
      return;
    }
    await ready;
    if (tracks.some(track => track.url === url.href)) {
      status.textContent = 'Den länken finns redan i biblioteket.';
      return;
    }
    const name = url.pathname.split('/').filter(Boolean).at(-1) || url.hostname;
    await addTracks([{ id: crypto.randomUUID(), name, url: url.href, addedAt: Date.now() }]);
    form.reset();
  });

  function httpsUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url : null;
    } catch { return null; }
  }

  function renderResults(items) {
    results.replaceChildren();
    searchStatus.textContent = items.length ? items.length + ' spår' : 'Inga spelbara spår hittades.';
    for (const track of items) {
      const row = document.createElement('li');
      const actions = document.createElement('div');
      actions.className = 'row';
      const description = document.createElement('span');
      description.textContent = track.name;
      const credit = document.createElement('small');
      credit.textContent = [track.creator, track.license].filter(Boolean).join(' · ');
      if (track.source) {
        const source = document.createElement('a');
        source.href = track.source;
        source.target = '_top';
        source.rel = 'noreferrer';
        source.textContent = 'Källa';
        credit.append(' ', source);
      }
      description.append(credit);
      const play = control('Spela', 'result-play', () => playTrack(track, items));
      play.setAttribute('aria-label', 'Spela ' + track.name);
      const save = control('Spara', 'result-save', async () => {
        await ready;
        if (tracks.some(item => item.url === track.url)) {
          searchStatus.textContent = 'Spåret finns redan i biblioteket.';
          return;
        }
        await addTracks([{ ...track, addedAt: Date.now() }]);
        searchStatus.textContent = status.textContent;
      });
      save.setAttribute('aria-label', 'Spara ' + track.name);
      actions.append(description, play, save);
      row.append(actions);
      results.append(row);
    }
  }

  searchForm.addEventListener('submit', async event => {
    event.preventDefault();
    const query = search.value.trim();
    if (!query) return;
    searchRequest?.abort();
    const request = new AbortController();
    searchRequest = request;
    results.replaceChildren();
    searchStatus.textContent = 'Söker efter musik…';
    const params = new URLSearchParams({ q: query, category: 'music', license: 'by,by-sa,cc0,pdm', page_size: '12' });
    try {
      const response = await fetch('https://api.openverse.org/v1/audio/?' + params, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]), credentials: 'omit'
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (searchRequest !== request) return;
      const items = (data.results || []).flatMap(item => {
        const url = httpsUrl(item.url);
        if (!url) return [];
        return [{
          id: 'openverse:' + item.id,
          name: String(item.title || 'Namnlöst spår').slice(0, 170),
          creator: String(item.creator || '').slice(0, 100),
          license: String(item.license || '').toUpperCase().slice(0, 30),
          source: httpsUrl(item.foreign_landing_url)?.href,
          url: url.href
        }];
      });
      renderResults(items);
    } catch {
      if (!request.signal.aborted) searchStatus.textContent = 'Musikkatalogen kunde inte nås. Försök igen.';
    }
  });

  function skip(offset) {
    const queue = searchQueue || tracks;
    const index = queue.findIndex(track => track.id === activeId);
    if (index < 0) return;
    let target = index + offset;
    if (offset > 0 && queue.length > 1 && shuffle.getAttribute('aria-pressed') === 'true') {
      target = (index + 1 + Math.floor(Math.random() * (queue.length - 1))) % queue.length;
    }
    if (queue[target]) playTrack(queue[target], searchQueue);
  }

  prev.addEventListener('click', () => skip(-1));
  next.addEventListener('click', () => skip(1));
  audio.addEventListener('ended', () => skip(1));
  shuffle.addEventListener('click', () => {
    shuffle.setAttribute('aria-pressed', String(shuffle.getAttribute('aria-pressed') !== 'true'));
    syncPlayer();
  });
  repeat.addEventListener('click', () => {
    audio.loop = !audio.loop;
    repeat.setAttribute('aria-pressed', String(audio.loop));
  });
})();
