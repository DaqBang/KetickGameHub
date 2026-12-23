'use strict';
/* Tekan Pantas: tunggu hijau, tekan butang besar di phone. Tekan awal = -1. */
Hub.register({
  id: 'buzz', name: 'Tekan Pantas', icon: '⚡', min: 1, max: 8,
  desc: 'Tunggu skrin jadi HIJAU, terus tekan! Tekan awal kena tolak markah.',
  ROUNDS: 8,

  start(h) {
    this.h = h;
    this.r = 0;
    this.nextRound();
  },

  render(state) {
    const c = state === 'go' ? '#2f9e44' : state === 'wait' ? '#c92a2a' : '#495057';
    const label = state === 'go' ? 'TEKAN!' : state === 'wait' ? 'TUNGGU…' : 'Siap!';
    this.h.stage.innerHTML = `<div class="center">
      <div class="muted big" style="font-size:1.6rem">Pusingan ${this.r} / ${this.ROUNDS}</div>
      <div class="bz-circle ${state === 'go' ? 'pop' : ''}" style="--c:${c}">${label}</div>
      <div class="bz-list" id="bzList"></div></div>`;
    this.renderList();
  },

  renderList() {
    const el = $('#bzList');
    if (!el) return;
    const medals = ['🥇', '🥈', '🥉'];
    el.innerHTML = this.presses.map((x, i) => `<div style="--c:${x.p.color}">${medals[i] || '•'} ${x.p.emoji} ${esc(x.p.name)}
      <b>${x.ms} ms</b></div>`).join('') +
      [...this.early].map(id => this.h.players.find(p => p.id === id)).filter(Boolean)
        .map(p => `<div class="bad" style="--c:${p.color}">${p.emoji} ${esc(p.name)} (awal)</div>`).join('');
  },

  nextRound() {
    const h = this.h;
    this.r++;
    if (this.r > this.ROUNDS) { h.endGame(); return; }
    this.phase = 'wait';
    this.presses = [];
    this.early = new Set();
    this.render('wait');
    h.ui('*', { screen: 'buzzer', title: `Pusingan ${this.r}/${this.ROUNDS}`, label: 'TUNGGU…', color: '#c92a2a' });
    const r = this.r;
    h.after(1500 + Math.random() * 3500, () => { if (this.r === r) this.go(); });
  },

  go() {
    if (this.phase !== 'wait') return;
    const h = this.h;
    this.phase = 'go';
    this.t0 = Date.now();
    this.render('go');
    h.ui(h.online().filter(p => !this.early.has(p.id)),
      { screen: 'buzzer', title: `Pusingan ${this.r}/${this.ROUNDS}`, label: 'TEKAN!', color: '#2f9e44' });
    const r = this.r;
    h.after(3000, () => { if (this.r === r) this.finish(); });
  },

  onInput(p, m) {
    if (!m.buzz) return;
    const h = this.h;
    if (this.phase === 'wait') {
      if (this.early.has(p.id)) return;
      this.early.add(p.id);
      h.addScore(p, -1);
      h.ui(p, { screen: 'card', title: 'Terlalu awal! 😬', big: '-1', color: '#c92a2a', text: 'Tunggu pusingan seterusnya.' });
      h.toast(`${p.emoji} ${p.name} tekan awal!`);
      this.renderList();
      return;
    }
    if (this.phase !== 'go' || this.early.has(p.id) || this.presses.some(x => x.p === p)) return;
    const ms = Date.now() - this.t0;
    this.presses.push({ p, ms });
    const rank = this.presses.length;
    const pts = [3, 2, 1][rank - 1] || 0;
    if (pts) h.addScore(p, pts);
    h.ui(p, { screen: 'card', title: rank === 1 ? 'Paling laju! 🏆' : `Tempat ke-${rank}`, big: ms + ' ms',
      color: p.color, text: pts ? `+${pts} markah` : 'Laju lagi!' });
    if (rank === 1) h.vibrate(p, 120);
    this.renderList();
    const eligible = h.online().filter(x => !this.early.has(x.id));
    if (eligible.every(x => this.presses.some(y => y.p === x))) this.finish();
  },

  onLeave() {
    if (this.phase !== 'go') return;
    const eligible = this.h.online().filter(x => !this.early.has(x.id));
    if (eligible.every(x => this.presses.some(y => y.p === x))) this.finish();
  },

  finish() {
    if (this.phase !== 'go') return;
    const h = this.h;
    this.phase = 'between';
    Arena.round(this);
    h.stage.querySelector('.bz-circle').outerHTML = `<div class="bz-circle" style="--c:#495057">${
      this.presses.length ? esc(this.presses[0].p.emoji) + ' ' + this.presses[0].ms + 'ms' : 'Tiada!'}</div>`;
    h.online().filter(p => !this.presses.some(x => x.p === p) && !this.early.has(p.id))
      .forEach(p => h.ui(p, { screen: 'card', title: 'Terlepas! 🐢', big: '+0', color: '#495057', text: 'Fokus pusingan depan.' }));
    const r = this.r;
    h.after(2500, () => { if (this.r === r) this.nextRound(); });
  },

  stop() { this.phase = 'done'; },
});
