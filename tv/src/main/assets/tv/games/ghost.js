'use strict';
/*
 * Tembak Hantu (AR): setiap phone jadi "pistol hantu". Kamera phone jadi latar,
 * giroskop tentukan arah. Hantu terapung di sekeliling bilik: pemain pusing badan
 * untuk cari dan tembak. TV tunjuk gelombang, kemajuan setiap pemain dan markah.
 *
 * Semua pemain dapat set hantu yang sama (arah, jenis, masa muncul) setiap gelombang,
 * tapi setiap phone ada "bilik" sendiri. Phone hantar:
 *   {hit: jenis, gid}  hantu mati      {hurt: gid}  hantu sempat serang      {done: 1}  semua hantu selesai
 * Skrin controller: 'ar' dengan phase ready | go | end (kamera kekal hidup antara fasa).
 */
const GHOST_TYPES = {
  hantu:   { name: 'Hantu',      icon: '👻', hp: 1, pts: 1 },
  kelawar: { name: 'Kelawar',    icon: '🦇', hp: 1, pts: 2 },
  pocong:  { name: 'Pocong',     icon: '🧟', hp: 2, pts: 3 },
  raya:    { name: 'Hantu Raya', icon: '👹', hp: 8, pts: 10 },
};
const GHOST_HURT = 2;      // markah ditolak bila hantu sempat serang
const GHOST_FIRST = 3;     // bonus pemain pertama bersihkan gelombang
const GHOST_CLEAN = 2;     // bonus bersih tanpa kena serang

Hub.register({
  id: 'ghost', name: 'Tembak Hantu', icon: '👻', min: 1, max: 8,
  desc: 'Game AR! Kamera phone tunjuk bilik, hantu terapung di sekeliling. Pusing badan, cari dan tembak.',
  WAVES: 5, READY: 4,

  start(h) {
    this.h = h;
    this.w = 0;
    this.st = new Map();      // p.id -> { kills, hurts, dead:Set, hurtSet:Set, done, waveKills }
    this.feed = [];
    this.injectCss();
    this.nextWave();
  },

  injectCss() {
    if (document.getElementById('ghostCss')) return;
    const s = document.createElement('style');
    s.id = 'ghostCss';
    s.textContent = `
      .gh { position: relative; height: 100%; display: flex; flex-direction: column; gap: 1.2rem; }
      .gh-bg { position: absolute; inset: -2rem; overflow: hidden; pointer-events: none; opacity: .18; }
      .gh-bg span { position: absolute; font-size: 5rem; animation: ghFloat 9s ease-in-out infinite alternate; }
      @keyframes ghFloat { from { transform: translate(0, 0) rotate(-8deg); } to { transform: translate(6rem, -3rem) rotate(8deg); } }
      .gh-head { display: flex; align-items: baseline; gap: 1.5rem; z-index: 1; }
      .gh-head h1 { font-size: 3rem; }
      .gh-head .sub { font-size: 1.5rem; opacity: .75; flex: 1; }
      .gh-legend { display: flex; gap: 1rem; font-size: 1.15rem; z-index: 1; }
      .gh-legend span { background: #ffffff10; padding: .35rem .9rem; border-radius: 1rem; }
      .gh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr)); gap: 1rem; z-index: 1; }
      .gh-p { background: #ffffff0f; border-left: .45rem solid var(--c); border-radius: 1rem; padding: .9rem 1.2rem;
        display: flex; flex-direction: column; gap: .5rem; }
      .gh-p.done { background: #2f9e4426; }
      .gh-p .top { display: flex; align-items: center; gap: .7rem; font-size: 1.5rem; }
      .gh-p .top .nm { flex: 1; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .gh-bar { height: 1rem; background: #ffffff14; border-radius: .5rem; overflow: hidden; }
      .gh-bar i { display: block; height: 100%; background: var(--c); transition: width .3s; }
      .gh-p .st { display: flex; gap: 1.2rem; font-size: 1.2rem; opacity: .85; }
      .gh-feed { margin-top: auto; display: flex; flex-direction: column-reverse; gap: .4rem; z-index: 1; min-height: 9rem; }
      .gh-feed div { font-size: 1.3rem; background: #00000055; padding: .4rem 1rem; border-radius: .8rem;
        border-left: .3rem solid var(--c); animation: pop .3s ease-out; align-self: flex-start; }
      .gh-feed div.bad { background: #c92a2a44; }
      .gh-count { font-size: 12rem; font-weight: 900; text-shadow: 0 0 3rem #b197fc; }
      .gh-tips { font-size: 1.6rem; opacity: .85; line-height: 1.6; }
    `;
    document.head.appendChild(s);
  },

  ps(p) {
    let s = this.st.get(p.id);
    if (!s) { s = { kills: 0, hurts: 0, dead: new Set(), hurtSet: new Set(), done: false, waveKills: 0 }; this.st.set(p.id, s); }
    return s;
  },

  /** Hasilkan senarai hantu untuk satu gelombang. Arah relatif kepada arah phone masa mula. */
  makeWave(w) {
    const list = [];
    const n = 4 + w * 2;
    const spread = w === 1 ? 70 : w === 2 ? 120 : 170;   // gelombang awal: hantu di depan sahaja
    const pool = w === 1 ? ['hantu'] : w === 2 ? ['hantu', 'hantu', 'kelawar'] : ['hantu', 'kelawar', 'pocong', 'pocong'];
    let t = 0.5;
    for (let i = 0; i < n; i++) {
      list.push({
        id: i, k: pick(pool),
        yaw: Math.round((Math.random() * 2 - 1) * spread),
        pitch: Math.round(-6 + Math.random() * 26),
        at: +t.toFixed(2),
      });
      t += Math.max(0.7, 2.4 - w * 0.3) * (0.6 + Math.random() * 0.8);
    }
    if (w === this.WAVES) list.push({ id: n, k: 'raya', yaw: 180, pitch: 8, at: +(t * 0.5).toFixed(2) });
    return list;
  },

  nextWave() {
    const h = this.h;
    this.w++;
    if (this.w > this.WAVES) { h.endGame(); return; }
    this.phase = 'ready';
    this.firstDone = null;
    h.online().forEach(p => {
      const s = this.ps(p);
      s.dead = new Set(); s.hurtSet = new Set(); s.done = false; s.waveKills = 0;
    });
    this.ghosts = this.makeWave(this.w);
    this.speed = +(1 + (this.w - 1) * 0.18).toFixed(2);
    this.dur = 40 + this.w * 6;
    const boss = this.ghosts.some(g => g.k === 'raya');
    h.stage.innerHTML = `<div class="center gh pop">${this.bg()}
      <div class="muted" style="font-size:2rem">Gelombang ${this.w} / ${this.WAVES}</div>
      <div class="gh-count" id="ghCount">${this.READY}</div>
      <div class="gh-tips">${this.w === 1
        ? '📱 Angkat phone macam kamera, kemudian <b>pusing badan</b> untuk cari hantu.<br>👆 Tekan skrin untuk tembak bila hantu dalam bulatan.'
        : boss ? '⚠️ <b>HANTU RAYA</b> muncul di belakang kau! Perlu 8 das tembakan.'
        : `${this.ghosts.length} hantu datang dari semua arah. Pusing satu pusingan penuh!`}</div></div>`;
    h.ui('*', { screen: 'ar', phase: 'ready', wave: this.w, waves: this.WAVES, secs: this.READY,
      title: `Gelombang ${this.w}`, text: boss ? 'Hantu Raya datang!' : `${this.ghosts.length} hantu sedang datang…` });
    h.timer(this.READY, () => this.go(), l => { const c = $('#ghCount'); if (c) c.textContent = l || '🔫'; });
  },

  go() {
    const h = this.h;
    this.phase = 'go';
    this.feed = [];
    this.render();
    h.ui('*', { screen: 'ar', phase: 'go', wave: this.w, waves: this.WAVES, ghosts: this.ghosts,
      speed: this.speed, dur: this.dur });
    h.timer(this.dur, () => this.endWave());
  },

  bg() {
    const ic = ['👻', '🦇', '👻', '🧟', '👻', '🦇'];
    return `<div class="gh-bg">${ic.map((e, i) => `<span style="left:${8 + i * 16}%;top:${10 + (i * 37) % 70}%;
      animation-delay:-${i * 1.7}s">${e}</span>`).join('')}</div>`;
  },

  render() {
    const h = this.h;
    const total = this.ghosts.length;
    h.stage.innerHTML = `<div class="gh">${this.bg()}
      <div class="gh-head"><h1>👻 Gelombang ${this.w} / ${this.WAVES}</h1>
        <div class="sub">${total} hantu · pusing badan & tembak!</div></div>
      <div class="gh-legend">${Object.values(GHOST_TYPES).map(t => `<span>${t.icon} ${t.name} <b>+${t.pts}</b></span>`).join('')}
        <span>💔 Kena serang <b>-${GHOST_HURT}</b></span></div>
      <div class="gh-grid" id="ghGrid"></div>
      <div class="gh-feed" id="ghFeed"></div></div>`;
    this.renderGrid();
  },

  renderGrid() {
    const el = $('#ghGrid');
    if (!el) return;
    const total = this.ghosts.length;
    el.innerHTML = this.h.online().map(p => {
      const s = this.ps(p);
      const doneN = s.dead.size + s.hurtSet.size;
      return `<div class="gh-p ${s.done ? 'done' : ''}" style="--c:${p.color}">
        <div class="top"><span>${p.emoji}</span><span class="nm">${esc(p.name)}</span><b>${p.score}</b></div>
        <div class="gh-bar"><i style="width:${Math.round(doneN / total * 100)}%"></i></div>
        <div class="st"><span>🔫 ${s.dead.size}/${total}</span><span>💔 ${s.hurtSet.size}</span>
        <span>${s.done ? '✅ Bersih!' : ''}</span></div></div>`;
    }).join('');
  },

  addFeed(p, text, bad) {
    this.feed.push({ p, text, bad });
    if (this.feed.length > 5) this.feed.shift();
    const el = $('#ghFeed');
    if (el) el.innerHTML = this.feed.map(f => `<div class="${f.bad ? 'bad' : ''}" style="--c:${f.p.color}">
      ${f.p.emoji} ${esc(f.p.name)} ${f.text}</div>`).join('');
  },

  onInput(p, m) {
    if (this.phase !== 'go') return;
    const h = this.h;
    const s = this.ps(p);
    if (s.done) return;
    const gid = Number(m.gid);
    const g = this.ghosts.find(x => x.id === gid);
    if (m.hit && g && !s.dead.has(gid) && !s.hurtSet.has(gid)) {
      const t = GHOST_TYPES[g.k];
      s.dead.add(gid); s.kills++; s.waveKills++;
      h.addScore(p, t.pts);
      if (g.k === 'raya' || g.k === 'pocong') this.addFeed(p, `tumpaskan ${t.icon} ${t.name}! +${t.pts}`);
      else if (s.waveKills % 3 === 0) this.addFeed(p, `dah tembak ${s.waveKills} hantu 🔥`);
    } else if (m.hurt && g && !s.dead.has(gid) && !s.hurtSet.has(gid)) {
      s.hurtSet.add(gid); s.hurts++;
      h.addScore(p, -GHOST_HURT);
      this.addFeed(p, `kena serang ${GHOST_TYPES[g.k].icon}! -${GHOST_HURT}`, true);
    } else if (m.done && s.dead.size + s.hurtSet.size === this.ghosts.length) {
      // Phone kata semua hantu dah ditembak atau sempat serang.
      s.done = true;
      let bonus = 0;
      if (!this.firstDone) { this.firstDone = p; bonus += GHOST_FIRST; }
      if (!s.hurtSet.size && s.dead.size >= this.ghosts.length) bonus += GHOST_CLEAN;
      if (bonus) h.addScore(p, bonus);
      this.addFeed(p, `bersihkan gelombang! ✅${bonus ? ' +' + bonus : ''}`);
      h.vibrate(p, 150);
    }
    this.renderGrid();
    this.checkAll();
  },

  checkAll() {
    if (this.phase !== 'go') return;
    const on = this.h.online();
    if (on.length && on.every(p => this.ps(p).done)) this.h.after(800, () => this.endWave());
  },

  onJoin(p) { this.ps(p); this.renderGrid(); },
  onLeave() { this.renderGrid(); this.checkAll(); },

  endWave() {
    if (this.phase !== 'go') return;
    const h = this.h;
    this.phase = 'between';
    h.stopTimer();
    const last = this.w >= this.WAVES;
    const ranking = h.online().slice().sort((a, b) => b.score - a.score);
    h.stage.innerHTML = `<div class="center gh pop">${this.bg()}
      <h1 style="font-size:3rem">${last ? '🏁 Semua hantu dah habis!' : `✅ Gelombang ${this.w} tamat`}</h1>
      <div class="rank">${ranking.map((p, i) => {
        const s = this.ps(p);
        return `<div style="--c:${p.color}"><span>#${i + 1}</span><span>${p.emoji}</span><span class="nm">${esc(p.name)}</span>
          <span style="font-size:1.3rem;opacity:.8">🔫${s.dead.size} 💔${s.hurtSet.size}</span><b>${p.score}</b></div>`;
      }).join('')}</div>
      ${last ? '' : `<div class="muted" style="font-size:1.5rem">Gelombang ${this.w + 1} datang sekejap lagi…</div>`}</div>`;
    h.online().forEach(p => {
      const s = this.ps(p);
      h.ui(p, { screen: 'ar', phase: 'end', wave: this.w, waves: this.WAVES,
        title: s.done ? 'Bersih! 🎉' : 'Masa tamat! ⏰',
        text: `Tembak ${s.dead.size} · kena serang ${s.hurtSet.size} · markah ${p.score}` });
    });
    h.after(last ? 4000 : 6000, () => this.nextWave());
  },

  stop() { this.phase = 'done'; },
});
