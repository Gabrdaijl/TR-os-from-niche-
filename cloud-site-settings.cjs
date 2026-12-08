'use strict';

const { classifyFailure } = require('./redis-circuit.cjs');

const KEY = 'tros:cloud:site-url:v1';
const MAX_URL_LENGTH = 2048;

function normalizeCloudUrl(value) {
  if (typeof value !== 'string') throw Object.assign(new Error('Ange en HTTPS-adress.'), { status: 400 });
  const input = value.trim();
  if (!input) return '';
  if (input.length > MAX_URL_LENGTH) throw Object.assign(new Error('Adressen är för lång.'), { status: 400 });
  let url;
  try { url = new URL(input); } catch { throw Object.assign(new Error('Ange en giltig HTTPS-adress.'), { status: 400 }); }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
    throw Object.assign(new Error('Cloud-länken måste vara en HTTPS-adress utan inloggningsuppgifter.'), { status: 400 });
  }
  return url.href;
}

function createCloudSiteSettings(storage, redisCircuit) {
  function failStorage(reason, status) {
    const code = status ? reason + '_http_' + status : reason;
    if (reason !== 'not_configured' && reason !== 'circuit_open') redisCircuit.recordFailure(code);
    throw Object.assign(new Error('Cloud-länken kunde inte sparas. Kontrollera databasanslutningen.'), { status: 503, storageReason: code });
  }

  async function command(parts) {
    if (!storage.configured) failStorage('not_configured');
    if (redisCircuit.isOpen()) failStorage('circuit_open');
    let response;
    try {
      const headers = { 'content-type': 'application/json' };
      if (storage.backend === 'rest') headers.authorization = 'Bearer ' + storage.token;
      response = await storage.request(storage.endpoint, {
        method: 'POST', redirect: 'error', headers,
        body: JSON.stringify(parts), signal: AbortSignal.timeout(parts[0] === 'GET' ? 3500 : 5000)
      });
    } catch { failStorage('network_error'); }
    if (!response.ok) {
      let message = '';
      try { message = (await response.text()).slice(0, 2048); } catch {}
      failStorage(classifyFailure(message), response.status);
    }
    let data;
    try { data = await response.json(); } catch { failStorage('invalid_response'); }
    if (data.error) failStorage(classifyFailure(data.error));
    redisCircuit.recordSuccess();
    return data.result;
  }

  async function get() {
    const value = await command(['GET', KEY]);
    return normalizeCloudUrl(typeof value === 'string' ? value : '');
  }

  async function set(value) {
    const url = normalizeCloudUrl(value);
    await command(['SET', KEY, url]);
    return url;
  }

  return Object.freeze({ get, set });
}

module.exports = { createCloudSiteSettings, normalizeCloudUrl };
