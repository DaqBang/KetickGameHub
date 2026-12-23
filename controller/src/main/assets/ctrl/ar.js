'use strict';
/*
 * Skrin 'ar' (Tembak Hantu). Kamera belakang jadi latar, giroskop (deviceorientation)
 * tentukan arah pandangan, hantu dilukis atas kanvas seolah-olah terapung dalam bilik.
 * Tiada ARCore: arah sahaja (yaw/pitch/roll), jarak hantu disimulasi.
 *
 * TV hantar { screen:'ar', phase:'ready'|'go'|'end', wave, waves, ... }.
 *   ready: { secs, title, text }         go: { ghosts:[{id,k,yaw,pitch,at}], speed, dur }
 *   end:   { title, text }
 * Phone balas { t:'input', hit:1, gid } | { hurt:1, gid } | { done:1 }.
 *
 * Tiada giroskop (contoh: uji dalam browser komputer)? Leret skrin untuk pusing, ketik untuk tembak.
 */
(function () {
  const D2R = Math.PI / 180;
  const HFOV = 55 * D2R;          // anggaran sudut pandangan mendatar kamera phone (potret)
  const START_D = 10, HIT_D = 1.3;
  const KIND = {
    hantu:   { icon: '👻', hp: 1, r: 0.5,  v: 0.55 },
    kelawar: { icon: '🦇', hp: 1, r: 0.35, v: 0.9 },
    pocong:  { icon: null, hp: 2, r: 0.55, v: 0.5 },
    raya:    { icon: '👹', hp: 8, r: 1.1,  v: 0.28 },
  };

  // ---------- Bunyi kecil (WebAudio) ----------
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
    zap() { this.tone(900, 160, 0.12, 'square', 0.06); },
    thud() { this.tone(260, 120, 0.12, 'triangle', 0.12); },
    kill() { this.tone(500, 60, 0.4, 'sawtooth', 0.09); this.tone(1200, 300, 0.25, 'sine', 0.05); },
    hurt() { this.tone(140, 40, 0.6, 'sawtooth', 0.18); },
    woo() { this.tone(260, 420, 0.9, 'sine', 0.035); },
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  function drawPocong(ctx, s) {
    ctx.fillStyle = '#f3f0e4';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.45, s * 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.28, -s * 1.38); ctx.lineTo(0, -s * 1.02); ctx.lineTo(s * 0.28, -s * 1.38);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b5b09c'; ctx.lineWidth = Math.max(1, s * 0.05);
    [-0.98, 0.25, 0.85].forEach(y => {
      ctx.beginPath(); ctx.moveTo(-s * 0.42, s * y); ctx.lineTo(s * 0.42, s * y); ctx.stroke();
    });
    ctx.fillStyle = '#2a2622';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.55, s * 0.27, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2b2b';
    ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.6, s * 0.05, 0, Math.PI * 2); ctx.arc(s * 0.1, -s * 0.6, s * 0.05, 0, Math.PI * 2); ctx.fill();
  }

  class ArView {
    constructor(box) {
      this.box = box;
      box.classList.add('arbox');
      box.innerHTML = `<div class="ar">
        <video playsinline muted autoplay></video>
        <canvas></canvas>
        <div class="ar-hud"><span id="arWave"></span><span id="arKills"></span><span id="arTime"></span></div>
        <div class="ar-note hidden" id="arNote"></div>
        <div class="ar-msg" id="arMsg"></div></div>`;
      this.video = box.querySelector('video');
      this.cv = box.querySelector('canvas');
      this.ctx = this.cv.getContext('2d');
      this.msgEl = box.querySelector('#arMsg');
      this.noteEl = box.querySelector('#arNote');
      this.hud = { wave: box.querySelector('#arWave'), kills: box.querySelector('#arKills'), time: box.querySelector('#arTime') };
      this.phase = 'none';
      this.ghosts = [];
      this.parts = [];
      this.kills = 0;
      this.gyro = false;
      this.aim = new AimCalibration();
      this.dir = null; this.up = [0, 1];
      this.mYaw = 0; this.mPitch = 0;
      this.lastShot = 0; this.recoil = 0; this.hurtT = 0; this.flashT = 0;
      this.dead = false;
      if (!controllerIO.browser) {
        this.startCamera();
        this.startSensors();
      } else this.note('Mod sentuhan · Kamera dan gerakan hanya dalam APK Android.');
      this.bindInput();
      this.last = performance.now();
      const loop = now => {
        if (this.dead) return;
        if (!Touch.paused) this.frame(now);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
      this.noGyroT = setTimeout(() => {
        if (!this.gyro) this.note('Mod sentuhan. Leret skrin untuk pusing, ketik untuk tembak.');
      }, 2000);
    }

    note(t) {
      this.noteEl.textContent = t;
      this.noteEl.classList.toggle('hidden', !t);
    }

    msg(html) {
      this.msgEl.innerHTML = html || '';
      this.msgEl.classList.toggle('show', !!html);
    }

    // ---------- Kamera ----------
    async startCamera() {
      const md = navigator.mediaDevices;
      if (!md || !md.getUserMedia) { this.note('Kamera tak disokong. Main dalam bilik gelap 🌑'); return; }
      try {
        const st = await md.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
        });
        if (this.dead) { st.getTracks().forEach(t => t.stop()); return; }
        this.stream = st;
        this.video.srcObject = st;
        this.video.play().catch(() => { /* autoplay disekat: cuba lagi bila ketik */ });
        this.box.querySelector('.ar').classList.add('cam');
      } catch (e) {
        this.note('Kamera tak dapat dibuka (' + (e && e.name || 'ralat') + '). Main dalam bilik gelap 🌑');
      }
    }

    // ---------- Giroskop ----------
    startSensors() {
      if (controllerIO.motionStart) { Motion.aim(this); return; }
      this.onOri = e => {
        if (Smart.manual || Touch.paused || !AimCalibration.valid(e)) return;
        this.lastMotion = performance.now();
        const a = e.alpha * D2R, b = e.beta * D2R, g = (e.gamma || 0) * D2R;
        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
        // Arah kamera belakang (-z peranti) dalam rangka bumi (x=Timur, y=Utara, z=Atas), R = Rz(a)Rx(b)Ry(g).
        const d = [-ca * sg - sa * sb * cg, -sa * sg + ca * sb * cg, -cb * cg];
        // Arah "atas dunia" dalam satah skrin, untuk condong (roll).
        const u = [-cb * sg, sb];
        if (!this.dir) { this.dir = d; this.up = u; } else {
          const k = 0.45;
          for (let i = 0; i < 3; i++) this.dir[i] += (d[i] - this.dir[i]) * k;
          const n = Math.hypot(this.dir[0], this.dir[1], this.dir[2]) || 1;
          for (let i = 0; i < 3; i++) this.dir[i] /= n;
          this.up[0] += (u[0] - this.up[0]) * k; this.up[1] += (u[1] - this.up[1]) * k;
        }
        if (!this.gyro) {
          this.gyro = true;
          this.box.querySelector('.stick').hidden = true;
          this.center.textContent = 'Gerakan · Pusat';
          this.note('');
        }
      };
      window.addEventListener('deviceorientation', this.onOri);
    }

    view() {
      if (this.gyro && this.dir) {
        const [x, y, z] = this.dir;
        return { ...this.aim.sample(Math.atan2(x,y),Math.asin(clamp(z,-1,1)),Smart.gain), roll: Math.atan2(this.up[0], this.up[1]) - (screen.orientation?.angle || 0) * D2R };
      }
      return { yaw: this.mYaw, pitch: this.mPitch, roll: 0 };
    }

    // ---------- Input ----------
    bindInput() {
      const surface = this.box.querySelector('.ar');
      surface.insertAdjacentHTML('beforeend', `<button class="pill recenter">Sentuh · Pusat</button>${Smart.stick}${Smart.action('A','Tembak','#00efbd')}`);
      this.center = surface.querySelector('.recenter');
      this.center.onclick = () => {
        if (this.gyro) {
          const [x,y,z] = this.dir;
          this.aim.center(Math.atan2(x,y), Math.asin(clamp(z,-1,1)), this.baseYaw || 0);
        }
        this.mYaw = this.baseYaw || 0; this.mPitch = 0;
        vib(20);
      };
      this.axis = [0,0];
      Touch.stick(surface.querySelector('.stick'), (x,y) => { this.axis = [x,y]; });
      Touch.button(surface.querySelector('.orb'), () => { AU.init(); this.shoot(); });
      Touch.bind(this.cv, e => {
        AU.init();
        if (this.video.paused && this.stream) this.video.play().catch(() => {});
        if (!Smart.manual && !this.gyro) window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
        if (this.gyro) { this.shoot(); return; }
        let x = e.clientX, y = e.clientY, moved = 0;
        return {
          move: p => {
            const dx = p.clientX-x, dy = p.clientY-y;
            moved += Math.abs(dx)+Math.abs(dy);
            x = p.clientX; y = p.clientY;
            this.mYaw = wrap(this.mYaw - dx * .006 * Smart.gain);
            this.mPitch = clamp(this.mPitch + dy * .006 * Smart.gain,-1.2,1.2);
          },
          end: cancelled => { if (!cancelled && moved < 12 && !this.gyro) this.shoot(); }
        };
      });
    }

    // ---------- Fasa dari TV ----------
    update(u) {
      this.hud.wave.textContent = u.wave ? `Gelombang ${u.wave}/${u.waves || '?'}` : '';
      if (u.phase === 'ready') {
        this.phase = 'ready';
        this.ghosts = [];
        this.readyEnd = performance.now() + (u.secs || 3) * 1000;
        this.readyHtml = controllerIO.browser
          ? `<div class="t">${esc(u.title || 'Bersedia')}</div><div>Sentuhan · Leret untuk membidik. Ketik skrin atau tekan A untuk menembak.</div>`
          : `<div class="t">${esc(u.title || 'Bersedia')}</div><div>${esc(u.text || '')}</div>
          <div class="tip">📱 Angkat phone macam kamera.<br>🔄 Pusing badan untuk cari hantu.<br>👆 Tekan skrin untuk tembak.</div>`;
        this.msg(this.readyHtml + '<div class="cd">…</div>');
      } else if (u.phase === 'go') {
        if (this.phase === 'go' && this.wave === u.wave) return;
        this.phase = 'go';
        this.wave = u.wave;
        this.speed = u.speed || 1;
        this.dur = u.dur || 60;
        this.t0 = performance.now() - (u.elapsed || 0) * 1000;
        this.doneSent = false;
        this.kills = u.kills || 0;
        const base = this.baseYaw = this.view().yaw;   // hantu disusun relatif kepada arah phone sekarang
        this.ghosts = (u.ghosts || []).map(s => {
          const k = KIND[s.k] || KIND.hantu;
          return {
            id: s.id, k: s.k, kind: k, at: +s.at || 0, hp: k.hp,
            yaw0: wrap(base + (+s.yaw || 0) * D2R), pitch0: (+s.pitch || 0) * D2R,
            yaw: 0, pitch: 0, d: START_D, age: 0, ph: Math.random() * 6.28, born: false, gone: Array.isArray(u.gone) && u.gone.includes(s.id), hitT: 0,
          };
        });
        this.msg('');
        AU.woo();
        this.checkDone();
      } else if (u.phase === 'end') {
        this.phase = 'end';
        this.ghosts = [];
        this.msg(`<div class="t">${esc(u.title || 'Tamat')}</div><div>${esc(u.text || '')}</div>`);
      }
    }

    // ---------- Tembak ----------
    shoot() {
      const now = performance.now();
      if (now - this.lastShot < 170) return;
      this.lastShot = now;
      this.recoil = Neon.prefs.motion ? 0 : 1;
      this.flashT = 0.08;
      if (this.phase !== 'go') { AU.zap(); return; }
      const g = this.target;
      if (!g) { AU.zap(); vib(15); return; }
      g.hp--;
      g.hitT = 0.15;
      this.burst(g.sx, g.sy, g.k === 'pocong' ? '#f3f0e4' : '#b197fc', g.hp > 0 ? 8 : 26);
      if (g.hp > 0) {
        g.d = Math.min(START_D, g.d + 0.7);   // tolak ke belakang sikit
        AU.thud(); vib(30);
        return;
      }
      g.gone = true;
      this.kills++;
      AU.kill(); vib(70);
      send({ t: 'input', hit: 1, gid: g.id });
      this.checkDone();
    }

    burst(x, y, c, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, v = 80 + Math.random() * 260;
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, c });
      }
    }

    checkDone() {
      if (this.phase !== 'go' || this.doneSent) return;
      if (this.ghosts.every(g => g.gone)) {
        this.doneSent = true;
        send({ t: 'input', done: 1 });
        this.msg('<div class="t">Bersih! 🎉</div><div>Semua hantu dah tumpas. Tunggu kawan-kawan…</div>');
      }
    }

    // ---------- Gelung animasi ----------
    frame(now) {
      if (this.gyro && (Smart.manual || now - this.lastMotion > 2000)) {
        this.gyro = false;
        this.box.querySelector('.stick').hidden = false;
        this.center.textContent = 'Sentuh · Pusat';
        this.aim = new AimCalibration();
        this.mYaw = this.baseYaw || 0; this.mPitch = 0;
      }
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      const cv = this.cv, ctx = this.ctx;
      if (!this.gyro) {
        this.mYaw = wrap(this.mYaw + this.axis[0]*dt*2*Smart.gain);
        this.mPitch = clamp(this.mPitch - this.axis[1]*dt*2*Smart.gain,-1.2,1.2);
      }
      const dpr = Neon.prefs.lite ? 1 : Math.min(2, window.devicePixelRatio || 1);
      const W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (this.phase === 'ready') {
        const left = Math.ceil((this.readyEnd - now) / 1000);
        const cd = this.msgEl.querySelector('.cd');
        if (cd) cd.textContent = left > 0 ? left : '🔫';
      }

      const v = this.view();
      const f = (Math.min(W,H) / 2) / Math.tan(HFOV / 2);
      const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
      const F = [cp * sy, cp * cy, sp], R = [cy, -sy, 0], U = [-sy * sp, -cy * sp, cp];

      // Simulasi hantu.
      const t = this.phase === 'go' ? (now - this.t0) / 1000 : 0;
      if (this.phase === 'go') {
        this.hud.time.textContent = '⏱ ' + Math.max(0, Math.ceil(this.dur - t));
        for (const g of this.ghosts) {
          if (g.gone || t < g.at) continue;
          if (!g.born) { g.born = true; if (Math.random() < 0.4) AU.woo(); }
          g.age += dt;
          g.hitT = Math.max(0, g.hitT - dt);
          const sp2 = g.kind.v * this.speed;
          if (g.k === 'pocong') {
            const hop = Math.abs(Math.sin(g.age * 3 + g.ph));
            g.d -= sp2 * dt * 2 * (hop > 0.6 ? 1 : 0.1);
            g.yaw = g.yaw0 + Math.sin(g.age * 0.4 + g.ph) * 0.12;
            g.pitch = g.pitch0 + hop * 0.1;
          } else if (g.k === 'kelawar') {
            g.d -= sp2 * dt;
            g.yaw = g.yaw0 + Math.sin(g.age * 1.8 + g.ph) * 0.35 + g.age * 0.12;
            g.pitch = g.pitch0 + Math.sin(g.age * 3.1 + g.ph) * 0.12;
          } else {
            g.d -= sp2 * dt;
            g.yaw = g.yaw0 + Math.sin(g.age * 0.6 + g.ph) * (g.k === 'raya' ? 0.12 : 0.25);
            g.pitch = g.pitch0 + Math.sin(g.age * 1.3 + g.ph) * 0.06;
          }
          if (g.d <= HIT_D) {
            g.gone = true;
            this.hurtT = 0.7;
            AU.hurt(); vib(300);
            send({ t: 'input', hurt: 1, gid: g.id });
            this.checkDone();
          }
        }
      } else {
        this.hud.time.textContent = '';
      }
      this.hud.kills.textContent = this.phase === 'go'
        ? `🔫 ${this.kills} · 👻 ${this.ghosts.filter(g => !g.gone).length}` : '';

      // Unjuran: dunia -> skrin (dalam rangka "rata", kemudian diputar ikut roll).
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(v.roll);
      let best = null;
      const off = [];
      const live = this.ghosts.filter(g => g.born && !g.gone).sort((a, b) => b.d - a.d);
      for (const g of live) {
        const c2 = Math.cos(g.pitch);
        const G = [c2 * Math.sin(g.yaw), c2 * Math.cos(g.yaw), Math.sin(g.pitch)];
        const x = G[0] * R[0] + G[1] * R[1] + G[2] * R[2];
        const y = G[0] * U[0] + G[1] * U[1] + G[2] * U[2];
        const z = G[0] * F[0] + G[1] * F[1] + G[2] * F[2];
        g.sx = NaN;
        if (z > 0.15) {
          const sx = f * x / z, sy2 = -f * y / z;
          const px = f * g.kind.r / g.d;
          if (Math.abs(sx) < W && Math.abs(sy2) < H) {
            g.sx = sx; g.sy = sy2; g.px = px;
            this.drawGhost(ctx, g, sx, sy2, px);
            const dist = Math.hypot(sx, sy2);
            if (dist < px * 0.95 + 18 && (!best || g.d < best.d)) best = g;
            continue;
          }
        }
        // Di belakang: tunjuk ke kiri/kanan supaya pemain tahu arah pusing.
        off.push({ g, a: z > 0.15 ? Math.atan2(x, y) : Math.atan2(x >= 0 ? 1 : -1, clamp(y, -0.5, 0.5)) });
      }
      this.target = best;

      // Anak panah tepi skrin untuk hantu di luar pandangan.
      const rr = Math.min(W, H) / 2 - 26;
      for (const o of off) {
        const near = o.g.d < 4;
        ctx.save();
        ctx.rotate(o.a);
        ctx.translate(0, -rr);
        ctx.fillStyle = near ? '#ff4d4d' : '#ffffffcc';
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(11, 6); ctx.lineTo(-11, 6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      // Percikan.
      for (const p of this.parts) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
        ctx.globalAlpha = clamp(p.life * 2, 0, 1);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      this.parts = this.parts.filter(p => p.life > 0);
      ctx.restore();

      this.drawHud(ctx, W, H, v, dt);
    }

    drawGhost(ctx, g, x, y, px) {
      ctx.save();
      ctx.translate(x, y);
      const fade = clamp(g.age / 0.6, 0, 1);
      ctx.globalAlpha = fade * (0.82 + Math.sin(g.age * 9 + g.ph) * 0.12);
      ctx.shadowColor = g.hitT > 0 ? '#ffffff' : (g.d < 3.5 ? '#ff2b2b' : '#b197fc');
      ctx.shadowBlur = g.hitT > 0 ? 40 : 18;
      if (g.k === 'pocong') {
        drawPocong(ctx, px);
      } else {
        ctx.font = `${Math.round(px * 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (g.k === 'kelawar') ctx.scale(1, 0.8 + Math.abs(Math.sin(g.age * 14)) * 0.3);
        ctx.fillText(g.kind.icon, 0, 0);
      }
      ctx.shadowBlur = 0;
      if (g.kind.hp > 1) {
        const w = Math.max(40, px * 1.6);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#0009';
        ctx.fillRect(-w / 2, -px * 1.5 - 12, w, 7);
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(-w / 2, -px * 1.5 - 12, w * g.hp / g.kind.hp, 7);
      }
      ctx.restore();
    }

    drawHud(ctx, W, H, v, dt) {
      const cx = W / 2, cy = H / 2;
      this.recoil = Math.max(0, this.recoil - dt * 6);
      this.flashT = Math.max(0, this.flashT - dt);
      this.hurtT = Math.max(0, this.hurtT - dt);
      const lock = !!this.target;
      const r = 26 + this.recoil * 8;
      ctx.strokeStyle = lock ? '#ff4d4d' : '#ffffffdd';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r - 10, cy); ctx.lineTo(cx - r + 8, cy);
      ctx.moveTo(cx + r - 8, cy); ctx.lineTo(cx + r + 10, cy);
      ctx.moveTo(cx, cy - r - 10); ctx.lineTo(cx, cy - r + 8);
      ctx.moveTo(cx, cy + r - 8); ctx.lineTo(cx, cy + r + 10);
      ctx.stroke();
      ctx.fillStyle = lock ? '#ff4d4d' : '#fff';
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();

      if (this.flashT > 0) {
        ctx.fillStyle = `rgba(255,240,180,${this.flashT * 3})`;
        ctx.beginPath(); ctx.arc(cx, H - 40, 60, 0, Math.PI * 2); ctx.fill();
      }
      if (this.hurtT > 0) {
        const gr = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.2, cx, cy, Math.max(W, H) * 0.7);
        gr.addColorStop(0, 'rgba(255,0,0,0)');
        gr.addColorStop(1, `rgba(255,0,0,${this.hurtT})`);
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, W, H);
      }

      // Radar: atas = arah depan.
      if (this.phase === 'go') {
        const R = 46, rx = W - R - 12, ry = H - R - 12;
        ctx.fillStyle = '#000a';
        ctx.beginPath(); ctx.arc(rx, ry, R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff44'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.sin(-HFOV / 2) * R, ry - Math.cos(HFOV / 2) * R);
        ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.sin(HFOV / 2) * R, ry - Math.cos(HFOV / 2) * R); ctx.stroke();
        for (const g of this.ghosts) {
          if (!g.born || g.gone) continue;
          const a = wrap(g.yaw - v.yaw), d = clamp(g.d / START_D, 0.08, 1) * (R - 5);
          ctx.fillStyle = g.d < 4 ? '#ff4d4d' : g.k === 'raya' ? '#fcc419' : '#e5dbff';
          ctx.beginPath(); ctx.arc(rx + Math.sin(a) * d, ry - Math.cos(a) * d, g.k === 'raya' ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); ctx.fill();
      }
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

  SCREENS.ar = (u, box) => {
    const v = new ArView(box);
    S.ar = v;
    S.cleanup = () => { v.destroy(); if (S.ar === v) S.ar = null; };
    v.update(u);
  };
})();
