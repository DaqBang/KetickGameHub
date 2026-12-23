'use strict';
/*
 * Lumba AR Ruang Tamu (versi ringan): kamera phone dihala ke lantai, "karpet" maya muncul
 * atas lantai dan kereta kecil dipandu atasnya. Kereta jalan sendiri, pemain cuma tekan ◀ ▶.
 * Kutip ⭐ sebanyak mungkin dalam masa, elak 🚧 (kereta berpusing sekejap).
 *
 * Semua pemain dapat susunan kon dan bintang yang sama (seed), tapi karpet sendiri.
 * Phone hantar { star:1 } setiap bintang dan { p:[x,y,a] } untuk peta mini di TV.
 * Skrin controller: 'carar' dengan phase ready | go | end (kamera kekal hidup antara fasa).
 */
const CARAR_MAT = 1.6;

Hub.register({
  id: 'carar', name: 'Lumba AR Ruang Tamu', icon: '🚗', min: 1, max: 8,
  desc: 'Game AR! Halakan kamera ke lantai, pandu kereta kecil atas karpet maya. Tekan ◀ ▶ sahaja. Kutip bintang, elak kon.',
  ROUNDS: 3, READY: 5, DUR: 45,

  start(h) {
    this.h = h;
    this.r = 0;
    this.st = new Map();      // p.id -> { x, y, a, stars, starT[] }
    this.injectCss();
    this.nextRound();
  },

  ps(p) {
    let s = this.st.get(p.id);
    if (!s) { s = { x: 0, y: -CARAR_MAT * 0.35, a: 0, stars: 0, starT: [] }; this.st.set(p.id, s); }
    return s;
  },

  injectCss() {
    if (document.getElementById('cararCss')) return;
    const s = document.createElement('style');
    s.id = 'cararCss';
    s.textContent = `
      .ca { height: 100%; display: flex; flex-direction: column; gap: 1rem; }
      .ca-head { display: flex; align-items: baseline; gap: 1.5rem; }
      .ca-head h1 { font-size: 2.8rem; }
      .ca-head .sub { font-size: 1.4rem; opacity: .75; }
      .ca-grid { flex: 1; min-height: 0; display: grid; gap: 1rem;
        grid-template-columns: repeat(var(--cols), 1fr); grid-auto-rows: 1fr; }
      .ca-p { background: #ffffff0f; border-top: .45rem solid var(--c); border-radius: 1rem; padding: .7rem;
        display: flex; flex-direction: column; gap: .4rem; min-height: 0; }
      .ca-p .top { display: flex; align-items: center; gap: .6rem; font-size: 1.5rem; }
      .ca-p .top .nm { flex: 1; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ca-p .top b { font-size: 2rem; color: #fcc419; }
      .ca-p canvas { flex: 1; min-height: 0; width: 100%; object-fit: contain; }
      .ca-count { font-size: 12rem; font-weight: 900; text-shadow: 0 0 3rem #4dabf7; }
      .ca-tips { font-size: 1.7rem; opacity: .9; line-height: 1.6; }
    `;
    document.head.appendChild(s);
  },

  /** Kon untuk pusingan ini, jauh dari tempat mula kereta. */
  makeCones(n) {
    const out = [], half = CARAR_MAT / 2 - 0.2;
    let tries = 0;
    while (out.length < n && tries++ < 300) {
      const c = [+((Math.random() * 2 - 1) * half).toFixed(2), +((Math.random() * 2 - 1) * half).toFixed(2)];
      if (Math.hypot(c[0], c[1] + CARAR_MAT * 0.35) < 0.4) continue;
      if (out.some(o => Math.hypot(o[0] - c[0], o[1] - c[1]) < 0.3)) continue;
      out.push(c);
    }
    return out;
  },

  nextRound() {
    const h = this.h;
    this.r++;
    if (this.r > this.ROUNDS) { h.endGame(); return; }
    this.phase = 'ready';
    this.cones = this.makeCones(this.r * 2);
    this.seed = 1 + Math.floor(Math.random() * 1e6);
    h.online().forEach(p => { const s = this.ps(p); Object.assign(s, { x: 0, y: -CARAR_MAT * 0.35, a: 0, stars: 0 }); });
    h.stage.innerHTML = `<div class="center pop">
      <div class="muted" style="font-size:2rem">Pusingan ${this.r} / ${this.ROUNDS}</div>
      <div class="ca-count" id="caCount">${this.READY}</div>
      <div class="ca-tips">${this.r === 1
        ? '📱 Halakan kamera phone ke <b>lantai</b>. Karpet maya akan muncul.<br>🚗 Kereta jalan sendiri. Tekan <b>◀ ▶</b> untuk belok.<br>⭐ Kutip bintang, elak 🚧!'
        : `Lebih banyak kon kali ini: ${this.cones.length} 🚧. Hati-hati!`}</div></div>`;
    h.ui('*', { screen: 'carar', phase: 'ready', round: this.r, rounds: this.ROUNDS, secs: this.READY,
      title: `Pusingan ${this.r}`, text: 'Halakan kamera ke lantai…' });
    h.timer(this.READY, () => this.go(), l => { const c = $('#caCount'); if (c) c.textContent = l || '🚗'; });
  },

  go() {
    const h = this.h;
    this.phase = 'go';
    this.render();
    h.ui('*', { screen: 'carar', phase: 'go', round: this.r, rounds: this.ROUNDS, seed: this.seed,
      cones: this.cones, dur: this.DUR });
    h.timer(this.DUR, () => this.endRound());
    cancelAnimationFrame(this.raf);
    let last = 0;
    const loop = now => {
      if (this.phase !== 'go') return;
      if (now - last > 90) { last = now; this.drawMaps(); }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },

  render() {
    const on = this.h.online();
    const cols = on.length <= 1 ? 1 : on.length <= 4 ? 2 : 4;
    this.h.stage.innerHTML = `<div class="ca">
      <div class="ca-head"><h1>🚗 Pusingan ${this.r} / ${this.ROUNDS}</h1>
        <div class="sub">⭐ +1 setiap bintang · 🚧 langgar kon = berpusing</div></div>
      <div class="ca-grid" style="--cols:${cols}">${on.map(p => `<div class="ca-p" style="--c:${p.color}">
        <div class="top"><span>${p.emoji}</span><span class="nm">${esc(p.name)}</span><b id="caS${p.id}">⭐ ${this.ps(p).stars}</b></div>
        <canvas id="caM${p.id}" width="400" height="400"></canvas></div>`).join('')}</div></div>`;
  },

  /** Peta mini karpet setiap pemain (pandangan atas). */
  drawMaps() {
    const half = CARAR_MAT / 2;
    this.h.online().forEach(p => {
      const cv = document.getElementById('caM' + p.id);
      if (!cv) return;
      const s = this.ps(p), x = cv.getContext('2d'), N = 400, k = (N - 20) / CARAR_MAT;
      const X = mx => N / 2 + mx * k, Y = my => N / 2 - my * k;    // depan = atas
      x.clearRect(0, 0, N, N);
      x.fillStyle = '#090c24';
      x.fillRect(10, 10, N - 20, N - 20);
      x.strokeStyle = '#425383'; x.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        const g = 10 + i * (N - 20) / 8;
        x.beginPath(); x.moveTo(g, 10); x.lineTo(g, N - 10); x.moveTo(10, g); x.lineTo(N - 10, g); x.stroke();
      }
      x.strokeStyle = p.color; x.lineWidth = 6;
      x.strokeRect(10, 10, N - 20, N - 20);
      x.fillStyle = '#fff';
      x.font = '34px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      this.cones.forEach(c => x.fillText('🚧', X(c[0]), Y(c[1])));
      x.save();
      x.translate(X(s.x), Y(s.y));
      x.rotate(s.a);
      x.fillStyle = p.color;
      x.beginPath(); x.roundRect(-14, -22, 28, 44, 8); x.fill();
      x.fillStyle = '#0b0b1acc'; x.fillRect(-10, -8, 20, 14);
      x.fillStyle = '#fff3bf'; x.fillRect(-11, -22, 6, 4); x.fillRect(5, -22, 6, 4);
      x.restore();
      x.fillStyle = '#fff';
      x.font = '30px system-ui, sans-serif';
      x.fillText(p.emoji, X(s.x), Y(s.y) - 40);
    });
  },

  onInput(p, m) {
    if (this.phase !== 'go') return;
    const s = this.ps(p);
    if (Array.isArray(m.p) && m.p.length === 3) {
      const lim = CARAR_MAT / 2;
      s.x = Math.max(-lim, Math.min(lim, Number(m.p[0]) || 0));
      s.y = Math.max(-lim, Math.min(lim, Number(m.p[1]) || 0));
      s.a = Number(m.p[2]) || 0;
    }
    if (m.star) {
      const now = Date.now();
      s.starT = s.starT.filter(t => now - t < 1000);
      if (s.starT.length >= 6) return;          // had munasabah: elak mesej berlebihan
      s.starT.push(now);
      s.stars++;
      this.h.addScore(p, 1);
      const el = document.getElementById('caS' + p.id);
      if (el) el.textContent = `⭐ ${s.stars}`;
    }
  },

  onJoin(p) { this.ps(p); if (this.phase === 'go') this.render(); },
  onLeave() { if (this.phase === 'go') this.render(); },

  endRound() {
    if (this.phase !== 'go') return;
    const h = this.h;
    this.phase = 'between';
    cancelAnimationFrame(this.raf);
    h.stopTimer();
    const last = this.r >= this.ROUNDS;
    const ranking = h.online().slice().sort((a, b) => this.ps(b).stars - this.ps(a).stars);
    h.stage.innerHTML = `<div class="center pop">
      <h1 style="font-size:3rem">${last ? '🏁 Semua pusingan tamat!' : `✅ Pusingan ${this.r} tamat`}</h1>
      <div class="rank">${ranking.map((p, i) => `<div style="--c:${p.color}"><span>#${i + 1}</span><span>${p.emoji}</span>
        <span class="nm">${esc(p.name)}</span><span style="font-size:1.3rem;opacity:.85">⭐ ${this.ps(p).stars} pusingan ini</span>
        <b>${p.score}</b></div>`).join('')}</div>
      ${last ? '' : '<div class="muted" style="font-size:1.5rem">Pusingan seterusnya sekejap lagi…</div>'}</div>`;
    h.online().forEach(p => {
      h.ui(p, { screen: 'carar', phase: 'end', round: this.r, rounds: this.ROUNDS,
        title: `⭐ ${this.ps(p).stars} bintang!`, text: `Jumlah markah: ${p.score}` });
    });
    h.after(last ? 4000 : 6000, () => this.nextRound());
  },

  stop() { this.phase = 'done'; cancelAnimationFrame(this.raf); },
});
