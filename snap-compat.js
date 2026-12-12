// Optional notification listener in the verified Snapchat bundles. The proxy does not expose
// TR-os service-worker control to upstream pages. Missing optional support must
// not crash the whole chat. No authentication or verification code is changed.
(() => {
  const release = '20261212.2';
  const cacheName = 'tr-os-snap-compat-v1';
  const maxScriptBytes = 12 * 1024 * 1024;
  const cacheMaxAge = 30 * 24 * 60 * 60 * 1000;
  const sourceHashes = new Map([
    ['/dw/14a374cb957e6774b9f0.js', 'e9efda14663f23e5af437fe6b2001ea67fbc83ec176fc7e7d8ae51a41443a03c'],
    ['/dw/d24e064720eebcef016c.js', '50e993a4ef220e69666293e178c4efc5e9fa7e7c8ef131e21d8d1b3a6e0d60c0'],
    ['/dw/4d4ee8b4bf047aff5ddd.js', 'a659cd60e7186099eb9d0359341dbc3162588f7b751658b7f2cc4c16cee3d2e2'],
    ['/dw/023c04868b8fde55f1d8.js', 'c6a963272f6f470806d185a3a8a9e82cdb057f3f04c9c15a7b5a117464981817']
  ]);
  const add = 'navigator.serviceWorker.addEventListener("message",n)';
  const remove = 'navigator.serviceWorker.removeEventListener("message",n)';
  function patch(source) {
    const exactlyOnce = value => { const first = source.indexOf(value); return first >= 0 && source.indexOf(value, first + value.length) < 0; };
    if (!exactlyOnce(add) || !exactlyOnce(remove)) return null;
    return source.replace(add, 'navigator.serviceWorker?.addEventListener("message",n)')
      .replace(remove, 'navigator.serviceWorker?.removeEventListener("message",n)');
  }
  function cacheKeys(sourceHash) {
    const root = '/__tr-os-cache/snapchat/' + release + '/' + sourceHash;
    return [new Request(new URL(root + '/body', location.origin)), new Request(new URL(root + '/meta', location.origin))];
  }
  function eligibleHash(url) {
    if (!(url instanceof URL) || url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hostname !== 'cf-st.sc-cdn.net') return '';
    return sourceHashes.get(url.pathname) || '';
  }
  async function cachedResponse(url) {
    const sourceHash = eligibleHash(url);
    if (!sourceHash || !('caches' in window)) return null;
    const cache = await caches.open(cacheName);
    const [bodyKey, metaKey] = cacheKeys(sourceHash);
    const [body, metadataResponse] = await Promise.all([cache.match(bodyKey), cache.match(metaKey)]);
    if (!body?.body || !metadataResponse) return null;
    try {
      const metadata = await metadataResponse.json();
      if (metadata.release !== release || metadata.sourceHash !== sourceHash ||
          !Number.isFinite(metadata.savedAt) || Date.now() - metadata.savedAt > cacheMaxAge ||
          !Array.isArray(metadata.headers)) {
        await Promise.all([cache.delete(bodyKey), cache.delete(metaKey)]);
        return null;
      }
      return { body: body.body, headers: metadata.headers, status: 200, statusText: metadata.statusText || 'OK' };
    } catch {
      await Promise.all([cache.delete(bodyKey), cache.delete(metaKey)]).catch(() => {});
      return null;
    }
  }
  async function storePatchedResponse(sourceHash, original) {
    if (!(original.body instanceof Uint8Array) || original.body.byteLength > maxScriptBytes || !('caches' in window)) return;
    try {
      const cache = await caches.open(cacheName);
      const [bodyKey, metaKey] = cacheKeys(sourceHash);
      await cache.put(bodyKey, new Response(original.body.slice(), { status: 200,
        headers: { 'content-type': 'application/octet-stream' } }));
      await cache.put(metaKey, new Response(JSON.stringify({ release, sourceHash, savedAt: Date.now(),
        statusText: original.statusText || 'OK', headers: original.headers }), { status: 200,
        headers: { 'content-type': 'application/json' } }));
      const allowed = new Set([...sourceHashes.values()].flatMap(hash => cacheKeys(hash).map(key => key.url)));
      for (const key of await cache.keys()) if (!allowed.has(key.url)) await cache.delete(key);
    } catch {}
  }
  async function response(original, url, report) {
    const sourceHash = eligibleHash(url);
    if (!sourceHash) return original;
    const finish = (outcome, value) => { try { report?.(outcome); } catch {} return value; };
    if (original.status !== 200) return finish('skipped-status', original);
    if (!original.body?.tee) return finish('skipped-body', original);
    const [forward, copy] = original.body.tee();
    const fallback = { ...original, body: forward };
    const reader = copy.getReader(), chunks = [];
    let length = 0, expired = '', idleTimer, failure = 'read-error';
    const expire = reason => { expired ||= reason; Promise.resolve(reader.cancel()).catch(() => {}); };
    const timer = setTimeout(() => expire('total-timeout'), 120000);
    try {
      while (true) {
        idleTimer = setTimeout(() => expire('idle-timeout'), 15000);
        const { done, value } = await reader.read();
        clearTimeout(idleTimer);
        if (expired) return finish(expired, fallback);
        if (done) break;
        if (!(value instanceof Uint8Array) || (length += value.byteLength) > maxScriptBytes) {
          Promise.resolve(reader.cancel()).catch(() => {}); return finish('oversize', fallback);
        }
        chunks.push(value.slice());
      }
      const bytes = new Uint8Array(length);
      if (expired) return finish(expired, fallback);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      chunks.length = 0;
      failure = 'hash-error';
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), value => value.toString(16).padStart(2, '0')).join('');
      if (expired) return finish(expired, fallback);
      if (hash !== sourceHash) return finish('hash-mismatch', fallback);
      failure = 'decode-error';
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      failure = 'source-error';
      const fixed = patch(decoded);
      if (fixed === null) return finish('source-mismatch', fallback);
      failure = 'encode-error';
      const result = { ...original, body: new TextEncoder().encode(fixed),
        headers: original.headers.filter(([name]) => !/^(content-length|content-encoding|etag|digest|content-digest|content-md5)$/i.test(name)) };
      void storePatchedResponse(sourceHash, result);
      Promise.resolve(forward.cancel()).catch(() => {});
      return finish('applied', result);
    } catch { return finish(failure, fallback); }
    finally { clearTimeout(timer); clearTimeout(idleTimer); reader.releaseLock(); }
  }
  window.TR_OS_SNAP_COMPAT = { release, response, cachedResponse };
})();
