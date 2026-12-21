'use strict';
/*
 * GameHub TV: teras hub.
 * Native (MainActivity.kt) jalankan server WebSocket dan hantar event ke sini:
 *   window.onHubEvent('{"t":"open|msg|close|info", "cid":1, "data":"..."}')
 * Kita balas guna HubNative.send(cid, json).
 *
 * Protokol phone -> TV : hello | pick | lobby | input
 * Protokol TV -> phone : welcome | ui | toast | vibrate | full
 *
 * Game baru: panggil Hub.register({ id, name, icon, desc, min, max, start, onInput, onLeave, stop }).
 */

const PLAYER_COLORS = ['#ff4d6d', '#4dabf7', '#51cf66', '#fcc419', '#b197fc', '#ff922b', '#22b8cf', '#f783ac'];
const ANS_COLORS = ['#e03131', '#1971c2', '#f08c00', '#2f9e44'];
const ANS_SHAPES = ['▲', '◆', '●', '■'];
const MAX_PLAYERS = 8;

function $(s, r) { return (r || document).querySelector(s); }
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

/* Mod dev: bila dibuka dalam browser biasa (tiada HubNative), guna BroadcastChannel
   supaya tab controller (ctrl/index.html) boleh sambung untuk uji tanpa APK. */
(function devMock() {
  if (window.HubNative) return;
  const ch = new BroadcastChannel('gamehub-dev');
  window.HubNative = {
    send: (cid, json) => ch.postMessage({ to: cid, data: json }),
    kick: cid => ch.postMessage({ to: cid, kick: true }),
    info: () => JSON.stringify({ ip: location.hostname || 'dev', port: 0, name: 'Dev TV (browser)', pairingCode: '123456' }),
    randomToken: () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''),
  };
  ch.onmessage = e => {
    const m = e.data;
    if (!m || m.from !== 'ctrl') return;
    const ev = m.kind === 'msg' ? { t: 'msg', cid: m.cid, data: m.data } : { t: m.kind, cid: m.cid };
    setTimeout(() => window.onHubEvent && window.onHubEvent(JSON.stringify(ev)));
  };
  window.addEventListener('beforeunload', () => ch.postMessage({ tvGone: true }));
})();

const Hub = {
  players: [],          // { id, deviceId, cid, name, emoji, color, score, online, lastUi }
  byCid: new Map(),
  games: [],
  game: null,
  phase: 'lobby',       // lobby | game | over
  info: { name: 'TV', ip: '?', port: 0 },
  stage: null,
  _seq: 0,
  _uiSeq: 0,
  _after: new Set(),
  _timer: null,
  _toastT: 0,

  register(g) { this.games.push(g); },

  boot() {
    this.stage = $('#stage');
    try { Object.assign(this.info, JSON.parse(HubNative.info())); } catch (e) { /* abaikan */ }
    window.onHubEvent = s => {
      try { this.onEvent(typeof s === 'string' ? JSON.parse(s) : s); } catch (e) { console.error(e); }
    };
    window.hubBack = () => this.back();
    document.addEventListener('keydown', e => this.onKey(e));
    this.renderInfo();
    this.showLobby();
    this.renderPlayers();
  },

  // ---------- Event dari native ----------
  onEvent(ev) {
    if (ev.t === 'info') {
      Object.assign(this.info, ev);
      this.renderInfo();
      if (this.phase === 'lobby') this.showLobby();
      return;
    }
    if (ev.t === 'close') return this.onClose(ev.cid);
    if (ev.t === 'msg') {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && typeof m === 'object') this.onMsg(ev.cid, m);
    }
  },

  onMsg(cid, m) {
    if (m.t === 'hello') return this.hello(cid, m);
    if (!HubSecurity.command(m, this.game && this.game.id)) return;
    const p = this.byCid.get(cid);
    if (!p) return;
    if (m.t === 'pick') {
      if (p === this.host() && this.phase === 'lobby') this.startGame(m.game);
      return;
    }
    if (m.t === 'lobby') {
      if (p === this.host() && this.phase !== 'lobby') this.backToLobby();
      return;
    }
    if (m.t === 'input' && this.phase === 'game' && this.game && this.game.onInput) {
      try { this.game.onInput(p, m); } catch (e) { console.error(e); }
    }
  },

  hello(cid, m) {
    const auth = HubSecurity.authorize(this, cid, m, this.info.pairingCode);
    if (auth !== 'new' && auth !== 'resume') {
      if (auth === 'already') return;
      this.sendRaw(cid, { t: auth === 'full' ? 'full' : 'pairError' });
      try { HubNative.kick(cid); } catch (e) { /* ignore */ }
      return;
    }
    const name = String(m.name || '').trim().slice(0, 14) || 'Pemain';
    const emoji = HubSecurity.emoji(m.emoji);
    const deviceId = String(m.deviceId || ('cid-' + cid));
    let p = this.players.find(x => x.deviceId === deviceId);
    if (p) {
      // Phone yang sama sambung semula: kekalkan markah & giliran.
      if (p.cid != null && p.cid !== cid) {
        this.byCid.delete(p.cid);
        try { HubNative.kick && HubNative.kick(p.cid); } catch (e) { /* abaikan */ }
      }
      Object.assign(p, { cid, name, emoji, online: true });
    } else {
      if (this.online().length >= MAX_PLAYERS) { this.sendRaw(cid, { t: 'full' }); return; }
      const sessionToken = HubNative.randomToken();
      if (!HubSecurity.token(sessionToken)) { HubNative.kick(cid); return; }
      const used = new Set(this.players.map(x => x.color));
      p = {
        id: ++this._seq, deviceId, cid, name, emoji, sessionToken,
        color: PLAYER_COLORS.find(c => !used.has(c)) || pick(PLAYER_COLORS),
        score: 0, online: true, lastUi: null,
      };
      this.players.push(p);
    }
    this.byCid.set(cid, p);
    if (HubNative.confirmPairing) HubNative.confirmPairing(cid);
    this.sendRaw(cid, { t: 'paired', token: p.sessionToken });
    this.toast(`${p.emoji} ${p.name} masuk`);
    this.welcomeAll();
    if (this.phase === 'lobby') {
      this.lobbyUi();
    } else {
      if (p.lastUi) this.send(p, p.lastUi);
      else this.send(p, { t: 'ui', screen: 'wait', icon: '⏳', title: this.game ? this.game.name : 'Tamat',
        text: 'Game sedang berjalan. Kau akan masuk pusingan seterusnya.' });
      if (this.phase === 'game' && this.game && this.game.onJoin) {
        try { this.game.onJoin(p); } catch (e) { console.error(e); }
      }
    }
    this.renderPlayers();
  },

  onClose(cid) {
    const p = this.byCid.get(cid);
    if (!p) return;
    this.byCid.delete(cid);
    p.online = false;
    p.cid = null;
    this.toast(`${p.emoji} ${p.name} terputus`);
    if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p);
    this.welcomeAll();
    if (this.phase === 'lobby') {
      this.lobbyUi();
    } else if (this.phase === 'game') {
      if (!this.online().length) { this.backToLobby(); return; }
      if (this.game && this.game.onLeave) {
        try { this.game.onLeave(p); } catch (e) { console.error(e); }
      }
    }
    this.renderPlayers();
  },

  // ---------- Pemain ----------
  online() { return this.players.filter(p => p.online); },
  host() { return this.players.find(p => p.online) || null; },

  sendRaw(cid, obj) { try { HubNative.send(cid, JSON.stringify(obj)); } catch (e) { console.error(e); } },
  send(p, obj) {
    if (obj.t === 'ui') p.lastUi = obj;
    if (p.online && p.cid != null) this.sendRaw(p.cid, obj);
  },
  /** Hantar skrin controller. target: pemain, senarai pemain, atau '*' (semua online). */
  ui(target, obj) {
    const list = target === '*' ? this.online() : (Array.isArray(target) ? target : [target]);
    list.forEach(p => this.send(p, Object.assign({ t: 'ui', seq: ++this._uiSeq }, obj)));
  },
  toastTo(p, text) { this.send(p, { t: 'toast', text }); },
  vibrate(p, ms) { this.send(p, { t: 'vibrate', ms: ms || 60 }); },
  addScore(p, n) { p.score = Math.max(0, p.score + n); this.renderPlayers(); },

  welcomeAll() {
    const h = this.host();
    this.online().forEach(p => this.send(p, {
      t: 'welcome', tv: this.info.name,
      you: { name: p.name, emoji: p.emoji, color: p.color, isHost: p === h },
    }));
  },

  lobbyUi() {
    const h = this.host();
    if (!h) return;
    const n = this.online().length;
    this.online().forEach(p => {
      if (p === h) {
        this.ui(p, {
          screen: 'menu', title: 'Kau host! Pilih game',
          games: this.games.map(g => ({ id: g.id, name: g.name, icon: g.icon, desc: g.desc, min: g.min, ok: n >= g.min })),
        });
      } else {
        this.ui(p, { screen: 'wait', icon: '🎮', title: 'Dalam lobi', text: `Menunggu ${h.emoji} ${h.name} pilih game…` });
      }
    });
  },

  // ---------- Kitaran game ----------
  startGame(id) {
    if (this.phase !== 'lobby') return;
    const g = this.games.find(x => x.id === id);
    if (!g) return;
    const n = this.online().length;
    if (n < g.min) {
      const msg = `${g.name} perlu sekurang-kurangnya ${g.min} pemain (sekarang ${n})`;
      this.toast(msg);
      const h = this.host();
      if (h) this.toastTo(h, msg);
      return;
    }
    this.players = this.players.filter(p => p.online);
    this.players.forEach(p => { p.score = 0; p.lastUi = null; });
    this.game = g;
    this.phase = 'game';
    $('#gameTitle').textContent = `${g.icon} ${g.name}`;
    this.stage.innerHTML = '';
    this.renderPlayers();
    try { g.start(this); } catch (e) { console.error(e); this.backToLobby(); }
  },

  endGame() {
    if (this.phase !== 'game') return;
    const g = this.game;
    this.clearAll();
    try { g.stop && g.stop(); } catch (e) { console.error(e); }
    this.game = null;
    this.phase = 'over';
    const ranking = this.players.slice().sort((a, b) => b.score - a.score);
    const rankOf = p => 1 + ranking.filter(x => x.score > p.score).length;
    const h = this.host();
    this.stage.innerHTML = `<div class="center final pop">
      <div class="muted">${g.icon} ${esc(g.name)}</div>
      <h1>🏆 Keputusan</h1>
      <div class="rank">${ranking.map(p => `<div style="--c:${p.color}"><span>#${rankOf(p)}</span><span>${p.emoji}</span>
        <span class="nm">${esc(p.name)}</span><b>${p.score}</b></div>`).join('')}</div>
      <div class="muted">Host tekan "Kembali ke lobi", atau tekan OK pada remote</div></div>`;
    ranking.forEach(p => {
      const r = rankOf(p);
      this.ui(p, {
        screen: 'result', title: r === 1 ? 'Juara! 🏆' : 'Tamat!', rank: r, total: ranking.length,
        score: p.score, text: r === 1 ? 'Tahniah, kau paling hebat!' : 'Cuba lagi pusingan depan!', lobbyBtn: p === h,
      });
      this.vibrate(p, r === 1 ? 300 : 80);
    });
    this.renderPlayers();
    this.after(20000, () => { if (this.phase === 'over') this.backToLobby(); });
  },

  backToLobby() {
    this.clearAll();
    if (this.game) { try { this.game.stop && this.game.stop(); } catch (e) { console.error(e); } }
    this.game = null;
    this.players = this.players.filter(p => p.online);
    this.players.forEach(p => { p.score = 0; });
    this.showLobby();
    this.lobbyUi();
    this.renderPlayers();
  },

  back() {
    if (this.phase !== 'lobby') { this.backToLobby(); return true; }
    return false;
  },

  // ---------- Masa ----------
  after(ms, fn) {
    const id = setTimeout(() => { this._after.delete(id); try { fn(); } catch (e) { console.error(e); } }, ms);
    this._after.add(id);
    return id;
  },
  /** Satu jam undur utama yang dipapar di bar atas. */
  timer(sec, onEnd, onTick) {
    this.stopTimer();
    const el = $('#timer');
    const end = Date.now() + sec * 1000;
    let last = -1;
    const t = {
      left: () => Math.max(0, (end - Date.now()) / 1000),
      stop: () => { clearInterval(t.iv); el.classList.add('hidden'); if (this._timer === t) this._timer = null; },
    };
    const tick = () => {
      const l = Math.ceil(t.left());
      if (l !== last) {
        last = l;
        el.textContent = l;
        el.classList.toggle('low', l <= 5);
        if (onTick) { try { onTick(l); } catch (e) { console.error(e); } }
      }
      if (t.left() <= 0 && this._timer === t) {
        t.stop();
        if (onEnd) { try { onEnd(); } catch (e) { console.error(e); } }
      }
    };
    el.classList.remove('hidden');
    this._timer = t;
    t.iv = setInterval(tick, 200);
    tick();
    return t;
  },
  stopTimer() { if (this._timer) this._timer.stop(); },
  timeLeft() { return this._timer ? this._timer.left() : 0; },
  clearAll() { this._after.forEach(clearTimeout); this._after.clear(); this.stopTimer(); },

  // ---------- Paparan ----------
  showLobby() {
    this.phase = 'lobby';
    $('#gameTitle').textContent = '';
    this.stopTimer();
    const prev = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
    this.stage.innerHTML = `<div class="lobby">
      <h1>Jom main! 🎉</h1>
      <div class="sub">Host pilih game di phone, atau guna remote TV.</div>
      <div class="ggrid">${this.games.map(g => `<div class="gcard" tabindex="0" data-id="${g.id}">
        <div class="ic">${g.icon}</div><h2>${esc(g.name)}</h2><p>${esc(g.desc)}</p>
        <div class="mn">👥 ${g.min}–${g.max} pemain</div></div>`).join('')}</div>
      <div class="joinbox"><div class="ic">📱</div><div>
        Buka app <b>GameHub Controller</b> di phone (WiFi sama dengan TV). TV akan dijumpai secara auto.<br>
        <span class="muted">Kod pairing: <b>${esc(this.info.pairingCode || "------")}</b><br>Manual: ${esc(this.info.name)} · <b>${esc(this.info.ip)}:${this.info.port}</b></span>
      </div></div></div>`;
    this.stage.querySelectorAll('.gcard').forEach(c => c.addEventListener('click', () => this.startGame(c.dataset.id)));
    const f = (prev && this.stage.querySelector(`.gcard[data-id="${prev}"]`)) || this.stage.querySelector('.gcard');
    if (f) f.focus();
  },

  renderInfo() {
    $('#conninfo').textContent = `📺 ${this.info.name} · ${this.info.ip}:${this.info.port}`;
  },

  renderPlayers() {
    const h = this.host();
    let list = this.players.slice();
    const showScore = this.phase !== 'lobby';
    if (showScore) list.sort((a, b) => b.score - a.score);
    $('#plist').innerHTML = list.length ? list.map(p => `<li style="--c:${p.color}" class="${p.online ? '' : 'off'}">
      <span class="em">${p.emoji}</span><span class="nm">${esc(p.name)}${p === h ? ' 👑' : ''}</span>
      ${showScore ? `<span class="sc">${p.score}</span>` : ''}</li>`).join('')
      : '<li class="empty">Belum ada pemain.<br>Sambung guna phone 📱</li>';
  },

  toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove('show'), 2500);
  },

  // ---------- Remote TV (D-pad) ----------
  onKey(e) {
    const k = e.key;
    if (this.phase === 'lobby') {
      const cards = [...document.querySelectorAll('.gcard')];
      if (!cards.length) return;
      let i = cards.indexOf(document.activeElement);
      const cols = 4;
      const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
      if (k in moves) {
        i = i < 0 ? 0 : Math.min(cards.length - 1, Math.max(0, i + moves[k]));
        cards[i].focus();
        e.preventDefault();
      } else if (k === 'Enter' && i >= 0) {
        cards[i].click();
        e.preventDefault();
      }
    } else if (this.phase === 'over' && (k === 'Enter' || k === ' ')) {
      this.backToLobby();
      e.preventDefault();
    } else if (this.phase === 'game' && this.game && this.game.onKey) {
      this.game.onKey(e);
    }
  },
};
