'use strict';

(() => {
  const storageKey = 'tros-roblox-library';
  const maxGames = 40;
  const idPattern = /^[1-9]\d{0,19}$/;
  const robloxOrigin = 'https://www.roblox.com';
  const form = document.getElementById('game-form');
  const linkField = document.getElementById('game-link');
  const nameField = document.getElementById('game-name');
  const status = document.getElementById('game-status');
  const list = document.getElementById('saved-games');

  function getGameId(value) {
    if (idPattern.test(value)) return value;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || !['roblox.com', 'www.roblox.com'].includes(url.host)) return null;
      const id = url.pathname.match(/^\/games\/([1-9]\d{0,19})(?:\/|$)/)?.[1];
      return id || null;
    } catch { return null; }
  }

  function readGames() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(stored)) return [];
      return stored.filter(game => typeof game?.id === 'string' && idPattern.test(game.id)
        && typeof game.name === 'string' && game.name.length <= 70).slice(0, maxGames);
    } catch { return []; }
  }

  function saveGames(games) {
    try { localStorage.setItem(storageKey, JSON.stringify(games)); }
    catch {
      status.textContent = 'Spel kunde inte sparas i den här webbläsaren.';
      return false;
    }
    renderGames(games);
    return true;
  }

  function renderGames(games) {
    list.replaceChildren();
    for (const game of games) {
      const row = document.createElement('li');
      const open = document.createElement('a');
      open.href = robloxOrigin + '/games/' + game.id + '/';
      open.textContent = game.name;
      open.target = '_top';
      open.rel = 'noreferrer';
      const remove = document.createElement('button');
      remove.className = 'control remove';
      remove.type = 'button';
      remove.textContent = 'Ta bort';
      remove.setAttribute('aria-label', 'Ta bort ' + game.name);
      remove.addEventListener('click', () => {
        if (saveGames(readGames().filter(item => item.id !== game.id))) {
          status.textContent = 'Spelet togs bort.';
          linkField.focus();
        }
      });
      row.append(open, remove);
      list.append(row);
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const id = getGameId(linkField.value.trim());
    if (!id) {
      status.textContent = 'Ange ett spel-ID eller en länk från roblox.com/games.';
      linkField.focus();
      return;
    }
    const games = readGames();
    if (games.some(game => game.id === id)) {
      status.textContent = 'Spelet finns redan i din lista.';
      return;
    }
    if (games.length >= maxGames) {
      status.textContent = 'Listan är full. Ta bort ett spel för att spara ett nytt.';
      return;
    }
    const name = nameField.value.trim().slice(0, 70) || 'Roblox-spel ' + id;
    if (saveGames([...games, { id, name }])) {
      form.reset();
      status.textContent = 'Spelet sparades på den här enheten.';
      linkField.focus();
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === storageKey) renderGames(readGames());
  });
  renderGames(readGames());
})();
