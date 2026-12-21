'use strict';
/*
 * Skrin 'wheel' (Lumba Stereng). Phone dipegang melintang macam stereng.
 * Sudut graviti dalam satah skrin (devicemotion) jadi sudut stereng, relatif kepada
 * cara phone dipegang masa undur mula. Tekan & tahan di mana-mana pada skrin = minyak.
 *
 * TV hantar { screen:'wheel', phase:'ready'|'go'|'end', race, races, ... }.
 *   ready: { secs, title, text, laps }   go: { lap, laps, pos, n, done }   end: { title, text }
 * Phone balas { t:'input', s, g } kira-kira 20 kali sesaat (s: -1 kiri .. 1 kanan, g: 0/1).
 *
 * Tiada sensor (contoh: uji dalam browser komputer)? Minyak auto, tekan separuh kiri/kanan skrin untuk belok.
 */
(function () {
  const R2D = 180 / Math.PI;
  const FULL_LOCK = 40;            // darjah senget untuk stereng penuh

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrapDeg(a) { while (a > 180) a -= 360; while (a < -180) a += 360; return a; }

  class WheelView {
    constructor(box) {
      this.box = box;
      box.classList.add('arbox');
      box.innerHTML = `<div class="wh"><canvas></canvas></div>`;
      this.cv = box.querySelector('canvas');
      this.ctx = this.cv.getContext('2d');
      this.phase = 'ready';
      this.u = {};
      this.theta = null;           // sudut graviti sekarang (darjah)
      this.zero = null;            // sudut neutral (dikalibrasi masa undur)
      this.steer = 0;
      this.gas = 0;
      this.touches = new Map();    // pointerId -> x (0..1 dalam bingkai pegangan)
      this.sensor = false;
      this.lastSent = '';
      this.sentAt = 0;
      this.dead = false;

      this.onMotion = e => {
        const g = e.accelerationIncludingGravity;
        if (!g || g.x == null || g.y == null) return;
        if (Math.hypot(g.x, g.y) < 3) return;      // phone hampir rata: sudut tak stabil
        const th = Math.atan2(g.x, g.y) * R2D;
        this.theta = this.theta == null ? th : this.theta + wrapDeg(th - this.theta) * 0.35;
        if (!this.sensor) { this.sensor = true; if (this.zero == null) this.zero = this.theta; }
        if (this.phase !== 'go') this.zero = this.theta;   // kalibrasi berterusan sebelum mula
      };
      window.addEventListener('devicemotion', this.onMotion);

      const pos = e => {
        const r = this.cv.getBoundingClientRect();
        const px = e.clientX - r.left, py = e.clientY - r.top;
        // tukar ke paksi "kiri-kanan" mengikut cara phone dipegang
        const rot = this.holdRot() * Math.PI / 180;
        const dx = px - r.width / 2, dy = py - r.height / 2;
        const lx = dx * Math.cos(rot) + dy * Math.sin(rot);
        const span = Math.abs(Math.cos(rot)) * r.width + Math.abs(Math.sin(rot)) * r.height;
        return clamp(0.5 + lx / span, 0, 1);
      };
      this.onDown = e => {
        e.preventDefault();
        try { this.cv.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
        this.touches.set(e.pointerId, pos(e));
        vib(15);
      };
      this.onMove = e => { if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, pos(e)); };
      this.onUp = e => { this.touches.delete(e.pointerId); };
      this.cv.addEventListener('pointerdown', this.onDown);
      this.cv.addEventListener('pointermove', this.onMove);
      this.cv.addEventListener('pointerup', this.onUp);
      this.cv.addEventListener('pointercancel', this.onUp);

      const loop = () => {
        if (this.dead) return;
        this.tick();
        this.draw();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    /** Putaran paparan (0/±90/180) supaya tulisan tegak ikut cara phone dipegang. */
    holdRot() {
      if (!this.sensor || this.zero == null) return 0;
      return Math.round(this.zero / 90) * 90;
    }

    update(u) {
      this.u = Object.assign({}, this.u, u);
      if (u.phase === 'ready') {
        this.phase = 'ready';
        this.readyEnd = performance.now() + (u.secs || 3) * 1000;
        this.u.done = 0; this.u.pos = 0; this.u.lap = 0;
      } else if (u.phase === 'go') {
        if (this.phase !== 'go') vib(200);
        this.phase = 'go';
      } else if (u.phase === 'end') {
        this.phase = 'end';
      }
    }

    tick() {
      if (this.sensor && this.theta != null && this.zero != null) {
        // Pusing phone ikut jam (macam stereng ke kanan) = sudut graviti berkurang.
        this.steer = clamp(-wrapDeg(this.theta - this.zero) / FULL_LOCK, -1, 1);
        this.gas = this.touches.size ? 1 : 0;
      } else {
        // Mod butang: minyak auto, separuh kiri/kanan untuk belok.
        let s = 0;
        this.touches.forEach(x => { s += x < 0.5 ? -1 : 1; });
        this.steer = clamp(s, -1, 1);
        this.gas = 1;
      }
      if (Math.abs(this.steer) < 0.06) this.steer = 0;     // zon mati kecil
      if (this.phase !== 'go') return;
      const now = performance.now();
      const msg = `${this.steer.toFixed(2)}|${this.gas}`;
      if (msg !== this.lastSent || now - this.sentAt > 400) {
        if (now - this.sentAt < 45) return;               // maks ~20 mesej sesaat
        this.lastSent = msg;
        this.sentAt = now;
        send({ t: 'input', s: +this.steer.toFixed(2), g: this.gas });
      }
    }

    draw() {
      const cv = this.cv, dpr = window.devicePixelRatio || 1;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      }
      const x = this.ctx, u = this.u;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, w, h);
      const color = (S.you && S.you.color) || '#4dabf7';
      // minyak: latar menyala
      if (this.gas && this.phase === 'go') {
        const gr = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
        gr.addColorStop(0, color + '55'); gr.addColorStop(1, '#0000');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
      }
      // bingkai mengikut cara phone dipegang
      const rot = this.holdRot();
      const side = Math.abs(rot) === 90;
      const W = side ? h : w, H = side ? w : h;
      x.save();
      x.translate(w / 2, h / 2);
      x.rotate(rot * Math.PI / 180);
      x.translate(-W / 2, -H / 2);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#fff';

      // stereng
      const R = Math.min(W * 0.3, H * 0.36), cx = W / 2, cy = H * 0.56;
      x.save();
      x.translate(cx, cy);
      x.rotate(this.steer * FULL_LOCK * 2.2 * Math.PI / 180);
      x.lineWidth = R * 0.16;
      x.strokeStyle = '#dee2e6';
      x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = color;
      x.beginPath(); x.arc(0, 0, R, -Math.PI * 0.62, -Math.PI * 0.38); x.stroke();
      x.lineWidth = R * 0.12;
      x.strokeStyle = '#adb5bd';
      x.beginPath();
      x.moveTo(-R, 0); x.lineTo(R, 0);
      x.moveTo(0, 0); x.lineTo(0, R);
      x.stroke();
      x.fillStyle = '#495057';
      x.beginPath(); x.arc(0, 0, R * 0.26, 0, Math.PI * 2); x.fill();
      x.fillStyle = color;
      x.font = `${Math.round(R * 0.26)}px system-ui, sans-serif`;
      x.fillText((S.you && S.you.emoji) || '🏎️', 0, 2);
      x.restore();

      // bar arah stereng
      const bw = W * 0.6, bx = (W - bw) / 2, by = H - 26;
      x.fillStyle = '#ffffff22';
      x.fillRect(bx, by, bw, 8);
      x.fillStyle = color;
      const sx = bx + bw / 2 + this.steer * bw / 2;
      x.fillRect(Math.min(sx, bx + bw / 2), by, Math.abs(sx - bx - bw / 2), 8);
      x.fillStyle = '#fff';
      x.fillRect(bx + bw / 2 - 1, by - 4, 2, 16);

      // teks atas
      const big = Math.round(Math.min(W, H) * 0.09);
      if (this.phase === 'ready') {
        const left = Math.max(0, Math.ceil((this.readyEnd - performance.now()) / 1000));
        x.font = `bold ${big}px system-ui, sans-serif`;
        x.fillText(u.title || 'Bersedia', W / 2, H * 0.09);
        x.font = `${Math.round(big * 0.55)}px system-ui, sans-serif`;
        x.fillStyle = '#ffffffcc';
        x.fillText(`${u.text || ''} · ${left || 'GO'}`, W / 2, H * 0.17);
        x.fillText(this.sensor ? (side ? 'Bagus! Senget untuk belok, tekan untuk minyak' : '📱 Pegang phone melintang macam stereng')
          : 'Tiada sensor: tekan kiri/kanan untuk belok', W / 2, H * 0.24);
      } else if (this.phase === 'go') {
        x.font = `bold ${Math.round(big * 1.3)}px system-ui, sans-serif`;
        x.textAlign = 'left';
        x.fillText(u.pos ? `#${u.pos}` : '', 16, H * 0.1);
        x.font = `${Math.round(big * 0.6)}px system-ui, sans-serif`;
        x.fillStyle = '#ffffffaa';
        x.fillText(u.n ? `daripada ${u.n}` : '', 16, H * 0.1 + big * 1.05);
        x.textAlign = 'right';
        x.fillStyle = '#fff';
        x.font = `bold ${Math.round(big * 0.9)}px system-ui, sans-serif`;
        x.fillText(u.done ? '🏁 Tamat!' : `Pusingan ${u.lap || 1}/${u.laps || 3}`, W - 16, H * 0.1);
        x.font = `${Math.round(big * 0.55)}px system-ui, sans-serif`;
        x.fillStyle = this.gas ? color : '#ffffff88';
        x.fillText(this.sensor ? (this.gas ? '🔥 MINYAK' : '👆 Tekan untuk minyak') : '◀ tekan kiri · kanan ▶', W - 16, H * 0.1 + big * 1.05);
      } else {
        x.fillStyle = '#000a';
        x.fillRect(0, 0, W, H);
        x.fillStyle = '#fff';
        x.font = `bold ${Math.round(big * 1.2)}px system-ui, sans-serif`;
        x.fillText(u.title || 'Tamat', W / 2, H * 0.42);
        x.font = `${Math.round(big * 0.55)}px system-ui, sans-serif`;
        x.fillText(u.text || '', W / 2, H * 0.55);
      }
      x.restore();
    }

    destroy() {
      this.dead = true;
      cancelAnimationFrame(this.raf);
      window.removeEventListener('devicemotion', this.onMotion);
      if (this.phase === 'go') send({ t: 'input', s: 0, g: 0 });
      this.box.classList.remove('arbox');
    }
  }

  SCREENS.wheel = (u, box) => {
    const v = new WheelView(box);
    S.wheel = v;
    S.cleanup = () => { v.destroy(); if (S.wheel === v) S.wheel = null; };
    v.update(u);
  };
})();
