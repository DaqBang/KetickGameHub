'use strict';
const Lobby = {
  selected: 'buzz',
  page: 'home',
  show(h, page = 'home') {
    this.page = page;
    const {icon, brand, settings, card} = Neon;
    const nav = [['home','Laman utama'],['team','Pemain'],['tune','Tetapan']];
    const home = `<div class="feature">
      <div id="featureArt"></div>
      <div class="feature-copy">
        <div class="featured">${icon('star')} PILIHAN PARTI</div>
        <h1 id="featureTitle"></h1>
        <div id="meta"></div>
        <button class="n-action" id="launch">${icon('play')} Main sekarang</button>
      </div>
    </div>
    <div class="library n-heading">${icon('pad')} Koleksi Ketick <small>6 permainan</small></div>
    <div class="rail">${h.games.map(card).join('')}</div>`;
    const players = `<section class="room"><div class="room-banner"><div class="featured">${icon('team')} PARTI KETICK</div><h1 class="n-heading">Pemain di lobi</h1></div><div id="roster"></div></section>`;
    const options = `<section class="room"><h1 class="n-heading">Tetapan TV</h1><div class="preferences">${settings()}</div></section>`;
    h.stage.innerHTML = `<div class="console">
      <header>${brand}<div class="tv-label">${icon('wifi')} ${esc(h.info.name)} <span>${esc(h.info.ip)}:${h.info.port}</span></div></header>
      <nav>${nav.map(([key,label])=>`<button class="n-nav ${page===key?'active':''}" data-page="${key}">${icon(key)}${label}</button>`).join('')}</nav>
      <div class="content">${page==='home'?home:page==='team'?players:options}</div>
      <footer class="n-panel">
        <div>${icon('phone')}<span>Sambung telefon<small>Buka Ketick Controller pada Wi-Fi yang sama</small></span></div>
        <div class="pin">Kod TV <strong>${esc(h.info.pairingCode || '------')}</strong></div>
        <button class="n-nav" data-page="team">${icon('team')} <span id="playerCount"></span></button>
      </footer>
    </div>`;
    for (const b of document.querySelectorAll('[data-page]')) {
      b.onclick = () => this.show(h,b.dataset.page);
    }
    if (page === 'home') {
      const select = id => {
        const g = h.registry.get(id);
        const [title,color,genre] = Neon.games[id];
        const art = $('#featureArt');
        art.style.backgroundImage = `url(neon/covers/${id}.webp)`;
        art.dataset.game = id;
        $('#featureTitle').innerHTML = `Ketick <em style="--accent:${color}">${title}</em>`;
        $('#meta').innerHTML = `${icon('team')} ${g.min}–${g.max} pemain <b>✦</b> ${genre}`;
        this.selected = id;
        for (const c of document.querySelectorAll('.n-card')) c.classList.toggle('picked',c.dataset.id===id);
      };
      for (const b of document.querySelectorAll('.n-card')) {
        b.onfocus = () => select(b.dataset.id);
        b.onclick = () => h.startGame(b.dataset.id);
      }
      $('#launch').onclick = () => h.startGame(this.selected);
      const selected = document.querySelector(`.n-card[data-id="${this.selected}"]`);
      if (selected) selected.focus();
    } else {
      document.querySelector(page==='team'?'nav .active':'.n-toggle')?.focus();
    }
    this.players(h);
  },
  players(h) {
    const n = h.online().length;
    const count = $('#playerCount');
    if (count) count.textContent = `${n} / 8 pemain`;
    const roster = $('#roster');
    if (roster) roster.innerHTML = h.online().map(p =>
      `<div class="n-panel" style="--accent:${p.color}"><strong>${p.emoji}</strong>${esc(p.name)}<small>${p===h.host()?'★ HOST':'Pemain'}</small></div>`
    ).join('') + Array.from({length:8-n},(_,i)=>
      `<div class="vacant">${Neon.icon('pad')}Pemain ${n+i+1}</div>`).join('');
  },
  key(h,e) {
    const el = document.activeElement;
    const nav = [...document.querySelectorAll('nav button')];
    const cards = [...document.querySelectorAll('.n-card')];
    const switches = [...document.querySelectorAll('.n-toggle')];
    const row = [nav,cards,switches].find(r=>r.includes(el));
    const launch = $('#launch'), team = $('footer button'), active = $('nav .active');
    const selected = $('.picked') || switches[0] || team;
    const i = row?.indexOf(el);
    const columns = cards.length ? getComputedStyle(cards[0].parentElement).gridTemplateColumns.split(" ").length : 0;
    let next;
    switch (e.key) {
      case 'Escape': if (this.page !== 'home') this.show(h); break;
      case 'ArrowLeft': next = row===cards && i>0 ? cards[i-1] : active; break;
      case 'ArrowRight': next = row===cards ? cards[i+1] : row===nav ? selected : team; break;
      case 'ArrowUp': next = el===team ? selected : row===cards ? cards[i-columns] || launch : row?.[i-1]; break;
      case 'ArrowDown': next = el===launch ? selected : row?.[i+(row===cards?columns:1)] || team; break;
      case 'Enter': if (!e.repeat) el?.click(); break;
      default: return;
    }
    if (next && next!==el) { next.focus(); Neon.tone(); }
    e.preventDefault();
  }
};
