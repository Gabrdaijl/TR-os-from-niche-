(() => {
  const ping = document.getElementById('ping');
  if (!ping) return;
  let pending = false;

  async function measure() {
    if (pending || document.hidden) return;
    pending = true;
    const start = performance.now();
    try {
      const response = await fetch(location.href, {
        method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(6000)
      });
      ping.textContent = response.ok ? Math.round(performance.now() - start) : '—';
    } catch {
      ping.textContent = '—';
    } finally {
      pending = false;
    }
  }

  document.addEventListener('visibilitychange', measure);
  setInterval(measure, 15000);
  measure();
})();
