'use strict';
/*
 * Skrin 'carar' (Lumba AR Ruang Tamu, versi ringan). Kamera belakang jadi latar,
 * "karpet" maya diletakkan atas lantai di depan pemain dan kereta kecil dipandu atasnya.
 * Tiada ARCore: giroskop (deviceorientation) bagi arah pandangan, tinggi phone dianggap tetap,
 * jadi karpet kekal di tempat yang sama dalam bilik bila phone dipusing.
 *
 * Kereta jalan sendiri; tekan & tahan butang ❮ ❯ untuk belok. Kutip ⭐, elak 🚧.
 * TV hantar { screen:'carar', phase:'ready'|'go'|'end', round, rounds, ... }.
 *   ready: { secs, title, text }   go: { seed, cones:[[x,y]], dur }   end: { title, text }
 * Phone balas { t:'input', star:1 } setiap bintang, dan { t:'input', p:[x,y,a] } ~6 kali sesaat (peta mini TV).
 *
 * Tiada giroskop (contoh: uji dalam browser komputer)? Karpet dipapar dari sudut tetap.
 */
(function () {
  const D2R = Math.PI / 180;
  const HFOV = 60 * D2R;          // anggaran sudut pandangan mendatar kamera (potret)
  const EYE = 1.0;                // tinggi phone dari lantai (meter), anggaran budak duduk/berdiri
  const MAT = 1.6;                // saiz karpet (meter)
  const SPEED = 0.34, TURN = 2.5, CAR_L = 0.16, CAR_W = 0.09;
  const STAR_R = 0.11, CONE_R = 0.09, BATCH = 6;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  /** RNG berbiji supaya semua phone dapat susunan bintang yang sama. */
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const AU = {
    ctx: null,
    init() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* abaikan */ } }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(f1, f2, dur, type, vol) {
      const c = this.ctx;
      if (!c || Neon.prefs.mute) return;
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    star() { this.tone(880, 1760, 0.18, 'sine', 0.08); },
    bonk() { this.tone(200, 70, 0.35, 'square', 0.08); },
    go() { this.tone(520, 1040, 0.3, 'triangle', 0.08); },
  };

  class CarArView {
    constructor(box) {
      this.box = box;
      box.classList.add('arbox');
      box.innerHTML = `<div class="ar cr">
        <video playsinline muted autoplay></video>
        <canvas></canvas>
        <div class="ar-hud"><span id="crRound"></span><span id="crStars"></span><span id="crTime"></span></div>
        <div class="ar-note hidden" id="crNote"></div>
        <div class="ar-msg" id="crMsg"></div>
        <div class="cr-btns"><button class="cr-btn" data-d="-1">❮</button><button class="cr-btn" data-d="1">❯</button></div></div>`;
      this.video = box.querySelector('video');
      this.cv = box.querySelector('canvas');
      this.ctx = this.cv.getContext('2d');
      this.msgEl = box.querySelector('#crMsg');
      this.noteEl = box.querySelector('#crNote');
      this.hud = { round: box.querySelector('#crRound'), stars: box.querySelector('#crStars'), time: box.querySelector('#crTime') };
      this.phase = 'none';
      this.gyro = false;
      this.aim = new AimCalibration();
      this.dir = null; this.up = [0, 1];
      this.anchor = null;           // { yaw, dist } tempat karpet dalam bilik
      this.car = { x: 0, y: -MAT * 0.35, a: 0, spin: 0 };
      this.stars = []; this.cones = []; this.got = 0; this.batch = 0;
      this.turn = new Map();        // pointerId -> arah
      this.fx = [];
      this.dead = false;
      if (!controllerIO.browser) {
        this.startCamera();
        this.startSensors();
      } else this.note('Mod sentuhan · Kamera dan gerakan hanya dalam APK Android.');
      this.bindButtons();
      this.last = performance.now();
      this.sentAt = 0;
      const loop = now => {
        if (this.dead) return;
        if (!Touch.paused) this.frame(now);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
      this.noGyroT = setTimeout(() => { if (!this.gyro) this.note('Mod sentuhan · Karpet dipapar dari sudut tetap.'); }, 2000);
    }

    note(t) { this.noteEl.textContent = t; this.noteEl.classList.toggle('hidden', !t); }
    msg(html) { this.msgEl.innerHTML = html || ''; this.msgEl.classList.toggle('show', !!html); }

    async startCamera() {
      const md = navigator.mediaDevices;
      if (!md || !md.getUserMedia) { this.note('Kamera tak disokong. Main atas latar biasa.'); return; }
      try {
        const st = await md.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
        });
        if (this.dead) { st.getTracks().forEach(t => t.stop()); return; }
        this.stream = st;
        this.video.srcObject = st;
        this.video.play().catch(() => { /* cuba lagi bila ketik */ });
        this.box.querySelector('.ar').classList.add('cam');
      } catch (e) {
        this.note('Kamera tak dapat dibuka (' + (e && e.name || 'ralat') + '). Main atas latar biasa.');
      }
    }

    startSensors() {
      if (controllerIO.motionStart) { Motion.aim(this); return; }
      this.onOri = e => {
        if (Smart.manual || Touch.paused || !AimCalibration.valid(e)) return;
        this.lastMotion = performance.now();
        const a = e.alpha * D2R, b = e.beta * D2R, g = (e.gamma || 0) * D2R;
        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
        // Arah kamera belakang dalam rangka bumi (x=Timur, y=Utara, z=Atas), sama macam ar.js.
        const d = [-ca * sg - sa * sb * cg, -sa * sg + ca * sb * cg, -cb * cg];
        const u = [-cb * sg, sb];
        if (!this.dir) { this.dir = d; this.up = u; } else {
          const k = 0.4;
          for (let i = 0; i < 3; i++) this.dir[i] += (d[i] - this.dir[i]) * k;
          const n = Math.hypot(this.dir[0], this.dir[1], this.dir[2]) || 1;
          for (let i = 0; i < 3; i++) this.dir[i] /= n;
          this.up[0] += (u[0] - this.up[0]) * k; this.up[1] += (u[1] - this.up[1]) * k;
        }
        if (!this.gyro) {
          this.gyro = true;
          this.center.textContent = 'Gerakan · Pusat';
          this.note('');
          this.placeAnchor();
        }
      };
      window.addEventListener('deviceorientation', this.onOri);
    }

    /** Arah pandangan sekarang: yaw (dari Utara), pitch (negatif = pandang bawah), roll. */
    view() {
      if (this.gyro && this.dir) {
        const [x, y, z] = this.dir;
        const pitch = Math.asin(clamp(z, -1, 1));
        // Bila pandang hampir tegak ke bawah, yaw tak stabil: kekalkan yang lama.
        if (Math.hypot(x, y) > 0.12 || this.lastYaw == null) this.lastYaw = Math.atan2(x, y);
        return { ...this.aim.sample(this.lastYaw,pitch,Smart.gain), roll: Math.atan2(this.up[0], this.up[1]) - (screen.orientation?.angle || 0) * D2R };
      }
      return { yaw: 0, pitch: -48 * D2R, roll: 0 };
    }

    bindButtons() {
      const surface = this.box.querySelector('.ar');
      surface.insertAdjacentHTML('beforeend', `<button class="pill recenter">Sentuh · Pusat</button>`);
      this.center = surface.querySelector('.recenter');
      this.center.onclick = () => {
        if (this.gyro) {
          const [x,y,z] = this.dir;
          this.aim.center(Math.atan2(x,y), Math.asin(clamp(z,-1,1)) + 48 * D2R / Smart.gain, 0);
        }
        this.placeAnchor();
        vib(20);
      };
      this.box.querySelectorAll('.cr-btn').forEach(b => {
        Touch.button(b, e => {
          AU.init();
          if (this.video.paused && this.stream) this.video.play().catch(() => {});
          this.turn.set(e.pointerId, +b.dataset.d);
          vib(15);
        }, e => this.turn.delete(e.pointerId));
      });
      this.cv.addEventListener('pointerdown', () => AU.init());
    }

    /** Letak karpet di tempat phone sedang pandang (lantai), dalam 0.7–2.2 m. */
    placeAnchor() {
      const v = this.view();
      const down = Math.max(-v.pitch, 0.35);
      this.anchor = { yaw: v.yaw, dist: clamp(EYE / Math.tan(down), 0.7, 2.2) };
    }

    update(u) {
      this.hud.round.textContent = u.round ? `Pusingan ${u.round}/${u.rounds || '?'}` : '';
      if (u.phase === 'ready') {
        this.phase = 'ready';
        this.readyEnd = performance.now() + (u.secs || 3) * 1000;
        this.stars = []; this.cones = [];
        this.readyHtml = controllerIO.browser
          ? `<div class="t">${esc(u.title || 'Bersedia')}</div><div>Sentuhan · Kereta bergerak sendiri. Tahan ❮ atau ❯ untuk membelok. Kutip bintang dan elak kon.</div>`
          : `<div class="t">${esc(u.title || 'Bersedia')}</div><div>${esc(u.text || '')}</div>
          <div class="tip">📱 Halakan kamera ke <b>lantai</b> depan kau.<br>🚗 Kereta jalan sendiri.<br>❮ ❯ Tekan untuk belok.<br>⭐ Kutip bintang, elak 🚧!</div>`;
        this.msg(this.readyHtml + '<div class="cd">…</div>');
      } else if (u.phase === 'go') {
        if (this.phase === 'go' && this.round === u.round) return;
        this.phase = 'go';
        this.round = u.round;
        this.placeAnchor();
        this.seed = u.seed || 1;
        this.cones = (u.cones || []).map(c => ({ x: +c[0] || 0, y: +c[1] || 0 }));
        this.batch = 0; this.got = 0;
        this.car = { x: 0, y: -MAT * 0.35, a: 0, spin: 0 };
        if (u.car) {
          this.got = u.car.stars;
          this.batch = Math.floor(this.got / BATCH);
          Object.assign(this.car, { x: u.car.x, y: u.car.y, a: u.car.a });
        }
        this.newBatch();
        this.stars.slice(0, this.got % BATCH).forEach(star => { star.got = true; });
        this.t0 = performance.now();
        this.dur = u.dur || 45;
        this.msg('');
        AU.init(); AU.go(); vib(150);
      } else if (u.phase === 'end') {
        this.phase = 'end';
        this.msg(`<div class="t">${esc(u.title || 'Tamat')}</div><div>${esc(u.text || '')}</div>`);
      }
    }

    /** Set bintang baru (sama untuk semua phone ikut seed), jauh dari kon dan kereta. */
    newBatch() {
      const r = rng(this.seed * 31 + this.batch++);
      const half = MAT / 2 - 0.12;
      this.stars = [];
      let tries = 0;
      while (this.stars.length < BATCH && tries++ < 200) {
        const s = { x: (r() * 2 - 1) * half, y: (r() * 2 - 1) * half, ph: r() * 6 };
        const near = (a, d) => Math.hypot(a.x - s.x, a.y - s.y) < d;
        if (this.cones.some(c => near(c, 0.22)) || this.stars.some(o => near(o, 0.25)) || near(this.car, 0.3)) continue;
        this.stars.push(s);
      }
    }

    step(dt) {
      const c = this.car;
      if (c.spin > 0) { c.spin -= dt; c.a += dt * 9; return; }
      let t = 0;
      this.turn.forEach(d => { t += d; });
      c.a += clamp(t, -1, 1) * TURN * dt;
      c.x += Math.sin(c.a) * SPEED * dt;
      c.y += Math.cos(c.a) * SPEED * dt;
      // tepi karpet: lantun balik ke dalam
      const lim = MAT / 2 - 0.06;
      if (Math.abs(c.x) > lim) { c.x = clamp(c.x, -lim, lim); c.a = -c.a; vib(25); }
      if (Math.abs(c.y) > lim) { c.y = clamp(c.y, -lim, lim); c.a = Math.PI - c.a; vib(25); }
      for (const s of this.stars) {
        if (s.got || Math.hypot(s.x - c.x, s.y - c.y) > STAR_R) continue;
        s.got = true;
        this.got++;
        this.fx.push({ x: s.x, y: s.y, t: 0.6 });
        AU.star(); vib(40);
        send({ t: 'input', star: 1 });
      }
      if (this.stars.every(s => s.got)) this.newBatch();
      for (const k of this.cones) {
        const d = Math.hypot(k.x - c.x, k.y - c.y);
        if (d > CONE_R + 0.04) continue;
        // langgar kon: berpusing sekejap, tolak keluar
        c.x = k.x + (c.x - k.x) / (d || 1) * (CONE_R + 0.06);
        c.y = k.y + (c.y - k.y) / (d || 1) * (CONE_R + 0.06);
        c.spin = 0.7;
        AU.bonk(); vib(120);
        break;
      }
    }

    frame(now) {
      if (this.gyro && (Smart.manual || now - this.lastMotion > 2000)) {
        this.gyro = false;
        this.center.textContent = 'Sentuh · Pusat';
        this.aim = new AimCalibration();
        this.placeAnchor();
      }
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      const cv = this.cv, dpr = Neon.prefs.lite ? 1 : Math.min(2, window.devicePixelRatio || 1);
      const W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      }
      if (this.phase === 'ready') {
        const l = Math.max(0, Math.ceil((this.readyEnd - now) / 1000));
        const cd = this.msgEl.querySelector('.cd');
        if (cd) cd.textContent = l || '🚗';
        this.placeAnchor();       // karpet ikut arah pandangan sampai mula
      }
      if (this.phase === 'go') {
        this.step(dt);
        const left = Math.max(0, Math.ceil(this.dur - (now - this.t0) / 1000));
        this.hud.time.textContent = `⏱ ${left}`;
        if (now - this.sentAt > 160) {
          this.sentAt = now;
          const c = this.car;
          send({ t: 'input', p: [+c.x.toFixed(2), +c.y.toFixed(2), +c.a.toFixed(2)] });
        }
      } else this.hud.time.textContent = '';
      this.hud.stars.textContent = `⭐ ${this.got}`;
      this.fx = this.fx.filter(f => (f.t -= dt) > 0);
      this.draw(now, W, H, dpr);
    }

    draw(now, W, H, dpr) {
      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!this.anchor) this.placeAnchor();
      const v = this.view();
      // Asas kamera dalam rangka bumi.
      const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
      const f = [cp * sy, cp * cy, sp], r = [cy, -sy, 0];
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const F = (Math.min(W*.60,H*.60) / 2) / Math.tan(HFOV / 2);
      // Rangka karpet: tengah, paksi depan & kanan.
      const A = this.anchor, ay = A.yaw;
      const fw = [Math.sin(ay), Math.cos(ay)], rt = [Math.cos(ay), -Math.sin(ay)];
      const ox = fw[0] * A.dist, oy = fw[1] * A.dist;
      /** Titik karpet (mx kanan, my depan, z atas) ke skrin, relatif kepada tengah skrin. */
      const P = (mx, my, z) => {
        const wx = ox + rt[0] * mx + fw[0] * my, wy = oy + rt[1] * mx + fw[1] * my, wz = (z || 0) - EYE;
        const d = wx * f[0] + wy * f[1] + wz * f[2];
        if (d < 0.08) return null;
        return [F * (wx * r[0] + wy * r[1]) / d, -F * (wx * u[0] + wy * u[1] + wz * u[2]) / d, d];
      };
      ctx.save();
      ctx.translate(W / 2, H * (W > H ? .42 : .5));
      ctx.rotate(v.roll);
      const half = MAT / 2;
      // karpet
      const corners = [[-half, -half], [half, -half], [half, half], [-half, half]].map(p => P(p[0], p[1]));
      if (corners.every(Boolean)) {
        ctx.fillStyle = this.phase === 'go' ? '#4dabf73a' : '#ffffff22';
        ctx.beginPath();
        corners.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff55';
      for (let i = 0; i <= 8; i++) {
        const k = -half + i * MAT / 8;
        this.line(P, k, -half, k, half);
        this.line(P, -half, k, half, k);
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fcc419';
      this.line(P, -half, -half, half, -half); this.line(P, half, -half, half, half);
      this.line(P, half, half, -half, half); this.line(P, -half, half, -half, -half);

      // objek, disusun jauh ke dekat
      const items = [];
      for (const s of this.stars) if (!s.got) items.push({ k: 'star', o: s, p: P(s.x, s.y, 0.06) });
      for (const c of this.cones) items.push({ k: 'cone', o: c, p: P(c.x, c.y, 0.05) });
      items.push({ k: 'car', o: this.car, p: P(this.car.x, this.car.y, 0) });
      items.filter(i => i.p).sort((a, b) => b.p[2] - a.p[2]).forEach(i => {
        const [x, y, d] = i.p;
        if (i.k === 'star') {
          const bob = Math.sin(now / 250 + i.o.ph) * F * 0.012 / d;
          this.emoji('⭐', x, y - bob, F * 0.11 / d);
        } else if (i.k === 'cone') {
          this.emoji('🚧', x, y, F * 0.12 / d);
        } else {
          this.drawCar(P, F);
        }
      });
      for (const fx of this.fx) {
        const p = P(fx.x, fx.y, 0.1 + (0.6 - fx.t) * 0.3);
        if (!p) continue;
        ctx.globalAlpha = fx.t / 0.6;
        ctx.fillStyle = '#fcc419';
        ctx.font = `bold ${Math.round(F * 0.07 / p[2])}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('+1', p[0], p[1]);
        ctx.globalAlpha = 1;
      }
      // kereta di luar skrin? tunjuk anak panah
      const cpnt = P(this.car.x, this.car.y, 0);
      const out = !cpnt || Math.abs(cpnt[0]) > W / 2 - 10 || Math.abs(cpnt[1]) > H / 2 - 10;
      if (out && this.phase === 'go') {
        let dx, dy;
        if (cpnt) { dx = cpnt[0]; dy = cpnt[1]; } else {
          const wx = ox + rt[0] * this.car.x + fw[0] * this.car.y, wy = oy + rt[1] * this.car.x + fw[1] * this.car.y;
          dx = wx * r[0] + wy * r[1]; dy = 1;
        }
        const ang = Math.atan2(dy, dx), R = Math.min(W, H) * 0.36;
        ctx.save();
        ctx.translate(Math.cos(ang) * R, Math.sin(ang) * R);
        ctx.rotate(ang);
        ctx.fillStyle = '#fcc419';
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-10, -18); ctx.lineTo(-10, 18); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Cari kereta kau!', 0, -H * 0.3);
      }
      ctx.restore();
    }

    line(P, x1, y1, x2, y2) {
      // bahagi garisan supaya bahagian di belakang kamera dibuang dengan kemas
      const ctx = this.ctx, n = 8;
      let prev = null;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const p = P(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n);
        if (p && prev) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]);
        prev = p;
      }
      ctx.stroke();
    }

    emoji(e, x, y, size) {
      const ctx = this.ctx;
      ctx.fillStyle = '#fff';         // emoji ikut alfa fillStyle: pastikan legap
      ctx.font = `${Math.round(clamp(size, 6, 260))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(e, x, y);
      ctx.textBaseline = 'alphabetic';
    }

    drawCar(P, F) {
      const ctx = this.ctx, c = this.car, sa = Math.sin(c.a), ca = Math.cos(c.a);
      // titik kereta (l depan, w kanan) ke koordinat karpet
      const pt = (l, w, z) => P(c.x + sa * l + ca * w, c.y + ca * l - sa * w, z);
      const poly = (pts, fill) => {
        if (!pts.every(Boolean)) return;
        ctx.fillStyle = fill;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.fill();
      };
      const L = CAR_L / 2, Wd = CAR_W / 2;
      const color = (S.you && S.you.color) || '#ff4d6d';
      poly([pt(L + 0.01, -Wd - 0.01, 0), pt(L + 0.01, Wd + 0.01, 0), pt(-L - 0.01, Wd + 0.01, 0), pt(-L - 0.01, -Wd - 0.01, 0)], '#0006');
      // roda
      [[L * 0.6, -Wd], [L * 0.6, Wd], [-L * 0.6, -Wd], [-L * 0.6, Wd]].forEach(([l, w]) => {
        poly([pt(l + 0.02, w - 0.012, 0.005), pt(l + 0.02, w + 0.012, 0.005), pt(l - 0.02, w + 0.012, 0.005), pt(l - 0.02, w - 0.012, 0.005)], '#111');
      });
      const z = 0.035;
      poly([pt(L, -Wd, z), pt(L, Wd, z), pt(-L, Wd, z), pt(-L, -Wd, z)], color);
      poly([pt(L * 0.25, -Wd * 0.75, z + 0.03), pt(L * 0.25, Wd * 0.75, z + 0.03), pt(-L * 0.6, Wd * 0.75, z + 0.03),
        pt(-L * 0.6, -Wd * 0.75, z + 0.03)], '#0b0b1acc');
      poly([pt(L, -Wd * 0.8, z + 0.001), pt(L, -Wd * 0.4, z + 0.001), pt(L - 0.02, -Wd * 0.4, z + 0.001), pt(L - 0.02, -Wd * 0.8, z + 0.001)], '#fff3bf');
      poly([pt(L, Wd * 0.4, z + 0.001), pt(L, Wd * 0.8, z + 0.001), pt(L - 0.02, Wd * 0.8, z + 0.001), pt(L - 0.02, Wd * 0.4, z + 0.001)], '#fff3bf');
      const top = pt(0, 0, 0.16);
      if (top) this.emoji((S.you && S.you.emoji) || '🙂', top[0], top[1], F * 0.06 / top[2]);
    }

    destroy() {
      this.dead = true;
      if (AU.ctx) {
        AU.ctx.close().catch(() => {});
        AU.ctx = null;
      }
      cancelAnimationFrame(this.raf);
      clearTimeout(this.noGyroT);
      if (this.onOri) window.removeEventListener('deviceorientation', this.onOri);
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      this.video.srcObject = null;
      this.box.classList.remove('arbox');
    }
  }

  SCREENS.carar = (u, box) => {
    const v = new CarArView(box);
    S.carar = v;
    S.cleanup = () => { v.destroy(); if (S.carar === v) S.carar = null; };
    v.update(u);
  };
})();
