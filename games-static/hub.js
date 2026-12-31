// The small bridge every embedded game uses. The server decides everything; the hub page is only told to refresh.
window.Hub = (() => {
  async function call(url, body) {
    try {
      const r = await fetch(url, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json();
      if (body && (data.solved || data.forfeited || data.view)) tellHub();
      return r.ok ? data : { error: data.error || 'Something went wrong. Try again.', status: r.status };
    } catch (e) {
      return { error: 'Can\u2019t reach the server. Check your connection and try again.', status: 0 };
    }
  }
  const tellHub = () => { if (parent !== window) parent.postMessage({ type: 'hub:refresh' }, location.origin); };
  return {
    state: (slug, stage) => call(`/api/games/${slug}/${stage}/state`),
    play: (slug, stage, action, body) => call(`/api/games/${slug}/${stage}/${action}`, body || {}),
  };
})();
