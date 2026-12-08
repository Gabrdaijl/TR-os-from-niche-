'use strict';

(() => {
  const experiences = [
    { name: 'Snipe For Animals', id: '134649509355224', kind: 'Action', tags: ['Recommended For You', 'Up-and-Coming'] },
    { name: 'Adopt Me!', id: '920587237', kind: 'Roleplay', tags: ['Recommended For You', 'Top Playing Now', 'Fun with Friends'] },
    { name: 'untitled monkey game', id: '78203199643918', kind: 'Horror', tags: ['Recommended For You', 'Up-and-Coming', 'Fun with Friends'] },
    { name: 'Road to Area 51', id: '115862955981341', kind: 'Adventure', tags: ['Recommended For You', 'Up-and-Coming', 'Fun with Friends'] },
    { name: 'Find The Anomaly', id: '104950695908342', kind: 'Mystery', tags: ['Recommended For You', 'Up-and-Coming'] },
    { name: 'TTK Testing', id: '120189115846709', kind: 'Action', tags: ['Recommended For You', 'Up-and-Coming', 'Fun with Friends'] },
    { name: 'Grow Wings!', id: '135213262003668', kind: 'Adventure', tags: ['Recommended For You', 'Up-and-Coming'] },
    { name: 'Anime Pixel Legends', id: '127888232241302', kind: 'Anime', tags: ['Recommended For You', 'Up-and-Coming', 'Top Playing Now'] },
    { name: 'Draw Me!', id: '80898524797320', kind: 'Party', tags: ['Recommended For You', 'Up-and-Coming', 'Fun with Friends'] },
    { name: 'Cheat During The Test', id: '105124493334322', kind: 'Casual', tags: ['Recommended For You', 'Up-and-Coming', 'Fun with Friends'] },
    { name: 'Hide & Block', id: '79899177267858', kind: 'Party', tags: ['Up-and-Coming', 'Fun with Friends'] },
    { name: 'Build an AI', id: '125668991074299', kind: 'Simulator', tags: ['Up-and-Coming'] },
    { name: 'Brookhaven 🏡RP', id: '4924922222', kind: 'Roleplay', tags: ['Top Playing Now', 'Fun with Friends'] },
    { name: 'Blox Fruits', id: '2753915549', kind: 'Adventure', tags: ['Top Playing Now'] },
    { name: 'Murder Mystery 2', id: '142823291', kind: 'Mystery', tags: ['Top Playing Now', 'Fun with Friends'] },
    { name: '99 Nights in the Forest', id: '79546208627805', kind: 'Survival', tags: ['Top Playing Now', 'Fun with Friends'] },
    { name: 'RIVALS', id: '17625359962', kind: 'Action', tags: ['Top Playing Now', 'Fun with Friends'] },
    { name: 'Steal a Brainrot', id: '109983668079237', kind: 'Simulator', tags: ['Top Playing Now', 'Fun with Friends'] },
    { name: 'We Drive', id: '114939399233307', kind: 'Racing', tags: ['Fun with Friends'] }
  ];
  const categories = ['Recommended For You', 'Up-and-Coming', 'Top Playing Now', 'Fun with Friends'];
  const catalog = document.getElementById('experience-groups');
  const search = document.getElementById('experience-search');
  const searchLink = document.getElementById('roblox-search-link');
  const count = document.getElementById('experience-count');
  const iconUrls = new Map();
  let activeCategory = 'All';

  const launchUrl = id => `https://www.roblox.com/games/start?placeId=${encodeURIComponent(id)}`;
  const searchUrl = name => `https://www.roblox.com/search/experiences?keyword=${encodeURIComponent(name)}`;

  function renderCatalog() {
    const query = search.value.trim().toLocaleLowerCase();
    const visible = experiences.filter(game => {
      const matchesQuery = !query || `${game.name} ${game.kind}`.toLocaleLowerCase().includes(query);
      const matchesCategory = activeCategory === 'All' || game.tags.includes(activeCategory);
      return matchesQuery && matchesCategory;
    });
    catalog.replaceChildren();
    count.textContent = `${visible.length} games`;
    searchLink.href = query ? searchUrl(search.value.trim()) : 'https://www.roblox.com/charts';

    if (!visible.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No games found here. Search Roblox for more experiences.';
      catalog.append(empty);
      return;
    }

    const shownCategories = activeCategory === 'All' ? categories : [activeCategory];
    shownCategories.forEach(category => {
      const games = visible.filter(game => game.tags.includes(category));
      if (!games.length) return;
      const section = document.createElement('section');
      section.className = 'experience-group';
      const heading = document.createElement('h3');
      heading.className = 'group-title';
      heading.textContent = category;
      const grid = document.createElement('ul');
      grid.className = 'game-grid';

      games.forEach((game, index) => {
        const row = document.createElement('li');
        row.className = 'game-card';
        const link = document.createElement('a');
        link.className = 'game-card-link';
        link.href = launchUrl(game.id);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `Launch ${game.name} on Roblox`);

        const art = document.createElement('div');
        art.className = 'game-art';
        art.dataset.art = String((index + game.name.length) % 6);
        art.setAttribute('aria-hidden', 'true');
        art.dataset.placeId = game.id;
        const iconUrl = iconUrls.get(game.id);
        if (iconUrl) {
          const icon = document.createElement('img');
          icon.className = 'game-cover';
          icon.src = iconUrl;
          icon.alt = '';
          icon.loading = 'lazy';
          icon.decoding = 'async';
          icon.referrerPolicy = 'no-referrer';
          icon.addEventListener('load', () => art.classList.add('has-image'), { once: true });
          icon.addEventListener('error', () => icon.remove(), { once: true });
          art.append(icon);
        }
        const mark = document.createElement('span');
        mark.textContent = game.name.slice(0, 1).toUpperCase();
        art.append(mark);

        const body = document.createElement('div');
        body.className = 'game-card-body';
        const title = document.createElement('h4');
        title.className = 'game-card-title';
        title.textContent = game.name;
        const meta = document.createElement('div');
        meta.className = 'game-card-meta';
        const kind = document.createElement('span');
        kind.className = 'game-tag';
        kind.textContent = game.kind;
        const platform = document.createElement('span');
        platform.textContent = 'Roblox';
        meta.append(kind, platform);
        const play = document.createElement('span');
        play.className = 'play-link';
        play.textContent = 'Play now ↗';
        body.append(title, meta, play);
        link.append(art, body);
        row.append(link);
        grid.append(row);
      });

      section.append(heading, grid);
      catalog.append(section);
    });
  }

  async function loadGameIcons() {
    const placeIds = [...new Set(experiences.map(game => game.id))];
    const endpoint = new URL('https://thumbnails.roblox.com/v1/places/gameicons');
    endpoint.searchParams.set('placeIds', placeIds.join(','));
    endpoint.searchParams.set('size', '512x512');
    endpoint.searchParams.set('format', 'Png');
    endpoint.searchParams.set('isCircular', 'false');
    try {
      const response = await fetch(endpoint, { credentials: 'omit', cache: 'force-cache' });
      if (!response.ok) return;
      const result = await response.json();
      if (!Array.isArray(result.data)) return;
      result.data.forEach(item => {
        if (item.state === 'Completed' && item.imageUrl) iconUrls.set(String(item.targetId), item.imageUrl);
      });
      renderCatalog();
    } catch {}
  }

  document.getElementById('category-tabs').addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    activeCategory = button.dataset.category;
    document.querySelectorAll('.category-tab').forEach(tab => {
      const selected = tab === button;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-pressed', String(selected));
    });
    renderCatalog();
  });
  search.addEventListener('input', renderCatalog);
  document.getElementById('experience-search-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!search.value.trim()) return;
    window.open(searchUrl(search.value.trim()), '_blank', 'noopener,noreferrer');
  });

  renderCatalog();
  loadGameIcons();
})();
