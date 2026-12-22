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

const ANS_COLORS = ['#e03131', '#1971c2', '#f08c00', '#2f9e44'];
const ANS_SHAPES = ['▲', '◆', '●', '■'];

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

const network = HubNetwork.create(window.HubNative);
const Hub = {
  network,
  session: new SessionManager({ randomToken: () => network.randomToken(), kick: cid => network.kick(cid) }),
  registry: new GameRegistry(),
  // Compatibility facade: existing Classic games still use h.players, h.online(), h.ui(), etc.
  get players() { return this.session.players; },
  get byCid() { return this.session.byCid; },
  get games() { return this.registry.list(); },
  game: null,
  phase: 'lobby',       // lobby | game | over
  info: { name: 'TV', ip: '?', port: 0 },
  stage: null,
  _uiSeq: 0,
  _after: new Set(),
  _timer: null,
  _toastT: 0,

  register(g) { this.registry.register(g); },

  boot() {
    this.stage = $('#stage');
    try { Object.assign(this.info, this.network.info()); } catch (e) { /* abaikan */ }
    this.network.bind(window, ev => this.onEvent(ev));
    window.hubBack = () => this.back();
    document.addEventListener('keydown', e => this.onKey(e));
    this.renderInfo();
    this.showLobby();
    this.restore();
    this.renderPlayers();
  },

  checkpoint() {
    try {
      const store = window.localStorage;
      if (!store) return;
      if (this.phase === 'lobby') return store.removeItem('match-v2');
      const players = this.players.map(({ id, deviceId, name, emoji, color, sessionToken, score }) =>
        ({ id, deviceId, name, emoji, color, sessionToken, score }));
      store.setItem('match-v2', JSON.stringify({ at: Date.now(), game: this.matchId, players }));
    } catch (e) { reportFault('storage'); }
  },

  restore() {
    try {
      const store = window.localStorage;
      if (!store) return;
      const saved = JSON.parse(store.getItem('match-v2'));
      if (!saved) return;
      const { at, game, players } = saved;
      if (!Number.isFinite(at) || Date.now() < at || Date.now() - at > 1800000 ||
          !this.registry.get(game) || !Array.isArray(players) || !players.length || players.length > MAX_PLAYERS ||
          !players.every(p => HubSecurity.token(p.sessionToken) && Number.isSafeInteger(p.id) &&
            Number.isFinite(p.score) && PLAYER_COLORS.includes(p.color))) return store.removeItem('match-v2');
      this.session.players = players.map(p => ({ ...p, online: false, cid: null }));
      this.session.seq = Math.max(...players.map(p => p.id));
      this.matchId = game;
      this.results(this.registry.get(game));
    } catch (e) { reportFault('storage'); }
  },

  // A disconnected controller may have missed a change of turn or role.
  turn() {
    const g = this.game;
    return g && [g.id, g.phase, g.r, g.i, g.w, g.round].join('/');
  },

  // ---------- Event dari native ----------
  onEvent(ev) { return HubProtocol.handleEvent(this, ev); },
  onMsg(cid, m) { return HubProtocol.route(this, cid, m); },
  updateInfo(ev) {
    Object.assign(this.info, ev);
    this.renderInfo();
    if (this.phase === 'lobby') this.showLobby();
  },

  hello(cid, m) {
    const result = this.session.join(cid, m, this.phase, this.info.pairingCode);
    if (!result.player) {
      if (result.status === 'already') return;
      if (result.status !== 'tokenError') this.sendRaw(cid, { t: result.status === 'full' ? 'full' : 'pairError' });
      this.network.kick(cid);
      return;
    }
    const p = result.player;
    this.network.confirm(cid);
    this.checkpoint();
    this.sendRaw(cid, { t: 'paired', v: 2, sid: p.sid, token: p.sessionToken });
    this.toast(`${p.emoji} ${p.name} masuk`);
    this.welcomeAll();
    if (this.phase === 'lobby') {
      this.lobbyUi();
    } else {
      if (this.phase === 'over') {
        const result = p.lastUi || { screen: 'result', title: 'Tamat', rank: this.players.length, total: this.players.length };
        this.ui(p, { ...result, lobbyBtn: p === this.host() });
      } else if (p.lastUi && p.turn === this.turn()) this.resumeUi(p);
      else this.ui(p, { screen: 'wait', icon: '⏳', title: this.game ? this.game.name : 'Tamat',
        text: 'Game sedang berjalan. Kau akan masuk pusingan seterusnya.' });
      if (this.phase === 'game' && this.game && this.game.onJoin) {
        try { this.game.onJoin(p); } catch (e) { reportFault('game'); }
      }
    }
    this.renderPlayers();
  },

  resumeUi(p) {
    const g = this.game;
    const ui = { ...p.lastUi };
    if (g.id === 'quiz' && g.phase === 'ask' && g.answers.has(p.id)) {
      return this.ui(p, { screen: 'wait', title: 'Jawapan diterima' });
    }
    if (ui.phase === 'go' && g.id === 'ghost') {
      const state = g.ps(p);
      ui.gone = [...state.dead, ...state.hurtSet];
      ui.kills = state.dead.size;
      ui.elapsed = Math.max(0, ui.dur - this.timeLeft());
    }
    if (ui.phase === 'go' && g.id === 'carar') {
      const { x, y, a, stars } = g.ps(p);
      ui.car = { x, y, a, stars };
      ui.dur = this.timeLeft();
    }
    this.ui(p, ui);
  },

  onClose(cid) {
    const p = this.session.disconnect(cid, this.phase);
    if (!p) return;
    this.toast(`${p.emoji} ${p.name} terputus`);
    this.welcomeAll();
    if (this.phase === 'lobby') {
      this.lobbyUi();
    } else if (this.phase === 'game') {
      if (!this.online().length) return this.renderPlayers();
      if (this.game && this.game.onLeave) {
        // Allow a short Wi-Fi interruption before forfeiting a private role.
        const g = this.game;
        const sid = p.sid;
        const notify = () => {
          if (p.sid === sid && !p.online && this.game === g && this.online().length) g.onLeave(p);
        };
        if (g.id === 'draw' || g.id === 'impostor') this.after(5000, notify);
        else notify();
      }
    }
    this.renderPlayers();
  },

  // ---------- Pemain ----------
  online() { return this.session.online(); },
  host() { return this.session.host(); },

  sendRaw(cid, obj) { this.network.send(cid, obj); },
  send(p, obj) {
    if (obj.t === 'ui') {
      p.turn = this.turn();
      p.lastUi = obj = { ...obj, seq: ++this._uiSeq, score: p.score, game: this.matchId, state: this.phase };
    }
    if (p.online && p.cid != null) this.sendRaw(p.cid, obj);
  },
  /** Hantar skrin controller. target: pemain, senarai pemain, atau '*' (semua online). */
  ui(target, obj) {
    const list = target === '*' ? this.online() : (Array.isArray(target) ? target : [target]);
    list.forEach(p => this.send(p, { t: 'ui', ...obj }));
  },
  toastTo(p, text) { this.send(p, { t: 'toast', text }); },
  vibrate(p, ms) { this.send(p, { t: 'vibrate', ms: ms || 60 }); },
  addScore(p, n) { this.session.addScore(p, n); this.checkpoint(); this.renderPlayers(); },

  welcomeAll() {
    const h = this.host();
    if (this.phase === 'over' && h && h.lastUi && !h.lastUi.lobbyBtn)
      this.ui(h, { ...h.lastUi, lobbyBtn: true });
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
    const g = this.registry.get(id);
    if (!g) return;
    const n = this.online().length;
    if (n < g.min) {
      const msg = `${g.name} perlu sekurang-kurangnya ${g.min} pemain (sekarang ${n})`;
      this.toast(msg);
      const h = this.host();
      if (h) this.toastTo(h, msg);
      return;
    }
    this.session.pruneOffline();
    this.session.resetScores(true);
    this.game = g;
    this.phase = 'game';
    this.matchId = id;
    this.checkpoint();
    $('#gameTitle').textContent = `${g.icon} ${g.name}`;
    this.stage.innerHTML = '';
    this.renderPlayers();
    try { g.start(this); } catch (e) { reportFault('game'); this.backToLobby(); }
  },

  endGame() {
    if (this.phase !== 'game') return;
    const g = this.game;
    this.clearAll();
    try { g.stop && g.stop(); } catch (e) { reportFault('game'); }
    this.game = null;
    this.results(g);
  },

  results(g) {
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
    this.after(20000, () => {
      if (this.phase === 'over' && this.online().length === this.players.length) this.backToLobby();
    });
  },

  backToLobby() {
    this.clearAll();
    if (this.game) { try { this.game.stop && this.game.stop(); } catch (e) { reportFault('game'); } }
    this.game = null;
    this.session.pruneOffline();
    this.session.resetScores(true);
    this.matchId = null;
    this.showLobby();
    this.checkpoint();
    this.lobbyUi();
    this.renderPlayers();
  },

  back() {
    if (this.phase !== 'lobby') { this.backToLobby(); return true; }
    return false;
  },

  // ---------- Masa ----------
  after(ms, fn) {
    const id = setTimeout(() => { this._after.delete(id); try { fn(); } catch (e) { reportFault('timer'); } }, ms);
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
        if (onTick) { try { onTick(l); } catch (e) { reportFault('timer'); } }
      }
      if (t.left() <= 0 && this._timer === t) {
        t.stop();
        if (onEnd) { try { onEnd(); } catch (e) { reportFault('timer'); } }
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
