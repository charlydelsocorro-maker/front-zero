/* FRONT ZERO multiplayer client. n.remote(id, timeNow) expects performance.now() milliseconds. */
const EVENTS = ['room', 'start', 'state', 'shot', 'damage', 'death', 'respawn', 'score', 'round', 'action', 'end', 'error', 'close', 'boom', 'loot', 'prop', 'zone', 'att', 'gx', 'flow', 'fin', 'sg', 'front', 'bk', 'adm', 'maint', 'watch'];
// [admin-live] 'adm': orders written by the server for an admin (pause, freeze, teleport, notices, banners); 'maint': the maintenance state;
// 'watch': the match an admin page watches as an invisible spectator (its 'start', kept away from the menu's 'start').
// While watching, this page sends nothing that plays: only these (and only these request forms) leave the socket.
const WATCH_OK = new Set(['ping', 'watch', 'unwatch', 'prop', 'sg', 'action']);
const watchOk = o => WATCH_OK.has(o.t) && (o.t !== 'prop' || o.a === 'req') && (o.t !== 'sg' || o.a === 'req') && (o.t !== 'action' || o.type === 'zone_setup');
const SEND_INTERVAL = 50, INTERP_DELAY = 100, MIN_DELAY = 90, MAX_DELAY = 240, MAX_EXTRAPOLATE = 100, COAST = 0.07, BUFFER = 24, SNAP_DIST = 8, PING_MS = 2000;
const WAKE_MS = 75000, WAKE_RETRY_MS = 2500;   // a free host sleeps when idle and can take up to a minute to answer

const clock = () => performance.now();
const lerp = (a, b, t) => a + (b - a) * t;
function lerpAngle(a, b, t) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}
// Set at publish time (<meta name="fz-server">) when the page and the game server live on different hosts.
function hostedServer() {
  if (typeof document === 'undefined') return '';
  const m = document.querySelector('meta[name="fz-server"]');
  return (m && m.content) || '';
}
function defaultUrl() {
  if (typeof location === 'undefined') return 'ws://localhost:8080/ws';
  return hostedServer() || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

const syncModule = import('./net-sync.js?v=rc10.23').catch(() => null);       // compact protocol: without it the game stays in JSON

export function createNet(url) {
  const target = url || defaultUrl();
  const handlers = new Map(EVENTS.map(e => [e, new Set()]));
  const buffers = new Map();
  const pings = [];
  let stopWake = null;
  let ws = null, connecting = null, pingTimer = 0, stateTimer = 0, lastState = -Infinity, pendingState = null, offset = 0;

  // [admin-live] While this page watches a match, its stream reaches only the listeners added since (the engine and the mode of that match):
  // the menu, the vote screens, the bots and the front, listening since the start, never see a room this page is not in.
  const ALWAYS = new Set(['adm', 'maint', 'watch', 'error', 'close']);
  let regSeq = 0;
  const emit = (event, data) => {
    if (n.mute && n.mute(event, data)) return;       // bots-sim.js: the shots of the bots this client simulates come back from the server, already drawn here
    const only = n.watching && !ALWAYS.has(event) ? n.watchSeq : -1;
    for (const h of [...handlers.get(event)]) {
      if (h.seq <= only) continue;
      try { h.fn(data); } catch (e) { console.error(`[net] "${event}" handler failed`, e); }
    }
  };
  const isOpen = () => !!ws && ws.readyState === WebSocket.OPEN;
  const raw = o => { if (n.watching && !watchOk(o)) return; if (isOpen()) ws.send(JSON.stringify(o)); };
  const send = o => {
    if (isOpen() && n.id) raw(o);
    else emit('error', { code: 'not_connected' });
  };
  const withConnection = o => {
    n.connect().then(() => raw(o), () => { /* connect() already emitted the error */ });
  };
  function stopTimers() {
    clearInterval(pingTimer); clearTimeout(stateTimer);
    pingTimer = 0; stateTimer = 0; pendingState = null; lastState = -Infinity;
  }
  function ping() { raw({ t: 'ping', c: clock() }); }
  function onPong(m) {
    const now = clock(), rtt = now - m.c;
    if (rtt < 0) return;
    pings.push({ rtt, offset: m.ts + rtt / 2 - now, at: now });
    if (pings.length > 8) pings.shift();
    const best = pings.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    offset = best.offset; n.rtt = rtt; lastPong = now;
  }
  function pushSnapshot(s, ts) {
    let b = buffers.get(s.id);
    if (!b) buffers.set(s.id, b = []);
    if (b.length && ts <= b[b.length - 1].ts) return;
    b.push({ ...s, ts });
    if (b.length > BUFFER) b.shift();
  }
  // Playback clock of the remote players: the server clock estimate is slewed (a new best ping must not move everybody at once)
  // and the delay follows the real lateness of the packets, so a late one is waited for instead of guessed and corrected.
  let clockS = NaN, lastRemote = 0, delayS = INTERP_DELAY, latePeak = 0, lastArrival = 0;
  function noteArrival(ts) {
    const now = clock(), late = now + (clockS === clockS ? clockS : offset) - ts;
    latePeak = Math.max(late, latePeak - (now - lastArrival) * 0.012); lastArrival = now;
  }
  function playbackTime(now) {
    const step = Math.min(100, Math.max(0, now - lastRemote)); lastRemote = now;
    if (!(clockS === clockS) || Math.abs(offset - clockS) > 250) clockS = offset;
    else { const m = step * 0.03, d = offset - clockS; clockS += d > m ? m : d < -m ? -m : d; }
    const want = Math.min(MAX_DELAY, Math.max(MIN_DELAY, latePeak + 16)), r = step * (want > delayS ? 0.12 : 0.02), e = want - delayS;
    delayS += e > r ? r : e < -r ? -r : e;
    return now + clockS - delayS;
  }
  const outs = new Map();
  function sampleRemote(b, at, o) {
    const last = b[b.length - 1];
    if (at >= last.ts) {       // nothing newer yet: coast, slowing down, so a player who stopped is not carried past the spot and pulled back
      const t = Math.min(at - last.ts, MAX_EXTRAPOLATE) / 1000, d = t < 0.05 ? t : 0.05 + COAST * (1 - Math.exp(-(t - 0.05) / COAST));
      Object.assign(o, last); o.x = last.x + last.vx * d; o.z = last.z + last.vz * d;
      return;
    }
    if (at <= b[0].ts) { Object.assign(o, b[0]); return; }
    let i = b.length - 2;
    while (i > 0 && b[i].ts > at) i--;
    const a = b[i], c = b[i + 1];
    if (Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z) > SNAP_DIST) { Object.assign(o, c); return; }
    const k = (at - a.ts) / (c.ts - a.ts), h = (c.ts - a.ts) / 1000, cx = (c.x - a.x) / h, cz = (c.z - a.z) / h;
    Object.assign(o, c); o.ts = at;
    o.x = hermite(a.x, c.x, tangent(a.vx, cx) * h, tangent(c.vx, cx) * h, k);       // speed stays continuous across snapshots
    o.z = hermite(a.z, c.z, tangent(a.vz, cz) * h, tangent(c.vz, cz) * h, k);
    o.y = lerp(a.y, c.y, k); o.vx = lerp(a.vx, c.vx, k); o.vz = lerp(a.vz, c.vz, k);
    o.yaw = lerpAngle(a.yaw, c.yaw, k); o.pitch = lerp(a.pitch, c.pitch, k);
  }
  const tangent = (v, chord) => (typeof v === 'number' && Math.abs(v - chord) < 2.5 ? v : chord);   // a wall hit or a stop: the reported speed no longer describes the segment
  function hermite(p0, p1, m0, m1, t) {
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
  }
  function pruneBuffers(players) {
    const ids = new Set(players.map(p => p.id));
    for (const id of buffers.keys()) if (!ids.has(id)) buffers.delete(id);
  }
  // Drops of the running match: they can arrive while this client is still loading the map, the engine reads them once it is ready.
  const lootItems = new Map();
  function lootMirror(m) {
    if (m.op === 'clear' || m.op === 'sync') lootItems.clear();
    if (m.op === 'add' || m.op === 'sync') { const at = clock(); for (const d of m.items || []) lootItems.set(d.id, { ...d, at }); }
    else if (m.op === 'del') { for (const id of m.ids || []) lootItems.delete(id); }
    else if (m.op === 'upd') { const d = lootItems.get(m.id); if (d) { d.a = m.a; d.r = m.r; } }
  }
  // What each player has mounted on the weapons they carry (room snapshots for late joiners, 'att' messages after that).
  const attMap = new Map();
  function attRead(players) { if (Array.isArray(players)) for (const q of players) { if (q && q.att && typeof q.att === 'object') attMap.set(q.id, q.att); if (q && q.fin && typeof q.fin === 'object') finMap.set(q.id, q.fin); if (q && typeof q.fit === 'string') fitMap.set(q.id, q.fit); } }
  const finMap = new Map();       // weapon finishes of the other players, same path as the attachments
  const fitMap = new Map();       // premium outfit of the other players (cosmetic, ids validated by the server)
  const botFits = new Map();      // outfits the server dealt to the bots of this match (room view `bf`, bot-outfits-rules.js); kept until the next match starts
  let wire = null, lastPong = 0;
  function startWire(sock) {
    syncModule.then(mod => {
      if (!mod || ws !== sock || !isOpen()) return;
      wire = mod.createWire({ socket: () => (isOpen() ? ws : null), myId: () => n.id, hostId: () => (n.room ? n.room.hostId : null), sendJson: raw, pushSnapshot, noteArrival, emit, wantsState: () => handlers.get('state').size > 0, quality: () => n.quality() });       // quality: ping and view delay for the server's lag compensation
      raw({ t: 'nc', v: mod.WIRE_VERSION });
    }).catch(e => console.warn('[net] compact protocol off', e));
  }
  function onMessage(ev) {
    if (typeof ev.data !== 'string') { if (wire) { try { wire.onFrame(ev.data); } catch (e) { console.warn('[net] bad frame', e); } } return; }
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    switch (m.t) {
      case 'nc': if (wire) wire.onAck(m); return;
      case 'nd': if (wire) wire.onDict(m); return;
      case 'welcome': if (m.nc >= 1) startWire(ev.target); n.lootOk = m.loot === 1; n.propsOk = m.props === 1; n.zoneOk = m.zone === 1; n.sabOk = m.sab === 1; /* [sabotage] */ n.sqOk = m.sq === 1; n.zoneMax = m.z50 > 12 ? m.z50 : 0; n.zoneHumans = m.zh > 0 ? m.zh : 12; n.attOk = m.att === 1; n.att2Ok = m.att2 === 1; n.finOk = m.fin === 1; n.fitOk = m.fit === 1; n.xwOk = m.xw === 1; n.gxOk = m.gx === 1; n.bkOk = m.bk === 1; n.flowOk = m.mf === 1; n.sgOk = m.sg === 1; n.fallOk = m.fall === 1; /* [chute] */ n.pubOk = m.pub === 1; n.btOk = m.bt === 1; n.frontOk = m.front === 1; n.liveOk = m.al === 1; n.rel = typeof m.rel === 'string' ? m.rel : null; if (m.mt && typeof m.mt === 'object') { n.maint = m.mt; emit('maint', m.mt); } if (n.frontOk) emit('front', { op: 'hello' }); return;       // living front (front-ui.js answers with its identity)
      case 'att': if (typeof m.id === 'string' && m.w && typeof m.w === 'object') attMap.set(m.id, m.w); break;
      case 'fin': if (typeof m.id === 'string' && m.w && typeof m.w === 'object') finMap.set(m.id, m.w); break;
      case 'fit': if (typeof m.id === 'string') { if (typeof m.o === 'string') fitMap.set(m.id, m.o); else fitMap.delete(m.id); } return;
      case 'loot': lootMirror(m); break;
      case 'pong': return onPong(m);
      case 'states':
        noteArrival(m.ts);
        for (const s of m.s) {
          if (s.id === n.id) continue;
          pushSnapshot(s, m.ts);
          emit('state', { ...s, ts: m.ts });
        }
        return;
      case 'room':
        n.room = m; pruneBuffers(m.players); attRead(m.players);
        break;
      case 'start':
        if (m.watch === 1) { if (!n.watching) return; n.watchRoom = m; }       // [admin-live] the watched match goes to 'watch' below, never to the menu's 'start'
        attRead(m.players); botFits.clear();
        n.room = m; buffers.clear(); outs.clear(); n.lastRound = null; n.lastScore = null; lootItems.clear(); n.life = m.life | 0;
        break;
      // The match's first 'round' and 'score' arrive while the client is still loading the map: keep the latest for a late replay.
      case 'round': n.lastRound = { ...m, at: clock() }; break;
      case 'score': n.lastScore = { ...m, at: clock() }; break;
      case 'end': n.lastRound = null; n.lastScore = null; lootItems.clear(); break;
      case 'adm':       // [admin-live] the server's orders; a paused match is remembered for a page still loading the map
        if (m.op === 'pause') n.admPause = m.on === 1 ? { reason: typeof m.reason === 'string' ? m.reason : '', at: m.at } : null;
        else if (m.op === 'watch_end') { n.watching = false; n.watchRoom = null; }
        break;
      case 'maint': n.maint = m; if (typeof m.rel === 'string') n.rel = m.rel; break;
      case 'respawn':
        buffers.delete(m.id); outs.delete(m.id);
        if (m.id === n.id && m.life) n.life = m.life;
        break;
    }
    if (handlers.has(m.t)) {
      const { t, ...data } = m;
      emit(t === 'start' && m.watch === 1 ? 'watch' : t, data);
    }
  }

  /** [cinquante] Zone size of this page (2..50, default 50): the same preference as the solo menu. */
  const zoneAsk = mode => { if (!/^zone/.test(String(mode || ''))) return null; let v = 50; try { const s = Number(localStorage.getItem('frontzero.zoneN')); if (Number.isInteger(s) && s >= 2 && s <= 50) v = s; } catch { /* storage unavailable */ } return { zs: v }; };
  const n = {
    id: null, room: null, rtt: 0, lastRound: null, lastScore: null, url: target,
    get connected() { return isOpen() && !!n.id; },

    connect() {
      if (n.connected) return Promise.resolve(n);
      if (connecting) return connecting;
      connecting = new Promise((resolve, reject) => {
        let settled = false, retry = 0;
        const wakes = target === hostedServer(), until = wakes ? clock() + WAKE_MS : 0;
        const fail = code => {
          if (settled) return;
          settled = true; connecting = null; stopWake = null;
          clearTimeout(retry); clearTimeout(limit);
          emit('error', { code });
          reject(new Error(code));
        };
        const limit = wakes ? setTimeout(() => { const s = ws; fail('connect_failed'); if (s) s.close(); }, WAKE_MS) : 0;
        stopWake = () => fail('connect_failed');
        const attempt = () => {
          const sock = ws = new WebSocket(target);
          sock.binaryType = 'arraybuffer';
          let down = false;
          const lost = () => {
            if (settled || down) return;
            down = true;
            if (clock() < until) retry = setTimeout(attempt, WAKE_RETRY_MS);
            else fail('connect_failed');
          };
          const onWelcome = ev => {
            let m;
            try { m = JSON.parse(ev.data); } catch { return; }
            if (m.t !== 'welcome' || settled) return;
            settled = true; connecting = null; stopWake = null;
            clearTimeout(limit);
            sock.removeEventListener('message', onWelcome);
            n.id = m.id; offset = m.ts - clock(); pings.length = 0;
            ping();
            pingTimer = setInterval(ping, PING_MS);
            resolve(n);
          };
          sock.addEventListener('message', onWelcome);
          sock.addEventListener('message', onMessage);
          sock.addEventListener('error', lost);
          sock.addEventListener('close', ev => {
            lost();
            if (!settled || ws !== sock) return;   // still waking up: the next attempt takes over
            stopTimers(); wire = null;
            ws = null; n.id = null; n.room = null; n.lastRound = null; n.lastScore = null; buffers.clear(); n.watching = false; n.watchRoom = null; n.admPause = null;
            emit('close', { code: ev.code, reason: ev.reason });
          });
        };
        attempt();
      });
      return connecting;
    },
    disconnect() {
      stopTimers();
      if (stopWake) stopWake();
      if (ws) ws.close(1000, 'leave');
    },

    // extra: public room, bots, target size ({pub, bots, bz}) or a join from the public list ({ls}); joinCaps: what this client can do (bots-sim.js sets {bc: 1}). Older servers ignore both.
    // [cinquante] z50: this page runs Zone matches of up to 50 soldiers; zs: the Zone size asked for (menu, frontzero.zoneN). Older servers ignore both.
    // [bombe-eco] be: this page plays Bombe with the solde, the purchases and the carried bomb (server.js: a Bombe match with only such pages). Older servers ignore it.
    createRoom({ name, mode, map, ...extra } = {}) { withConnection({ t: 'create', name, mode, map, zv: 1, z50: 1, be: 1, ...zoneAsk(mode), ...(n.flowClient ? { mf: 1 } : null), ...n.joinCaps, ...extra }); },
    joinRoom(code, name, extra) { withConnection({ t: 'join', code, name, zv: 1, z50: 1, be: 1, ...(n.flowClient ? { mf: 1 } : null), ...n.joinCaps, ...(extra || null) }); },
    /** Quick play (room-list.js): connects if needed, then asks the server for the best public room of a mode. Only when the server announced it. */
    quickPlay({ name, mode, map, mp } = {}) {       // connect() resolves inside the 'welcome' event, before onMessage has read its flags: look at them one turn later
      const pref = Array.isArray(mp) && mp.length ? { mp: mp.slice(0, 32) } : null;       // [play-picker] the maps chosen for quick play (room-list.js); an older server ignores it
      n.connect().then(() => setTimeout(() => { if (n.pubOk) raw({ t: 'quick', name, mode, map, zv: 1, z50: 1, be: 1 /* [bombe-eco] */, ...zoneAsk(mode), ...(n.flowClient ? { mf: 1 } : null), ...n.joinCaps, ...pref }); else emit('error', { code: 'no_public' }); }, 0), () => { /* connect() already emitted the error */ });
    },
    /** Room options, bot reports and measurements (room-list.js, net-bots.js): only on a server that announced them. */
    sendRoomOpts(o) { if (n.pubOk && isOpen() && n.id) raw({ t: 'ro', ...o }); },
    sendBots(o) { if (n.btOk && isOpen() && n.id) raw({ t: 'bt', ...o }); },
    sendPerf(o) { if (n.btOk && isOpen() && n.id) raw({ t: 'bp', ...o }); },
    joinCaps: {}, pubOk: false, btOk: false, mute: null,
    setReady(v) { send({ t: 'ready', v: !!v }); },
    setTeam(t) { send({ t: 'team', team: t }); },
    setConfig({ mode, map } = {}) { send({ t: 'config', mode, map }); },
    startMatch() { send({ t: 'start' }); },

    sendState({ x, y, z, yaw, pitch, vx, vz, weapon, crouch }) {
      if (!isOpen() || !n.id || n.watching) return;
      pendingState = { t: 'state', x, y, z, yaw, pitch, vx, vz, weapon, crouch: !!crouch };
      const wait = SEND_INTERVAL - (clock() - lastState);
      const flush = () => {
        stateTimer = 0;
        if (!pendingState) return;
        lastState = clock();
        if (wire && wire.active) wire.sendState(pendingState, lastState);
        else if (isOpen() && ws.bufferedAmount < 16384) raw(pendingState);       // congested: this position is stale before it leaves
        pendingState = null;
      };
      if (wait <= 0) { clearTimeout(stateTimer); flush(); }
      else if (!stateTimer) stateTimer = setTimeout(flush, wait);
    },
    // k: 'p' projectile, 't' thrown, 'm' melee (absent = hitscan). pid and the optional velocity let the other clients mirror the projectile.
    sendShot({ ox, oy, oz, dx, dy, dz, weapon, k, pid, vx, vy, vz }) {
      const m = { t: 'shot', ox, oy, oz, dx, dy, dz, weapon };
      if (k) { m.k = k; if (pid) m.pid = pid; if (typeof vx === 'number') { m.vx = vx; m.vy = vy; m.vz = vz; } }
      send(m);
    },
    // splash: the hit comes from the blast of our last reported detonation (sendBoom), not from a direct hit.
    sendHit({ target, damage, head, weapon, splash }) { const m = { t: 'hit', target, damage, head: !!head, weapon }; if (splash) m.splash = true; send(m); },
    /** Detonation of one of our own projectiles. The server relays it ('boom' event: {id, x, y, z, weapon, pid}) and validates the splash hits that follow against it. */
    sendBoom({ x, y, z, weapon, pid }) { send({ t: 'boom', x, y, z, weapon, pid: pid || 0 }); },
    sendAction(type, data) { if (n.watching) { if (type === 'zone_setup') raw({ t: 'action', type, data }); return; } if (wire && wire.active && isOpen() && n.id && wire.sendAction(type, data)) return; send({ t: 'action', type, data }); },
    /** [admin-live] Watch a running match as an invisible spectator (an admin page: the server checks the account session in joinCaps.acct). */
    liveOk: false, watching: false, watchRoom: null, admPause: null, maint: null, rel: null,
    watchSeq: 0,
    watchMatch(code) { n.watching = true; n.watchSeq = regSeq; n.watchRoom = null; n.admPause = null; withConnection({ t: 'watch', code: String(code || '').toUpperCase(), acct: n.joinCaps && n.joinCaps.acct }); },
    unwatch() { const was = n.watching; n.watching = false; n.watchRoom = null; n.admPause = null; if (was && isOpen()) ws.send(JSON.stringify({ t: 'unwatch' })); },
    /** Connection quality for the HUD indicator. */
    quality() { const now = clock(); let lo = Infinity, hi = 0, hi2 = 0, k = 0; for (const p of pings) { if (p.at < n.qualSince) continue; k++; if (p.rtt < lo) lo = p.rtt; if (p.rtt > hi) { hi2 = hi; hi = p.rtt; } else if (p.rtt > hi2) hi2 = p.rtt; } return { connected: n.connected, rtt: n.rtt, jitter: k > 2 ? hi2 - lo : 0, pongAge: lastPong ? now - lastPong : 0, delay: delayS, binary: !!(wire && wire.active) }; },       // jitter leaves out the highest of the last 8 pings and the ones before n.qualSince (net-hud.js: the match start, after the load): a pong read late after a stalled frame is not jitter of the link
    // Loot (only when this server announced it in 'welcome'; an older server would count these as bad messages).
    lootOk: false, life: 0,
    sendInv(w, g) { if (n.lootOk && isOpen() && n.id) raw({ t: 'inv', l: n.life, w, g }); },
    sendTake(id, swap) { if (n.lootOk && isOpen() && n.id) raw({ t: 'take', id, swap: !!swap }); },
    // Attachments (only when this server announced them in 'welcome').
    attOk: false, att2Ok: false,       // att2: the server knows the second wave of accessories (attachments.js ATT_V1 lists the first)
    sendAtt(w) { if (n.attOk && isOpen() && n.id) raw({ t: 'att', w }); },
    attOf(id, weapon) { const m = attMap.get(id); return m && Array.isArray(m[weapon]) ? m[weapon] : []; },
    // Weapon finishes (only when this server announced them in 'welcome'). Sending once, even empty, also asks to receive the others'.
    finOk: false,
    sendFin(w) { if (n.finOk && isOpen() && n.id) raw({ t: 'fin', w }); },
    // Premium outfit (only when this server announced it in 'welcome').
    fitOk: false,
    sendFit(o) { if (n.fitOk && isOpen() && n.id) raw({ t: 'fit', o: o || null }); },
    fitOf(id) { const bf = n.room && n.room.bf; if (bf && typeof bf === 'object' && typeof bf[id] === 'string') botFits.set(id, bf[id]); return fitMap.get(id) || botFits.get(id) || null; },
    finOf(id, weapon) { const m = finMap.get(id); return m && typeof m[weapon] === 'string' ? m[weapon] : null; },
    finIds() { const out = new Set(); for (const m of finMap.values()) for (const k of Object.keys(m)) if (typeof m[k] === 'string') out.add(m[k]); return [...out]; },
    // World props (doors, glass, drums): only when this server announced them in 'welcome'.
    propsOk: false,
    sendProp(o) { if (n.propsOk && isOpen() && n.id) raw({ t: 'prop', ...o }); },
    // Equipment (only when this server announced it in 'welcome').
    gxOk: false,
    sendGear(o) { if (n.gxOk && isOpen() && n.id) raw({ t: 'gx', ...o }); },
    // Breachable walls (only when this server announced them in 'welcome').
    bkOk: false,
    sendBreach(o) { if (n.bkOk && isOpen() && n.id) raw({ t: 'bk', ...o }); },
    // End-of-match flow (match-flow.js sets flowClient once it is installed; the server announces it in 'welcome').
    flowOk: false, flowClient: false,
    sendFlow(o) { if (n.flowOk && isOpen() && n.id) raw({ t: 'flow', ...o }); },
    // Spawn protection (only when this server announced it in 'welcome'; engine-guard.js asks who is protected once it has loaded).
    sgOk: false,
    sendGuard(o) { if (n.sgOk && isOpen() && n.id) raw({ t: 'sg', ...o }); },
    // [chute] Fall damage (only when this server announced it in 'welcome'): the landing {h, x, y, z}; the server checks it and sends the damage (engine-fall.js).
    fallOk: false,
    sendFall(o) { if (n.fallOk && isOpen() && n.id) raw({ t: 'fl', h: o.h, x: o.x, y: o.y, z: o.z }); },
    // Living front (only when this server announced it in 'welcome'): the signed front identity of this player (front-ui.js).
    frontOk: false,
    sendFront(o) { if (n.frontOk && isOpen() && n.id) raw({ t: 'fid', ...o }); },
    /** [front-direct] The front match of a territory (front-war.js joins or creates it): {map, name, cls}. Only after the server's front 'me' said fq. */
    frontPlay(o) { if (n.frontOk && isOpen() && n.id) raw({ zv: 1, ...n.joinCaps, ...o, t: 'fq' }); else emit('error', { code: 'not_connected' }); },
    /** [admin-live] A guest page confirms the admin edits it applied (guest-link.js): {ids}. */
    sendGuest(o) { if (isOpen() && n.id) raw({ t: 'gack', ...o }); },
    /** The drops currently on the map, with their remaining lifetime. */
    lootNow() { const now = clock(), out = []; for (const d of lootItems.values()) out.push({ ...d, ttl: Math.max(0, d.ttl - (now - d.at)) }); return out; },

    on(event, fn) {
      if (!handlers.has(event)) throw new Error(`Unknown net event: ${event}`);
      const h = { fn, seq: ++regSeq };
      handlers.get(event).add(h);
      return () => handlers.get(event).delete(h);
    },

    remote(id, timeNow = clock()) {
      const b = buffers.get(id);
      if (!b || !b.length) return null;
      const at = playbackTime(timeNow);
      let o = outs.get(id); if (!o) outs.set(id, o = { _t: -1, _x: 0, _z: 0, _ex: 0, _ez: 0 });       // one result object per player: called every frame
      sampleRemote(b, at, o);
      // A late packet can move the sampled path by a few cm at once: that gap is absorbed over ~90 ms instead of shown as a jump.
      const dts = o._t < 0 ? 0 : Math.min(0.2, Math.max(0, timeNow - o._t) / 1000), tx = o.x, tz = o.z;
      if (o._t < 0 || Math.hypot(tx - o._x, tz - o._z) > SNAP_DIST * 0.5) { o._ex = o._ez = 0; }
      else {
        const fade = Math.exp(-dts / 0.09), jx = tx - o._x - (o.vx || 0) * dts, jz = tz - o._z - (o.vz || 0) * dts;
        o._ex *= fade; o._ez *= fade;
        if (jx * jx + jz * jz > 0.0009) { o._ex -= jx; o._ez -= jz; }
      }
      o._t = timeNow; o._x = tx; o._z = tz; o.x = tx + o._ex; o.z = tz + o._ez;
      return o;
    },
  };
  return n;
}
