'use strict';
/*
 * Lumba Stereng: setiap phone jadi stereng. Pegang phone melintang macam stereng,
 * senget kiri/kanan untuk belok, tekan & tahan skrin untuk minyak.
 * Semua kereta berlumba atas satu litar di TV (pandangan atas). Kalau pemain kurang
 * dari 4, kereta bot isi grid supaya tetap ada lawan.
 *
 * Phone hantar { t:'input', s, g }: s = stereng -1 (kiri) .. 1 (kanan), g = 1 bila tekan minyak.
 * Skrin controller: 'wheel' dengan phase ready | go | end (sensor kekal hidup antara fasa).
 * Fizik, kedudukan dan pusingan semua dikira di TV.
 */
const RACE_W = 1600, RACE_H = 900;          // saiz dunia (piksel kanvas)
const RACE_POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
const RACE_BOT_COLORS = ['#ced4da', '#868e96', '#e9ecef'];
const RACE_TRACKS = [
  { name: 'Litar Kampung', grass: '#2f6b2f', pts: [[250, 200], [800, 150], [1350, 200], [1460, 450], [1350, 730],
    [1010, 760], [800, 560], [590, 760], [250, 730], [140, 450]],
    boosts: [0.12, 0.62] },
  { name: 'Litar Bukit', grass: '#3d6b24', pts: [[200, 180], [700, 140], [900, 360], [1150, 150], [1450, 250],
    [1430, 610], [1150, 770], [800, 620], [500, 780], [170, 660], [300, 430]],
    boosts: [0.08, 0.45, 0.8] },
  { name: 'Litar Bandar', grass: '#3b4a3b', pts: [[300, 140], [1330, 140], [1470, 270], [1380, 450], [1100, 480], [1060, 770],
    [700, 770], [660, 480], [430, 450], [310, 770], [140, 600], [150, 280]],
    boosts: [0.15, 0.55] },
];
const CAR = {
  MAX: 330, GRASS: 120, ACC: 320, COAST: 160, BRAKE_GRASS: 3, TURN: 2.9, R: 15, BOOST: 1.5, BOOST_T: 1.1,
};

Hub.register({
  id: 'race', name: 'Lumba Stereng', icon: '🏎️', min: 1, max: 8,
  desc: 'Phone jadi stereng! Senget kiri/kanan untuk belok, tekan skrin untuk minyak. 3 litar, 3 pusingan.',
  RACES: 3, LAPS: 3, READY: 5, LIMIT: 150, AFTER_FIRST: 20,

  start(h) {
    this.h = h;
    this.r = 0;
    this.order = shuffle([0, 1, 2]);
    this.inp = new Map();       // p.id -> { s, g, t }
    this.nextRace();
  },

  // ---------- Litar ----------
  /** Lengkung Catmull-Rom tertutup, dijadikan titik sama jarak (~6px). */
  buildTrack(def) {
    const P = def.pts, n = P.length, dense = [];
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let k = 0; k < 30; k++) {
        const t = k / 30, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    const step = 6, pts = [dense[0]];
    let acc = 0;
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      let seg = Math.hypot(b[0] - a[0], b[1] - a[1]), ax = a[0], ay = a[1];
      while (acc + seg >= step) {
        const k = (step - acc) / seg;
        ax += (b[0] - ax) * k; ay += (b[1] - ay) * k;
        seg = Math.hypot(b[0] - ax, b[1] - ay);
        pts.push([ax, ay]);
        acc = 0;
      }
      acc += seg;
    }
    if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < step * 0.5) pts.pop();
    const N = pts.length;
    const dir = pts.map((p, i) => {
      const q = pts[(i + 1) % N], o = pts[(i - 1 + N) % N];
      return Math.atan2(q[1] - o[1], q[0] - o[0]);
    });
    return { name: def.name, grass: def.grass, pts, dir, N, half: 52, boosts: def.boosts.map(b => Math.floor(b * N)) };
  },

  /** Lukis latar litar sekali sahaja ke kanvas luar skrin. */
  paintTrack(T) {
    const c = document.createElement('canvas');
    c.width = RACE_W; c.height = RACE_H;
    const x = c.getContext('2d');
    x.fillStyle = T.grass;
    x.fillRect(0, 0, RACE_W, RACE_H);
    // corak rumput
    for (let i = 0; i < 900; i++) {
      x.fillStyle = Math.random() < 0.5 ? '#ffffff08' : '#00000012';
      x.fillRect(Math.random() * RACE_W, Math.random() * RACE_H, 3 + Math.random() * 10, 2 + Math.random() * 6);
    }
    const path = () => {
      x.beginPath();
      T.pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
      x.closePath();
    };
    x.lineJoin = 'round'; x.lineCap = 'round';
    // bayang + bebendul merah/putih
    path(); x.strokeStyle = '#00000055'; x.lineWidth = T.half * 2 + 26; x.stroke();
    path(); x.strokeStyle = '#f1f3f5'; x.lineWidth = T.half * 2 + 14; x.stroke();
    path(); x.strokeStyle = '#e03131'; x.lineWidth = T.half * 2 + 14; x.setLineDash([22, 22]); x.stroke();
    x.setLineDash([]);
    path(); x.strokeStyle = '#3b3f45'; x.lineWidth = T.half * 2; x.stroke();
    path(); x.strokeStyle = '#ffffff55'; x.lineWidth = 3; x.setLineDash([26, 30]); x.stroke();
    x.setLineDash([]);
    // pad laju
    T.boosts.forEach(i => {
      const p = T.pts[i], a = T.dir[i];
      x.save(); x.translate(p[0], p[1]); x.rotate(a);
      x.fillStyle = '#fcc41955'; x.fillRect(-26, -T.half * 0.55, 52, T.half * 1.1);
      x.fillStyle = '#fcc419';
      for (let k = -1; k <= 1; k++) {
        x.beginPath(); x.moveTo(k * 15 - 6, -18); x.lineTo(k * 15 + 8, 0); x.lineTo(k * 15 - 6, 18);
        x.lineTo(k * 15 - 1, 0); x.closePath(); x.fill();
      }
      x.restore();
    });
    // garisan mula (corak catur)
    const p = T.pts[0], a = T.dir[0];
    x.save(); x.translate(p[0], p[1]); x.rotate(a);
    const sq = 8, rows = Math.ceil(T.half * 2 / sq);
    for (let r = 0; r < rows; r++) for (let k = 0; k < 2; k++) {
      x.fillStyle = (r + k) % 2 ? '#111' : '#fff';
      x.fillRect(-sq + k * sq, -T.half + r * sq, sq, sq);
    }
    x.restore();
    return c;
  },

  // ---------- Kitaran perlumbaan ----------
  nextRace() {
    const h = this.h;
    this.r++;
    if (this.r > this.RACES) { h.endGame(); return; }
    this.T = this.buildTrack(RACE_TRACKS[this.order[(this.r - 1) % RACE_TRACKS.length]]);
    this.bg = this.paintTrack(this.T);
    this.phase = 'ready';
    this.finished = [];
    this.firstFinish = 0;
    this.cars = [];
    const players = h.online();
    players.forEach(p => this.addCar(p));
    const bots = Math.max(0, 4 - players.length);
    for (let i = 0; i < bots; i++) {
      this.addCar(null, { name: `Bot ${i + 1}`, emoji: '🤖', color: RACE_BOT_COLORS[i % RACE_BOT_COLORS.length],
        skill: 0.82 + Math.random() * 0.08 });
    }
    this.placeGrid();
    this.renderStage();
    this.loop();
    h.ui('*', { screen: 'wheel', phase: 'ready', secs: this.READY, race: this.r, races: this.RACES, laps: this.LAPS,
      title: `Perlumbaan ${this.r} / ${this.RACES}`, text: this.T.name });
    this.countT = performance.now() + this.READY * 1000;
    h.after(this.READY * 1000, () => this.go());
  },

  addCar(p, bot) {
    const who = p || bot;
    this.cars.push({
      p, bot: bot || null, name: who.name, emoji: who.emoji, color: who.color,
      x: 0, y: 0, a: 0, v: 0, steer: 0, total: 0, idx: 0, boostT: 0, bump: 0,
      finishAt: 0, place: 0, lastLap: 0, lastPos: 0, lastSend: 0, off: false,
    });
  },

  /** Susun kereta di belakang garisan mula, 2 lajur. */
  placeGrid() {
    const T = this.T;
    shuffle(this.cars).forEach((c, i) => {
      const back = 10 + Math.floor(i / 2) * 9;           // indeks titik di belakang garisan
      const idx = (T.N - back) % T.N, p = T.pts[idx], a = T.dir[idx];
      const side = (i % 2 ? 1 : -1) * T.half * 0.45;
      c.x = p[0] - Math.sin(a) * side;
      c.y = p[1] + Math.cos(a) * side;
      c.a = a; c.v = 0; c.idx = idx; c.total = -back;
      c.lastLap = 0;
    });
  },

  go() {
    if (this.phase !== 'ready') return;
    const h = this.h;
    this.phase = 'go';
    this.goAt = performance.now();
    h.ui('*', { screen: 'wheel', phase: 'go', race: this.r, races: this.RACES, lap: 1, laps: this.LAPS,
      pos: 0, n: this.cars.length });
    h.timer(this.LIMIT, () => this.endRace());
  },

  endRace() {
    if (this.phase !== 'go') return;
    const h = this.h;
    this.phase = 'between';
    h.stopTimer();
    const rank = this.ranking();
    rank.forEach((c, i) => {
      c.place = i + 1;
      if (c.p) h.addScore(c.p, RACE_POINTS[i] || 1);
    });
    const last = this.r >= this.RACES;
    this.resultHtml(rank, last);
    rank.forEach(c => {
      if (!c.p) return;
      h.ui(c.p, { screen: 'wheel', phase: 'end', race: this.r, races: this.RACES,
        title: c.place === 1 ? 'Menang! 🏆' : `Tempat #${c.place}`,
        text: `${c.finishAt ? '🏁 Tamat' : '⏰ Tak sempat habis'} · +${RACE_POINTS[c.place - 1] || 1} markah · jumlah ${c.p.score}` });
      h.vibrate(c.p, c.place === 1 ? 300 : 80);
    });
    h.after(last ? 5000 : 7000, () => this.nextRace());
  },

  ranking() {
    return this.cars.slice().sort((a, b) => {
      if (a.finishAt && b.finishAt) return a.finishAt - b.finishAt;
      if (a.finishAt || b.finishAt) return a.finishAt ? -1 : 1;
      return b.total - a.total;
    });
  },

  // ---------- Input ----------
  onInput(p, m) {
    const s = Math.max(-1, Math.min(1, Number(m.s) || 0));
    this.inp.set(p.id, { s, g: m.g ? 1 : 0, t: performance.now() });
  },

  onJoin() { /* masuk perlumbaan seterusnya */ },
  onLeave() {
    if (this.phase === 'go' && !this.h.online().length) this.endRace();
  },

  // ---------- Fizik ----------
  loop() {
    cancelAnimationFrame(this.raf);
    let last = performance.now();
    const tick = now => {
      if (this.phase === 'done') return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (this.phase === 'go') this.step(dt, now);
      this.draw(now);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },

  nearest(c) {
    const T = this.T;
    let best = c.idx, bd = Infinity;
    for (let k = -30; k <= 30; k++) {
      const i = (c.idx + k + T.N) % T.N, p = T.pts[i];
      const d = (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return { i: best, d: Math.sqrt(bd) };
  },

  step(dt, now) {
    const T = this.T, h = this.h;
    for (const c of this.cars) {
      let steer = 0, gas = 0;
      if (c.finishAt) {
        gas = 0.4;                                   // terus meluncur perlahan selepas tamat
        steer = this.autoSteer(c);
      } else if (c.bot) {
        steer = this.autoSteer(c);
        gas = 1;
      } else {
        const inp = this.inp.get(c.p.id);
        if (inp && c.p.online && now - inp.t < 1500) { steer = inp.s; gas = inp.g; }
      }
      c.steer += (steer - c.steer) * Math.min(1, dt * 12);
      const near = this.nearest(c);
      c.off = near.d > T.half + 4;
      let max = (c.off ? CAR.GRASS : CAR.MAX) * (c.bot ? c.bot.skill : 1);
      if (c.boostT > 0) { c.boostT -= dt; max *= CAR.BOOST; }
      if (gas) c.v += CAR.ACC * gas * dt; else c.v -= CAR.COAST * dt;
      if (c.v > max) c.v -= (c.v - max) * Math.min(1, dt * (c.off ? CAR.BRAKE_GRASS : 2));
      if (c.v < 0) c.v = 0;
      c.a += c.steer * CAR.TURN * dt * Math.min(1, c.v / 110);
      c.x += Math.cos(c.a) * c.v * dt;
      c.y += Math.sin(c.a) * c.v * dt;
      if (c.x < CAR.R || c.x > RACE_W - CAR.R || c.y < CAR.R || c.y > RACE_H - CAR.R) {
        c.x = Math.max(CAR.R, Math.min(RACE_W - CAR.R, c.x));
        c.y = Math.max(CAR.R, Math.min(RACE_H - CAR.R, c.y));
        c.v *= 0.5;
      }
      // kemajuan: indeks terkumpul (tak kira arah, jadi pusing balik pun tak "curi" pusingan)
      const nn = this.nearest(c);
      let d = nn.i - c.idx;
      if (d > T.N / 2) d -= T.N; else if (d < -T.N / 2) d += T.N;
      c.idx = nn.i;
      c.total += d;
      // pad laju
      if (!c.off && T.boosts.some(b => Math.abs(((nn.i - b + T.N + T.N / 2) % T.N) - T.N / 2) < 4) && c.boostT <= 0) {
        c.boostT = CAR.BOOST_T;
        c.v = Math.max(c.v, CAR.MAX * 1.1);
        if (c.p) h.vibrate(c.p, 40);
      }
      if (c.bump > 0) c.bump -= dt;
      if (!c.finishAt && c.total >= this.LAPS * T.N) this.finish(c, now);
    }
    this.collide();
    this.sendStatus(now);
  },

  /** Stereng auto (bot, dan kereta yang dah tamat). */
  autoSteer(c) {
    const T = this.T;
    const look = 9 + Math.round(c.v / 40);
    const p = T.pts[(c.idx + look) % T.N];
    let da = Math.atan2(p[1] - c.y, p[0] - c.x) - c.a;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    return Math.max(-1, Math.min(1, da * 2.2));
  },

  collide() {
    const cs = this.cars, R2 = CAR.R * 2;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= R2 || d === 0) continue;
      const push = (R2 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      a.v *= 0.96; b.v *= 0.96;
      [a, b].forEach(c => {
        if (c.p && c.bump <= 0) { this.h.vibrate(c.p, 50); c.bump = 0.6; }
      });
    }
  },

  finish(c, now) {
    const h = this.h;
    c.finishAt = now;
    this.finished.push(c);
    c.place = this.finished.length;
    h.toast(`🏁 ${c.emoji} ${c.name} tamat tempat #${c.place}!`);
    if (c.p) {
      h.ui(c.p, { screen: 'wheel', phase: 'go', race: this.r, races: this.RACES, lap: this.LAPS, laps: this.LAPS,
        pos: c.place, n: this.cars.length, done: 1 });
      h.vibrate(c.p, 250);
    }
    const humans = this.cars.filter(x => x.p && x.p.online);
    if (humans.every(x => x.finishAt)) { h.after(1500, () => this.endRace()); return; }
    if (!this.firstFinish) {
      this.firstFinish = now;
      h.timer(Math.min(this.AFTER_FIRST, Math.ceil(h.timeLeft()) || this.AFTER_FIRST), () => this.endRace());
    }
  },

  /** Hantar pusingan & kedudukan ke phone bila berubah (maks ~2 kali sesaat). */
  sendStatus(now) {
    const rank = this.ranking(), N = this.T.N;
    rank.forEach((c, i) => {
      if (!c.p || c.finishAt) return;
      const lap = Math.max(1, Math.min(this.LAPS, Math.floor(c.total / N) + 1));
      const pos = i + 1;
      if ((lap !== c.lastLap || pos !== c.lastPos) && now - c.lastSend > 500) {
        if (lap > c.lastLap && c.lastLap) this.h.vibrate(c.p, 120);
        c.lastLap = lap; c.lastPos = pos; c.lastSend = now;
        this.h.ui(c.p, { screen: 'wheel', phase: 'go', race: this.r, races: this.RACES, lap, laps: this.LAPS,
          pos, n: this.cars.length });
      }
    });
  },

  // ---------- Paparan ----------
  injectCss() {
    if (document.getElementById('raceCss')) return;
    const s = document.createElement('style');
    s.id = 'raceCss';
    s.textContent = `
      .rc { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .8rem; }
      .rc canvas { width: min(100%, calc((100vh - 12.5rem) * 16 / 9)); height: auto; border-radius: 1.2rem;
        box-shadow: 0 1rem 3rem #0008; }
      .rc-board { display: flex; gap: .6rem; flex-wrap: wrap; justify-content: center; }
      .rc-board div { display: flex; align-items: center; gap: .5rem; background: #ffffff12; border-left: .35rem solid var(--c);
        border-radius: .8rem; padding: .3rem .8rem; font-size: 1.15rem; }
      .rc-board .nm { max-width: 8rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .rc-board .lp { opacity: .75; }
      .rc-res { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
        justify-content: center; gap: 1rem; background: #0b0b1acc; }
      .rc-res h1 { font-size: 3rem; }
      .rc-res .rank span.pt { color: #fcc419; font-size: 1.3rem; }
    `;
    document.head.appendChild(s);
  },

  renderStage() {
    this.injectCss();
    this.h.stage.innerHTML = `<div class="rc"><canvas id="rcCv" width="${RACE_W}" height="${RACE_H}"></canvas>
      <div class="rc-board" id="rcBoard"></div></div>`;
    this.cv = $('#rcCv');
    this.ctx = this.cv.getContext('2d');
  },

  resultHtml(rank, last) {
    const box = document.createElement('div');
    box.className = 'rc-res pop';
    box.innerHTML = `<div class="muted" style="font-size:1.6rem">${esc(this.T.name)} · Perlumbaan ${this.r} / ${this.RACES}</div>
      <h1>${last ? '🏁 Perlumbaan terakhir tamat!' : '🏁 Keputusan perlumbaan'}</h1>
      <div class="rank">${rank.map((c, i) => `<div style="--c:${c.color}"><span>#${i + 1}</span><span>${c.emoji}</span>
        <span class="nm">${esc(c.name)}</span><span class="pt">${c.finishAt ? '🏁' : '⏰'} +${RACE_POINTS[i] || 1}</span>
        <b>${c.p ? c.p.score : ''}</b></div>`).join('')}</div>
      ${last ? '' : '<div class="muted" style="font-size:1.4rem">Litar seterusnya sekejap lagi…</div>'}`;
    const rc = this.h.stage.querySelector('.rc');
    if (rc) { rc.style.position = 'relative'; rc.appendChild(box); }
  },

  draw(now) {
    const x = this.ctx;
    if (!x || !this.cv.isConnected) return;
    x.drawImage(this.bg, 0, 0);
    // kereta
    for (const c of this.cars) {
      x.save();
      x.translate(c.x, c.y);
      x.rotate(c.a);
      if (c.boostT > 0) {
        x.fillStyle = '#fcc419aa';
        x.beginPath(); x.moveTo(-18, -7); x.lineTo(-34 - Math.random() * 10, 0); x.lineTo(-18, 7); x.fill();
      }
      x.fillStyle = '#0007';
      x.fillRect(-15, -9, 32, 22);
      x.fillStyle = '#111';
      [[-11, -11], [6, -11], [-11, 8], [6, 8]].forEach(([wx, wy]) => x.fillRect(wx, wy, 8, 4));
      x.fillStyle = c.color;
      x.beginPath();
      x.moveTo(-16, -9); x.lineTo(10, -9); x.quadraticCurveTo(19, -8, 19, 0); x.quadraticCurveTo(19, 8, 10, 9);
      x.lineTo(-16, 9); x.closePath(); x.fill();
      x.fillStyle = '#0b0b1acc';
      x.fillRect(-4, -6, 9, 12);
      x.fillStyle = '#ffffffcc';
      x.fillRect(-15, -2, 7, 4);
      x.restore();
      // label (tak berpusing)
      x.font = '20px system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(c.emoji, c.x, c.y - 30);
    }
    this.drawBoard(now);
    // undur mula
    if (this.phase === 'ready') {
      const left = Math.ceil((this.countT - now) / 1000);
      x.fillStyle = '#000a';
      x.fillRect(0, 0, RACE_W, RACE_H);
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      x.font = 'bold 56px system-ui, sans-serif';
      x.fillText(`${this.T.name} · Perlumbaan ${this.r}/${this.RACES} · ${this.LAPS} pusingan`, RACE_W / 2, 230);
      x.font = 'bold 260px system-ui, sans-serif';
      x.fillStyle = left <= 3 ? '#fcc419' : '#fff';
      x.fillText(left > 3 ? '🏎️' : String(Math.max(1, left)), RACE_W / 2, 480);
      x.font = '34px system-ui, sans-serif';
      x.fillStyle = '#ffffffdd';
      x.fillText('📱 Pegang phone melintang macam stereng · senget untuk belok · tekan skrin untuk minyak',
        RACE_W / 2, 720);
    } else if (this.phase === 'go' && now - this.goAt < 900) {
      x.font = 'bold 200px system-ui, sans-serif';
      x.textAlign = 'center';
      x.fillStyle = '#51cf66';
      x.fillText('GO!', RACE_W / 2, RACE_H / 2);
    }
  },

  /** Jalur kedudukan di bawah litar (DOM, dikemas kini ~4 kali sesaat). */
  drawBoard(now) {
    if (now - (this.boardAt || 0) < 250) return;
    this.boardAt = now;
    const el = $('#rcBoard');
    if (!el) return;
    const N = this.T.N;
    el.innerHTML = this.ranking().map((c, i) => {
      const lap = Math.max(1, Math.min(this.LAPS, Math.floor(c.total / N) + 1));
      return `<div style="--c:${c.color}"><b>${i + 1}</b><span>${c.emoji}</span><span class="nm">${esc(c.name)}</span>
        <span class="lp">${c.finishAt ? '🏁' : `${lap}/${this.LAPS}`}</span></div>`;
    }).join('');
  },

  stop() {
    this.phase = 'done';
    cancelAnimationFrame(this.raf);
  },
});
