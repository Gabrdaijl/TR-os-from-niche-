'use strict';

(() => {
  const games = (window.TR_OS_LAUNCHER_GAMES || []).filter(game =>
    !/(?:^|::)com\.roblox\.client(?:_|$)/i.test(game.packageName || ''));
  const pageSize = 24;
  const search = document.getElementById('cloud-search');
  const platform = document.getElementById('cloud-platform');
  const status = document.getElementById('cloud-status');
  const cloudSourceWarning = document.getElementById('cloud-source-warning');
  const count = document.getElementById('cloud-results');
  const catalog = document.getElementById('cloud-catalog');
  const more = document.getElementById('cloud-more');
  const dialog = document.getElementById('cloud-player');
  const title = document.getElementById('cloud-game-title');
  const playerStatus = document.getElementById('cloud-player-status');
  const stage = document.getElementById('cloud-player-frame');
  const cloudMain = document.querySelector('main');
  const cloudSiteView = document.getElementById('cloud-site-view');
  const cloudSiteFrame = document.getElementById('cloud-site-frame');
  const fullscreen = document.getElementById('cloud-fullscreen');
  let limit = pageSize;
  let pcReady = false;
  let currentSession;

  const featuredPackage = new URLSearchParams(location.search).get('game');
  let featured = games.find(game => game.packageName === featuredPackage && game.status !== 4);
  if (featured) {
    search.value = featured.name;
    platform.value = featured.provider;
  }

  function render() {
    const query = search.value.trim().toLocaleLowerCase('sv');
    const matches = featured ? [featured] : games.filter(game => (!platform.value || game.provider === platform.value)
      && game.name.toLocaleLowerCase('sv').includes(query));
    catalog.replaceChildren();
    count.textContent = matches.length ? matches.length + ' spel' : 'Inga spel matchar sökningen.';
    more.hidden = limit >= matches.length;
    for (const game of matches.slice(0, limit)) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = game.provider === 'cloud' ? !pcReady : game.status === 4;
      const image = document.createElement('img');
      image.src = game.img;
      image.alt = '';
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      const name = document.createElement('strong');
      name.textContent = game.name;
      const type = document.createElement('small');
      type.textContent = game.provider === 'cloud' ? 'PC' : 'Mobil';
      button.append(image, name, type);
      button.addEventListener('click', () => openGame(game));
      row.append(button);
      catalog.append(row);
    }
  }

  function showFrame(src, sameOriginAllowed) {
    const frame = document.createElement('iframe');
    frame.title = title.textContent;
    frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-pointer-lock'
      + (sameOriginAllowed ? ' allow-same-origin' : ''));
    frame.setAttribute('allow', 'fullscreen; gamepad; autoplay');
    frame.allowFullscreen = true;
    frame.src = src;
    stage.replaceChildren(frame);
    fullscreen.hidden = typeof frame.requestFullscreen !== 'function';
  }

  function post(path, uuid, options = {}) {
    return window.TR_OS.fetch(path, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ uuid }), ...options
    });
  }

  function closeSession() {
    const session = currentSession;
    currentSession = null;
    stage.replaceChildren();
    fullscreen.hidden = true;
    if (!session) return;
    clearInterval(session.heartbeat);
    session.controller.abort();
    if (session.uuid) post('/cloud/v1/quitSession', session.uuid, { keepalive: true }).catch(() => {});
  }

  async function launchPC(game) {
    const session = { controller: new AbortController(), uuid: null, heartbeat: null };
    currentSession = session;
    const signal = session.controller.signal;
    let message;
    try {
      const response = await window.TR_OS.fetch('/cloud/v1/createSession', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ game_key: game.key }), signal
      });
      if (!response.ok) throw new Error('Cloud svarade inte.');
      await window.TR_OS_CLOUD.readSessionStream(response, packet => {
        if (typeof packet.uuid === 'string') session.uuid = packet.uuid;
        message = packet;
      }, signal);
      for (let attempt = 0; message?.status === 'queue' && attempt < 150; attempt++) {
        playerStatus.textContent = 'I kö. Plats ' + (message.queue_pos ?? '—') + '.';
        await new Promise(resolve => setTimeout(resolve, 2000));
        signal.throwIfAborted();
        if (!session.uuid) throw new Error('En giltig spelsession saknas.');
        const queue = await window.TR_OS.fetch('/cloud/v1/getQueue?uuid=' + encodeURIComponent(session.uuid), { signal });
        if (!queue.ok) throw new Error('Spelkön kunde inte nås.');
        message = await queue.json();
      }
      signal.throwIfAborted();
      if (message?.status !== 'finished_queue' || !session.uuid) throw new Error('Ingen spelplats blev tillgänglig.');
      playerStatus.textContent = 'Startar spelet…';
      const started = await post('/cloud/v1/startGame', session.uuid, { signal });
      if (!started.ok) throw new Error('Spelet kunde inte startas.');
      const startStatus = await started.json().catch(() => null);
      if (startStatus?.error) throw new Error('Spelleverantören kunde inte starta spelet.');
      signal.throwIfAborted();
      const query = new URLSearchParams({ id: session.uuid, host: location.host });
      showFrame('/cloud/v1/embed?' + query, false);
      playerStatus.textContent = '';
      session.heartbeat = setInterval(() => post('/cloud/v1/pingSession', session.uuid, { signal }).catch(() => {}), 25000);
    } catch (error) {
      if (signal.aborted || currentSession !== session) return;
      closeSession();
      playerStatus.textContent = error.message || 'Spelet kunde inte startas.';
    }
  }

  function openGame(game) {
    closeSession();
    title.textContent = game.name;
    playerStatus.textContent = 'Öppnar spelaren…';
    dialog.showModal();
    if (game.provider === 'cloud') {
      void launchPC(game);
      return;
    }
    const url = new URL(game.playerUrl);
    const expectedPath = '/game/' + encodeURIComponent(game.packageName) + '/';
    if (url.origin !== 'https://web.cloudmoonapp.com' || url.pathname !== expectedPath) {
      playerStatus.textContent = 'Speladressen stöds inte.';
      return;
    }
    playerStatus.textContent = 'Öppnar spelet…';
    showFrame(url.origin + url.pathname, true);
  }

  async function loadCloudWebsite() {
    try {
      const response = await window.TR_OS.fetch('/api/cloud/site', {
        cache: 'no-store', signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) return;
      const data = await response.json();
      const sourceUrl = typeof data.url === 'string' && data.url.trim()
        ? data.url.trim()
        : 'https://ihearttsu.b-cdn.net/launcher.html';
      const target = new URL(sourceUrl);
      if (target.protocol !== 'https:' || target.username || target.password || target.origin === location.origin) {
        cloudSourceWarning.textContent = 'Cloud-länken är ogiltig. Cloud-katalogen visas i stället.';
        cloudSourceWarning.hidden = false;
        return;
      }
      if (target.hostname === 'ihearttsu.b-cdn.net') {
        if (target.pathname === '/' || target.pathname === '/launcher.html') {
          target.href = 'https://ihearttsu.b-cdn.net/launcher.html';
        }
        if (target.pathname !== '/launcher.html') {
          cloudSourceWarning.textContent = 'Den sparade länken är inte Cloud. Cloud-katalogen visas i stället.';
          cloudSourceWarning.hidden = false;
          return;
        }
      }
      if (target.hostname === 't9os.space' && target.pathname === '/launcher.html') {
        cloudSourceWarning.textContent = 'Den sparade länken visar inte Cloud. Cloud-katalogen visas i stället.';
        cloudSourceWarning.hidden = false;
        return;
      }
      closeSession();
      cloudMain.hidden = true;
      cloudSiteView.hidden = false;
      cloudSiteFrame.src = target.href;
    } catch {}
  }
  void loadCloudWebsite();

  const reset = () => {
    featured = null;
    limit = pageSize;
    render();
  };
  search.addEventListener('input', reset);
  platform.addEventListener('change', reset);
  more.addEventListener('click', () => { limit += pageSize; render(); more.focus(); });
  document.getElementById('cloud-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', closeSession);
  window.addEventListener('pagehide', closeSession);
  fullscreen.addEventListener('click', async () => {
    try { await stage.querySelector('iframe').requestFullscreen(); }
    catch { playerStatus.textContent = 'Fullskärm kunde inte öppnas.'; }
  });
  render();
  window.TR_OS.fetch('/api/cloud/status', { signal: AbortSignal.timeout(7000) })
    .then(async response => {
      if (!response.ok) throw new Error();
      const service = await response.json();
      pcReady = service.configured && service.available && !service.keyRequired;
      status.textContent = pcReady ? 'Molnspel är redo.' : service.configured && !service.available
        ? 'Molnspelaren svarar inte just nu.'
        : 'Molnspelaren är inte ansluten just nu.';
      render();
    })
    .catch(() => { status.textContent = 'Spelstatus kunde inte läsas just nu.'; });
})();
