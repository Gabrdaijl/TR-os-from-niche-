'use strict';

(() => {
  const games = window.TR_OS_LAUNCHER_GAMES || [];
  const pageSize = 24;
  const search = document.getElementById('cloud-search');
  const platform = document.getElementById('cloud-platform');
  const status = document.getElementById('cloud-status');
  const count = document.getElementById('cloud-results');
  const catalog = document.getElementById('cloud-catalog');
  const more = document.getElementById('cloud-more');
  const dialog = document.getElementById('cloud-player');
  const title = document.getElementById('cloud-game-title');
  const playerStatus = document.getElementById('cloud-player-status');
  const stage = document.getElementById('cloud-player-frame');
  const providerLink = document.getElementById('cloud-provider-link');
  const fullscreen = document.getElementById('cloud-fullscreen');
  let limit = pageSize;
  let pcReady = false;
  let currentSession;
  let cloudWebsiteUrl = '';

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
      type.textContent = game.provider === 'cloud' ? 'PC' : 'Mobil · CloudMoon';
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
    providerLink.hidden = true;
    providerLink.removeAttribute('href');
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
    providerLink.href = url.origin + url.pathname;
    providerLink.hidden = false;
    playerStatus.textContent = 'CloudMoon hanterar spel och eventuell inloggning.';
    showFrame(providerLink.href, true);
  }

  async function loadCloudWebsite(){
    const button=document.getElementById('cloud-website-open');
    const state=document.getElementById('cloud-website-status');
    const external=document.getElementById('cloud-website-external');
    try{
      const response=await window.TR_OS.fetch('/api/cloud/site',{signal:AbortSignal.timeout(7000)});
      if(!response.ok)throw new Error('Cloud link could not be loaded.');
      const data=await response.json();
      if(!data.url){state.textContent='Admin has not added a Cloud link yet.';return;}
      const target=new URL(data.url);
      if(target.protocol!=='https:'||target.origin===location.origin)throw new Error('The Cloud link is not valid.');
      cloudWebsiteUrl=target.href;button.disabled=false;external.href=cloudWebsiteUrl;external.hidden=false;
      state.textContent='The Cloud link is ready to open here.';
    }catch(error){state.textContent=error.message||'Cloud link could not be loaded.';}
  }
  document.getElementById('cloud-website-open').addEventListener('click',()=>{
    if(!cloudWebsiteUrl)return;
    closeSession();title.textContent='Cloud-webbplats';providerLink.hidden=true;playerStatus.textContent='If the page does not load, open it in a new tab.';
    dialog.showModal();showFrame(cloudWebsiteUrl,true);
  });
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
      status.textContent = pcReady ? 'PC-spel och mobilspel' : service.configured && !service.available
        ? 'PC-leverantören svarar inte. Mobilspel öppnas via CloudMoon.'
        : 'Anslut en PC-leverantör för PC-spel. Mobilspel öppnas via CloudMoon.';
      render();
    })
    .catch(() => { status.textContent = 'PC-tjänstens status kunde inte läsas. Mobilspel öppnas via CloudMoon.'; });
})();
