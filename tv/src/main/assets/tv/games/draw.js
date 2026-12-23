'use strict';
/* Lukis & Teka: seorang lukis di phone (keluar di TV), yang lain taip tekaan. */
Hub.register({
  id: 'draw', name: 'Lukis & Teka', icon: '🎨', min: 2, max: 8,
  desc: 'Seorang lukis di phone, lukisan keluar di TV. Yang lain cepat-cepat teka!',
  SECS: 70,

  start(h) {
    this.h = h;
    const ids = shuffle(h.online()).map(p => p.id);
    const cycles = ids.length <= 3 ? 2 : 1;
    this.order = [];
    for (let c = 0; c < cycles; c++) this.order.push(...ids);
    this.idx = -1;
    this.round = 0;
    this.next();
  },

  norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); },

  next() {
    const h = this.h;
    this.phase = 'pick';
    let drawer = null;
    while (!drawer && ++this.idx < this.order.length) {
      drawer = h.players.find(p => p.id === this.order[this.idx] && p.online) || null;
    }
    if (!drawer || h.online().length < 2) { h.endGame(); return; }
    this.drawer = drawer;
    this.round++;
    this.words = shuffle(DRAW_WORDS).slice(0, 3);
    h.stage.innerHTML = `<div class="center pop"><div class="huge">${drawer.emoji}</div>
      <div class="big">${esc(drawer.name)} sedang pilih perkataan…</div>
      <div class="muted lead">Pusingan ${this.idx + 1} / ${this.order.length}</div></div>`;
    h.ui(drawer, {
      screen: 'choices', title: 'Giliran kau melukis!', prompt: 'Pilih satu perkataan',
      options: this.words.map((w, i) => ({ id: i, label: w, color: ANS_COLORS[i] })),
    });
    h.ui(h.online().filter(p => p !== drawer), { screen: 'wait', icon: '🎨', title: `${drawer.name} sedang pilih…`, text: 'Bersedia untuk meneka!' });
    const round = this.round;
    h.timer(12, () => { if (this.round === round && this.phase === 'pick') this.begin(this.words[0]); });
  },

  begin(word) {
    const h = this.h;
    this.phase = 'draw';
    this.word = word;
    this.solved = new Set();
    this.shown = new Set();
    this.last = null;
    const d = this.drawer;
    h.stage.innerHTML = `<div class="dr-wrap"><div class="dr-board">
      <div class="dr-top"><span>${d.emoji} <b>${esc(d.name)}</b> sedang melukis</span><span class="dr-hint" id="drHint"></span></div>
      <canvas id="drCanvas" class="dr-canvas" width="1000" height="750"></canvas></div>
      <div class="dr-feed"><h3>Tekaan</h3><ul id="drFeed"></ul></div></div>`;
    this.ctx = $('#drCanvas').getContext('2d');
    this.ctx.fillStyle = '#fff';
    this.ctx.fillRect(0, 0, 1000, 750);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.renderHint();
    const letters = word.replace(/[^a-z]/gi, '').length;
    h.ui(d, { screen: 'draw', title: 'Lukis', word });
    h.ui(h.online().filter(p => p !== d), {
      screen: 'text', title: `Teka lukisan ${d.name}`,
      prompt: `${letters} huruf${/\s/.test(word) ? ', ' + word.split(/\s+/).length + ' perkataan' : ''}`,
      placeholder: 'Taip tekaan…',
    });
    const round = this.round;
    h.timer(this.SECS, () => { if (this.round === round) this.reveal(); }, l => {
      if (l === Math.floor(this.SECS / 2) || (l === 15 && word.length > 4)) this.revealLetter();
    });
  },

  renderHint() {
    const el = $('#drHint');
    if (!el) return;
    el.textContent = [...this.word].map((c, i) => (/[a-z]/i.test(c) ? (this.shown.has(i) ? c.toUpperCase() : '_') : (c === ' ' ? '  ' : c))).join(' ');
  },

  revealLetter() {
    const hidden = [...this.word].map((c, i) => i).filter(i => /[a-z]/i.test(this.word[i]) && !this.shown.has(i));
    if (hidden.length > 1) { this.shown.add(pick(hidden)); this.renderHint(); }
  },

  feed(html, cls) {
    const ul = $('#drFeed');
    if (!ul) return;
    const li = document.createElement('li');
    if (cls) li.className = cls;
    li.innerHTML = html;
    ul.appendChild(li);
    while (ul.children.length > 14) ul.removeChild(ul.firstChild);
  },

  onInput(p, m) {
    if (this.phase === 'pick' && p === this.drawer && typeof m.choice === 'number' && this.words[m.choice]) {
      this.begin(this.words[m.choice]);
      return;
    }
    if (this.phase !== 'draw') return;
    if (p === this.drawer && Array.isArray(m.d)) { this.paint(m.d); return; }
    if (p !== this.drawer && typeof m.text === 'string') this.guess(p, m.text);
  },

  paint(ops) {
    const ctx = this.ctx;
    for (const op of ops.slice(0, 400)) {
      if (!Array.isArray(op)) continue;
      if (op[0] === 'c') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, 750); this.last = null; continue; }
      const x = +op[1], y = +op[2];
      if (!isFinite(x) || !isFinite(y)) continue;
      if (op[0] === 'b') {
        const col = /^#[0-9a-f]{6}$/i.test(op[3]) ? op[3] : '#000000';
        const w = Math.min(60, Math.max(1, +op[4] || 6));
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); ctx.arc(x, y, w / 2, 0, Math.PI * 2); ctx.fill();
        this.last = [x, y];
      } else if (op[0] === 'm' && this.last) {
        ctx.beginPath(); ctx.moveTo(this.last[0], this.last[1]); ctx.lineTo(x, y); ctx.stroke();
        this.last = [x, y];
      }
    }
  },

  lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return dp[a.length][b.length];
  },

  guess(p, text) {
    const h = this.h;
    if (this.solved.has(p.id)) return;
    const g = this.norm(text), w = this.norm(this.word);
    if (!g) return;
    if (g === w) {
      this.solved.add(p.id);
      const pts = 50 + Math.round(h.timeLeft() * 3);
      h.addScore(p, pts);
      h.addScore(this.drawer, 25);
      this.feed(`✅ ${p.emoji} ${esc(p.name)} teka betul! (+${pts})`, 'ok');
      h.ui(p, { screen: 'card', title: 'Betul! 🎉', big: this.word, color: '#2f9e44', text: `+${pts} markah. Tunggu yang lain…` });
      h.vibrate(p, 100);
      h.toastTo(this.drawer, `${p.name} dah teka betul! +25`);
      this.checkAll();
    } else {
      this.feed(`${p.emoji} ${esc(p.name)}: ${esc(text.slice(0, 30))}`);
      if (w.length > 3 && this.lev(g, w) === 1) h.toastTo(p, 'Hampir betul! 🤏');
    }
  },

  checkAll() {
    const guessers = this.h.online().filter(p => p !== this.drawer);
    if (this.phase === 'draw' && guessers.length && guessers.every(p => this.solved.has(p.id))) this.reveal();
  },

  onLeave(p) {
    if (p === this.drawer && (this.phase === 'draw' || this.phase === 'pick')) {
      this.h.toast(`${p.name} (pelukis) terputus. Langkau giliran.`);
      if (this.phase === 'pick') { this.word = this.words[0]; this.solved = new Set(); }
      this.phase = 'draw';
      this.reveal();
      return;
    }
    if (this.h.online().length < 2) { this.h.endGame(); return; }
    this.checkAll();
  },

  reveal() {
    if (this.phase !== 'draw') return;
    const h = this.h;
    this.phase = 'reveal';
    h.stopTimer();
    this.shown = new Set([...this.word].map((c, i) => i));
    this.renderHint();
    this.feed(`🔔 Jawapan: <b>${esc(this.word)}</b>`, 'sys');
    h.ui('*', { screen: 'card', title: 'Jawapan', big: this.word, color: '#5f3dc4',
      text: `${this.solved.size} orang teka betul` });
    const round = this.round;
    h.after(5000, () => { if (this.round === round) this.next(); });
  },

  stop() { this.phase = 'done'; this.ctx = null; },
});
