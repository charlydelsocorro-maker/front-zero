'use strict';
/* FRONT ZÉRO — [mem-watch] the server's memory, written to its log (Render › Logs). Required by server/server.js after the socket server; without it
   nothing else changes. On 6/12 Render restarted the service because it went over its 512 MB: memory flat at night, then a straight climb of about
   30 MB an hour from 9:30 to 18:20, which no local test reproduced (room churn, a page left in a match, pages left on the home screen, ADMIN › EN LIGNE).
   This file says what fills the memory next time:
   - At start: Node's version, V8's heap limit, the container's limit as Node sees it.
   - Every 10 minutes one line: rss, V8 heap used / total, buffers outside the heap, rooms, soldiers (humans / bots), sockets and what they still
     have to send; then the traffic of those 10 minutes: game connections opened, HTTP requests, the busiest paths, and how many requests the
     busiest single address made (a page stuck in a retry loop shows there). Addresses are counted in memory only, never written.
   - At once, with the 3 biggest rooms and V8's heap spaces, when rss crosses 300, 380 or 440 MB (each level once, again after 40 MB below it).
   - Above 440 MB, the sockets that have more than 1 MB waiting to be sent (a phone that no longer reads) are dropped: their messages are the
     memory most likely to run away, and the page reconnects by itself.
   No timer keeps the process alive (unref). */
const MB = 1048576, LEVELS = [300, 380, 440], EVERY_MS = 10 * 60e3, TICK_MS = 30e3, DROP_AT = 440, DROP_BUF = 1 * MB, MAX_KEYS = 5000;

module.exports = function memWatch(api) {
  const { rooms, sockets, log = console.log, now = Date.now, mem = () => process.memoryUsage() } = api;
  const crossed = new Set();
  let lastLine = -Infinity, peak = 0;       // the first line right at start
  const mb = v => Math.round(v / MB);

  /* ----- traffic of the current 10 minutes ----- */
  let conns = 0, reqs = 0; const paths = new Map(), perAddr = new Map();
  const bump = (map, k) => { if (map.has(k) || map.size < MAX_KEYS) map.set(k, (map.get(k) || 0) + 1); };
  const addrOf = req => { const f = api.trustProxy ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : ''; return f || (req.socket && req.socket.remoteAddress) || '?'; };
  if (api.server && typeof api.server.on === 'function') {
    api.server.on('request', req => { try { reqs++; const p = String(req.url || '').split('?')[0]; bump(paths, /^\/api\//.test(p) ? p.slice(0, 40) : '(files)'); bump(perAddr, addrOf(req)); } catch { /* counting only */ } });
    api.server.on('upgrade', req => { try { conns++; bump(perAddr, addrOf(req)); } catch { /* counting only */ } });
  }
  function traffic() {
    const top = [...paths].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, n]) => `${p} ${n}`).join(', ');
    let busiest = 0; for (const n of perAddr.values()) if (n > busiest) busiest = n;
    const out = `last 10 min: ${conns} game connection(s), ${reqs} request(s)${top ? ' (' + top + ')' : ''}, ${perAddr.size} address(es), busiest address ${busiest}`;
    conns = 0; reqs = 0; paths.clear(); perAddr.clear();
    return out;
  }
  function spaces() {
    try { return require('v8').getHeapSpaceStatistics().filter(s => s.space_used_size > 2 * MB).map(s => `${s.space_name.replace(/_space$/, '')} ${mb(s.space_used_size)}`).join(', '); } catch { return '?'; }
  }

  function sample() {
    const m = mem(); let humans = 0, bots = 0, socks = 0, buf = 0, bufMax = 0;
    for (const room of rooms.values()) for (const q of room.players.values()) { if (q.isBot || q.bot) bots++; else humans++; }
    for (const ws of sockets()) { socks++; const b = ws.bufferedAmount || 0; buf += b; if (b > bufMax) bufMax = b; }
    if (m.rss > peak) peak = m.rss;
    return { m, humans, bots, socks, buf, bufMax };
  }
  const line = s => `rss ${mb(s.m.rss)} MB (peak ${mb(peak)}), heap ${mb(s.m.heapUsed)}/${mb(s.m.heapTotal)} MB, outside heap ${mb(s.m.external)} MB | rooms ${rooms.size}, humans ${s.humans}, bots ${s.bots}, sockets ${s.socks}, to send ${(s.buf / MB).toFixed(1)} MB (max ${(s.bufMax / MB).toFixed(1)})`;
  function biggest() {
    return [...rooms.values()].sort((a, b) => b.players.size - a.players.size).slice(0, 3)
      .map(r => `${r.mode}${r.zs ? '/' + r.zs : ''} ${r.map} ${r.players.size} (${r.state}${r.quick ? ', quick' : ''})`).join('; ');
  }
  function tick() {
    let s; try { s = sample(); } catch (e) { return; }
    const t = now(), rss = s.m.rss / MB;
    for (const L of LEVELS) {
      if (rss >= L && !crossed.has(L)) { crossed.add(L); log(`[mem] over ${L} MB: ${line(s)} | heap spaces (MB): ${spaces()} | biggest rooms: ${biggest() || 'none'}`); }
      else if (rss < L - 40 && crossed.has(L)) crossed.delete(L);
    }
    if (rss >= DROP_AT) {
      let n = 0; for (const ws of sockets()) if ((ws.bufferedAmount || 0) > DROP_BUF) { try { ws.terminate(); n++; } catch { /* gone */ } }
      if (n) log(`[mem] ${n} socket(s) dropped: more than 1 MB waiting each`);
    }
    if (t - lastLine >= EVERY_MS) { const first = lastLine === -Infinity; lastLine = t; log('[mem] ' + line(s) + (first ? '' : ' | ' + traffic())); }
  }
  const timer = setInterval(tick, TICK_MS); if (timer.unref) timer.unref();
  if (api.limits !== false) {       // once: how far V8 lets its heap grow, and the container's own limit as Node sees it (0: none seen)
    try { const v8 = require('v8'); log(`[mem] node ${process.version}, V8 heap limit ${mb(v8.getHeapStatistics().heap_size_limit)} MB, container limit ${mb(typeof process.constrainedMemory === 'function' ? process.constrainedMemory() || 0 : 0)} MB, heap flag ${((process.execArgv.join(' ') + ' ' + (process.env.NODE_OPTIONS || '')).match(/--max[-_]old[-_]space[-_]size=[0-9]+/) || ['none'])[0]}`); } catch { /* the lines below still come */ }
  }
  tick();
  return { tick, sample, traffic, line: () => line(sample()), get peak() { return peak; }, stop: () => clearInterval(timer) };
};
