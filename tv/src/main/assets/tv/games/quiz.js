'use strict';
/* Kuiz Rumah: soalan di TV, pilih jawapan di phone. Lebih cepat, lebih markah. */
Hub.register({
  id: 'quiz', name: 'Kuiz Rumah', icon: '❓', min: 1, max: 8,
  desc: 'Soalan keluar di TV, jawab di phone. Lebih cepat jawab, lebih banyak markah.',
  ROUNDS: 10, SECS: 15,

  start(h) {
    this.h = h;
    this.qs = shuffle(QUIZ_QUESTIONS).slice(0, this.ROUNDS);
    this.i = -1;
    this.next();
  },

  next() {
    const h = this.h;
    this.i++;
    if (this.i >= this.qs.length) { h.endGame(); return; }
    const q = this.qs[this.i];
    const order = shuffle([0, 1, 2, 3]);
    this.opts = order.map(k => q.a[k]);
    this.correct = order.indexOf(0);
    this.answers = new Map();
    this.phase = 'ask';
    this.t0 = Date.now();
    h.stage.innerHTML = `<div class="quiz pop">
      <div class="q-head">Soalan ${this.i + 1} / ${this.qs.length}</div>
      <div class="q-text">${esc(q.q)}</div>
      <div class="q-ans">${this.opts.map((t, k) => `<div style="--c:${ANS_COLORS[k]}" data-k="${k}">
        <span class="sh">${ANS_SHAPES[k]}</span><span>${esc(t)}</span><span class="n hidden"></span></div>`).join('')}</div>
      <div class="q-count">Dah jawab: <b id="qCount">0</b> / ${h.online().length}</div></div>`;
    h.ui('*', {
      screen: 'choices', title: `Soalan ${this.i + 1}/${this.qs.length}`, prompt: q.q,
      options: this.opts.map((t, k) => ({ id: k, label: t, color: ANS_COLORS[k], icon: ANS_SHAPES[k] })),
    });
    h.timer(this.SECS, () => this.reveal());
  },

  onInput(p, m) {
    if (this.phase !== 'ask' || typeof m.choice !== 'number' || this.answers.has(p.id)) return;
    if (m.choice < 0 || m.choice > 3) return;
    this.answers.set(p.id, { c: m.choice, ms: Date.now() - this.t0 });
    const el = $('#qCount');
    if (el) el.textContent = this.answers.size;
    this.checkAll();
  },

  onLeave() { this.checkAll(); },
  onJoin() { /* pemain baru main bermula soalan seterusnya */ },

  checkAll() {
    const on = this.h.online();
    if (this.phase === 'ask' && on.length && on.every(p => this.answers.has(p.id))) this.reveal();
  },

  reveal() {
    if (this.phase !== 'ask') return;
    const h = this.h;
    this.phase = 'reveal';
    h.stopTimer();
    const counts = [0, 0, 0, 0];
    let right = 0;
    h.online().forEach(p => {
      const a = this.answers.get(p.id);
      if (a) counts[a.c]++;
      if (a && a.c === this.correct) {
        right++;
        const pts = 500 + Math.round(500 * Math.max(0, 1 - a.ms / (this.SECS * 1000)));
        h.addScore(p, pts);
        h.ui(p, { screen: 'card', title: 'Betul! ✅', big: '+' + pts, color: '#2f9e44', text: 'Jawapan: ' + this.opts[this.correct] });
        h.vibrate(p, 80);
      } else {
        h.ui(p, { screen: 'card', title: a ? 'Salah ❌' : 'Masa tamat ⏰', big: '+0', color: '#c92a2a',
          text: 'Jawapan betul: ' + this.opts[this.correct] });
      }
    });
    h.stage.querySelectorAll('.q-ans > div').forEach(d => {
      const k = +d.dataset.k;
      d.classList.add(k === this.correct ? 'ok' : 'dim');
      const n = d.querySelector('.n');
      n.textContent = counts[k] + ' 👤';
      n.classList.remove('hidden');
    });
    const qc = h.stage.querySelector('.q-count');
    if (qc) qc.innerHTML = `✅ ${right} orang jawab betul`;
    const i = this.i;
    h.after(5000, () => { if (this.i === i && this.phase === 'reveal') this.next(); });
  },

  stop() { this.phase = 'done'; },
});
