'use strict';
/* Siapa Penipu: semua dapat perkataan rahsia kecuali seorang. Beri petunjuk, kemudian undi. */
Hub.register({
  id: 'impostor', name: 'Siapa Penipu', icon: '🕵️', min: 3, max: 8,
  desc: 'Semua dapat perkataan rahsia kecuali SEORANG penipu. Bincang, kemudian undi!',
  ROUNDS: 3, TALK_SECS: 120, VOTE_SECS: 25,

  start(h) {
    this.h = h;
    this.r = 0;
    this.nextRound();
  },

  secretCard(p, extra) {
    const imp = p === this.impostor;
    return Object.assign({
      screen: 'card', title: `Pusingan ${this.r}/${this.ROUNDS}`, hold: true, color: imp ? '#c92a2a' : '#5f3dc4',
      secretTitle: imp ? 'Kau PENIPU 🤫' : 'Perkataan rahsia', big: imp ? '???' : this.word,
      text: imp ? `Kategori: ${this.cat}. Menyamar, jangan kantoi!` : `Kategori: ${this.cat}`,
    }, extra);
  },

  nextRound() {
    const h = this.h;
    this.r++;
    const ps = h.online();
    if (this.r > this.ROUNDS || ps.length < 3) {
      if (ps.length < 3) h.toast('Perlu sekurang-kurangnya 3 pemain');
      h.endGame();
      return;
    }
    this.cat = pick(Object.keys(IMPOSTOR_WORDS));
    this.word = pick(IMPOSTOR_WORDS[this.cat]);
    this.impostor = pick(ps);
    this.roster = ps;
    this.ready = new Set();
    this.phase = 'reveal';
    ps.forEach(p => h.ui(p, this.secretCard(p, { button: 'Dah tengok ✓', note: 'Jangan tunjuk skrin kepada orang lain!' })));
    h.stage.innerHTML = `<div class="center pop"><div class="huge">🤫</div>
      <div class="big">Tengok kad rahsia di phone</div>
      <div class="lead muted">Tekan & tahan kad untuk lihat. Seorang daripada kamu ialah <b>PENIPU</b> dan tak tahu perkataannya.</div>
      <div class="lead">Kategori: <b>${esc(this.cat)}</b></div>
      <div class="lead">Sedia: <b id="imReady">0</b> / ${ps.length}</div></div>`;
    const r = this.r;
    h.timer(25, () => { if (this.r === r && this.phase === 'reveal') this.talk(); });
  },

  active() { return this.roster.filter(p => p.online); },

  talk() {
    const h = this.h;
    this.phase = 'talk';
    this.ready = new Set();
    const order = shuffle(this.active());
    h.stage.innerHTML = `<div class="center pop"><div class="huge">🗣️</div>
      <div class="big">Giliran beri petunjuk</div>
      <div class="lead muted">Ikut giliran, setiap orang sebut <b>SATU perkataan</b> yang berkait dengan perkataan rahsia.
        Penipu kena pandai menyamar! Boleh buat 2 pusingan petunjuk.</div>
      <div class="im-order">${order.map((p, i) => `<div style="--c:${p.color}">${i + 1}. ${p.emoji} ${esc(p.name)}</div>`).join('')}</div>
      <div class="lead">Tekan "Sedia undi" di phone bila dah siap: <b id="imReady">0</b> / ${order.length}</div></div>`;
    this.active().forEach(p => h.ui(p, this.secretCard(p, { button: 'Sedia undi 🗳️' })));
    const r = this.r;
    h.timer(this.TALK_SECS, () => { if (this.r === r && this.phase === 'talk') this.vote(); });
  },

  vote() {
    const h = this.h;
    this.phase = 'vote';
    this.votes = new Map();
    const act = this.active();
    act.forEach(p => h.ui(p, {
      screen: 'choices', title: 'Undi! Siapa penipu?', prompt: 'Pilih satu orang',
      options: act.filter(o => o !== p).map(o => ({ id: o.id, label: `${o.emoji} ${o.name}`, color: o.color })),
    }));
    h.stage.innerHTML = `<div class="center pop"><div class="huge">🗳️</div><div class="big">Undi sekarang di phone!</div>
      <div class="lead">Dah undi: <b id="imReady">0</b> / ${act.length}</div></div>`;
    const r = this.r;
    h.timer(this.VOTE_SECS, () => { if (this.r === r && this.phase === 'vote') this.tally(); });
  },

  onInput(p, m) {
    if (!this.roster || !this.roster.includes(p)) return;
    if ((this.phase === 'reveal' || this.phase === 'talk') && m.ok) {
      this.ready.add(p.id);
      this.setCount(this.ready.size);
      this.checkReady();
    } else if (this.phase === 'vote' && typeof m.choice === 'number') {
      if (m.choice === p.id || this.votes.has(p.id) || !this.roster.some(o => o.id === m.choice)) return;
      this.votes.set(p.id, m.choice);
      this.setCount(this.votes.size);
      this.h.ui(p, { screen: 'wait', icon: '🗳️', title: 'Undi dihantar', text: 'Tunggu semua orang undi…' });
      this.checkVotes();
    } else if (this.phase === 'guess' && p === this.impostor && typeof m.choice === 'number') {
      this.resolve(true, this.guessOpts[m.choice] === this.word);
    }
  },

  setCount(n) { const el = $('#imReady'); if (el) el.textContent = n; },

  checkReady() {
    const act = this.active();
    if (this.phase === 'reveal' && act.every(p => this.ready.has(p.id))) this.talk();
    else if (this.phase === 'talk' && this.ready.size > act.length / 2) this.vote();
  },

  checkVotes() {
    if (this.phase === 'vote' && this.active().every(p => this.votes.has(p.id))) this.tally();
  },

  tally() {
    const h = this.h;
    this.phase = 'tally';
    h.stopTimer();
    const count = new Map();
    this.votes.forEach(t => count.set(t, (count.get(t) || 0) + 1));
    const max = Math.max(0, ...count.values());
    const top = [...count.entries()].filter(([, n]) => n === max).map(([id]) => id);
    this.caught = max > 0 && top.length === 1 && top[0] === this.impostor.id;
    this.voteHtml = `<div class="im-votes">${this.roster.map(p => {
      const n = count.get(p.id) || 0;
      return `<div><span style="width:14rem" class="${p === this.impostor && this.caught ? 'imp' : ''}">${p.emoji} ${esc(p.name)}</span>
        <span class="bar" style="--c:${p.color};width:${n * 5}rem"></span><b>${n}</b></div>`;
    }).join('')}</div>`;
    if (this.caught && this.impostor.online) {
      this.phase = 'guess';
      const others = IMPOSTOR_WORDS[this.cat].filter(w => w !== this.word);
      this.guessOpts = shuffle([this.word, ...shuffle(others).slice(0, 5)]);
      h.ui(this.impostor, {
        screen: 'choices', title: 'Kantoi! Peluang terakhir', prompt: `Teka perkataan rahsia (${this.cat}) untuk curi markah`,
        options: this.guessOpts.map((w, i) => ({ id: i, label: w, color: ANS_COLORS[i % 4] })),
      });
      h.ui(this.active().filter(p => p !== this.impostor), { screen: 'wait', icon: '🕵️', title: 'Penipu dah kantoi!',
        text: `${this.impostor.name} sedang cuba teka perkataan…` });
      h.stage.innerHTML = `<div class="center pop"><div class="big">Penipu ialah ${this.impostor.emoji} ${esc(this.impostor.name)}! 🕵️</div>
        ${this.voteHtml}<div class="lead">Dia ada satu peluang teka perkataan rahsia untuk curi markah…</div></div>`;
      const r = this.r;
      h.timer(15, () => { if (this.r === r && this.phase === 'guess') this.resolve(true, false); });
    } else {
      this.resolve(this.caught, false);
    }
  },

  resolve(caught, guessed) {
    if (this.phase === 'res') return;
    const h = this.h;
    this.phase = 'res';
    h.stopTimer();
    const imp = this.impostor;
    let msg;
    if (!caught) {
      h.addScore(imp, 3);
      msg = `Penipu terlepas! ${imp.emoji} ${esc(imp.name)} dapat +3`;
    } else if (guessed) {
      h.addScore(imp, 2);
      msg = `Kantoi, tapi penipu teka betul! ${imp.emoji} ${esc(imp.name)} curi +2`;
    } else {
      this.roster.filter(p => p !== imp).forEach(p => h.addScore(p, this.votes.get(p.id) === imp.id ? 2 : 1));
      msg = 'Penipu ditangkap! Pengundi tepat +2, yang lain +1';
    }
    h.stage.innerHTML = `<div class="center pop">
      <div class="lead muted">Perkataan rahsia</div><div class="huge">${esc(this.word)}</div>
      <div class="big">Penipu: ${imp.emoji} ${esc(imp.name)}</div>
      ${this.voteHtml || ''}<div class="lead">${msg}</div></div>`;
    this.active().forEach(p => {
      const win = p === imp ? !caught || guessed : caught && !guessed;
      h.ui(p, { screen: 'card', title: win ? 'Menang pusingan! 🎉' : 'Kalah pusingan 😅', big: this.word,
        color: win ? '#2f9e44' : '#495057', text: `Penipu: ${imp.emoji} ${imp.name}` });
    });
    const r = this.r;
    h.after(8000, () => { if (this.r === r) this.nextRound(); });
  },

  onLeave(p) {
    if (this.phase === 'res' || !this.roster || !this.roster.includes(p)) return;
    if (this.active().length < 3) { this.h.toast('Pemain tak cukup'); this.h.endGame(); return; }
    if (p === this.impostor) {
      this.h.toast('Penipu terputus. Pusingan baru…');
      this.phase = 'res';
      this.h.stopTimer();
      const r = this.r;
      this.h.after(2000, () => { if (this.r === r) this.nextRound(); });
      return;
    }
    if (this.phase === 'reveal' || this.phase === 'talk') this.checkReady();
    if (this.phase === 'vote') this.checkVotes();
  },

  stop() { this.phase = 'done'; },
});

