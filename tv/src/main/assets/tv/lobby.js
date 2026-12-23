'use strict';

// Navigation is local to the TV. The multiplayer phase stays "lobby" on every page.
const LauncherGames = {
  quiz: ['Trivia', 'Read the question on TV and pick an answer on your phone. Faster correct answers earn more points.', 'Tap a choice'],
  buzz: ['Reaction', 'Wait for green, then hit your buzzer. The first three players score 3, 2 and 1 points. Tap early and lose a point.', 'Tap the buzzer'],
  draw: ['Drawing', 'Choose a word and sketch it on your phone. Everyone else watches the TV and types a guess before time runs out.', 'Draw or type'],
  impostor: ['Social deduction', 'Check your secret card privately. Give clues and vote for the player without the word. A caught impostor gets a chance to guess it.', 'Reveal and vote'],
  ghost: ['AR action', 'Aim your phone and tap to shoot the ghosts. Clear each wave before they reach you. Swipe to turn if motion controls are unavailable.', 'Aim and tap'],
  carar: ['AR racing', 'Point your phone at the floor to place the track. Steer left and right to collect stars and avoid spinning out on cones.', 'Steer with arrows']
};

const Lobby = {
  selected: 'buzz',
  page: 'home',
  history: [],
  focus: {},
  remember() {
    const el = document.activeElement;
    if (el?.dataset?.key) this.focus[this.page] = el.dataset.key;
  },
  back(h) {
    if (this.page === 'home') {
      if (!document.activeElement?.matches('.n-card')) {
        $('.picked')?.focus();
        return true;
      }
      return false;
    }
    Neon.tone();
    this.show(h, this.history.pop() || 'home');
    return true;
  },
  go(h, page) {
    this.remember();
    if (page === 'home') this.history = [];
    else if (page !== this.page) {
      const prior = this.history.indexOf(page);
      if (prior >= 0) this.history.length = prior;
      else this.history.push(this.page);
    }
    // Entering a destination from the sidebar lands on its primary control.
    // Back, in contrast, restores the control that opened the next page.
    if (document.activeElement?.closest('nav')) delete this.focus[page];
    this.show(h, page);
  },
  actions(extra) {
    return `<div class="actions" data-row>
      <button id="launch" class="n-action" data-key="play">${Neon.icon('play')} Play Now</button>
      ${extra}
    </div>`;
  },
  artwork() {
    return `<div id="featureArt" data-game="${this.selected}"></div>`;
  },
  title() {
    const [title,color] = Neon.games[this.selected];
    return `Ketick <em style="--accent:${color}">${title}</em>`;
  },
  meta(g) {
    return `${Neon.icon('team')} ${g.min}–${g.max} players <b>✦</b> ${LauncherGames[g.id][0]}`;
  },
  cards(h) {
    return `<div class="rail" data-row>${h.games.map(Neon.card).join('')}</div>`;
  },
  home(h,g) {
    return `<section class="feature">
      ${this.artwork()}
      <div class="feature-copy">
        <div class="featured">${Neon.icon('star')} FEATURED PARTY GAME</div>
        <h1 id="featureTitle">${this.title()}</h1>
        <div id="meta">${this.meta(g)}</div>
        ${this.actions('<button class="secondary n-nav" data-page="details">'+Neon.icon('info')+' Game Details</button>')}
      </div>
    </section>
    <div class="library n-heading">${Neon.icon('pad')} Ketick Game Library <small>${h.games.length} Classic games</small></div>
    ${this.cards(h)}`;
  },
  library(h) {
    return `<div class="shelf">
      <div class="section-title"><div><small>KETICK CLASSICS</small><h1>Game Library</h1></div><strong id="position"></strong></div>
      ${this.cards(h)}
      <div class="selection n-panel">
        <div><h2 id="current"></h2><div id="meta"></div></div>
        <div data-row class="actions"><button class="n-action" data-page="details">${Neon.icon('info')} Game Details</button>
        <button class="secondary n-nav" data-page="team">${Neon.icon('team')} Party Play</button></div>
      </div>
    </div>`;
  },
  details(h,g) {
    const [,desc,control] = LauncherGames[g.id];
    return `<section class="detail">
      <div class="poster"><img alt="${g.name} cover" src="neon/covers/${g.id}.webp"></div>
      <div class="synopsis">
        <div class="featured">${Neon.icon('pad')} KETICK CLASSICS</div>
        <h1>${g.name}</h1>
        <div class="metadata">${this.meta(g)}</div>
        <p>${desc}</p>
        <div class="method">${Neon.icon('phone')} ${control}</div>
        ${this.actions('<button class="secondary n-nav" data-page="team">'+Neon.icon('team')+' Party Play</button>')}
        <div class="requirement" aria-live="polite"></div>
      </div>
    </section>`;
  },
  team(h,g) {
    return `<section class="party">
      <div class="party-art">${this.artwork()}<div class="featured">${Neon.icon('team')} PARTY PLAY</div>
        <h1>${g.name}</h1><div class="metadata">${this.meta(g)}</div></div>
      <div class="party-bar">${Neon.icon('team')} Multiplayer Lobby <small class="requirement" aria-live="polite"></small></div>
      <div id="roster"></div>
      ${this.actions('<button class="secondary n-nav" data-page="library">'+Neon.icon('library')+' Change Game</button>' +
        (window.HubNative.playAction ? '<button class="n-action" data-key="bowl3d">Motion Bowling</button><button class="n-action" data-key="hunt3d">Ghost Hunter 3D</button>' : '') +
        (window.HubNative.launchKart ? '<button class="n-action" data-key="kart">Ketick Kart 3D</button>' : '') +
        (window.HubNative.launchArena ? '<button class="secondary n-nav" data-key="arena">3D Demo</button>' : ''))}
    </section>`;
  },
  tune() {
    const switches = Neon.settings({
      mute: ['Mute sound','Silence launcher sounds on this TV.'],
      motion: ['Reduced motion','Skip page and focus animations.'],
      lite: ['Lightweight mode','Disable glow, shadows and transitions.']
    });
    return `<section class="settings">
      <div class="section-title"><div><small>KETICK NEON</small><h1>Settings</h1></div></div>
      <div class="settings-grid"><div class="preferences">${switches}</div>
      <div class="preview n-panel"><div class="preview-art"></div>
        <h2>${Neon.icon('monitor')} TV preview</h2><p>Changes apply immediately on this TV. Your controller keeps its own settings.</p>
        <button class="n-action" data-key="test">${Neon.icon('sound')} Test Sound</button>
        <small id="audioNote" role="status"></small>
      </div></div>
    </section>`;
  },
  show(h, page) {
    this.page = page;
    const {icon,brand} = Neon;
    const nav = [['home','Home'],['library','Game Library'],['team','Party Play'],['tune','Settings']];
    const active = page==='details' ? 'library' : page;
    const g = h.registry.get(this.selected);
    h.stage.innerHTML = `<div class="console" lang="en" data-screen="${page}">
      <header><div>${brand}<small class="edition">KETICK NEON</small></div>
        <div class="live">${icon('pad')}<span id="playerCount"></span><i></i>${icon('wifi')}<span id="network" role="status"></span></div></header>
      <nav aria-label="Launcher">${nav.map(([key,label])=>
        `<button class="n-nav ${key===active?'active':''}" data-page="${key}">${icon(key)}${label}</button>`).join('')}</nav>
      ${['home','team'].includes(page) ? '<aside id="instant" hidden><canvas aria-label="QR Instant Join"></canvas><b>Scan to join</b><small>Same Wi-Fi · Browser</small></aside>' : ''}
      <div class="content">${this[page](h,g)}</div>
      <footer>
        <button class="n-nav dock" data-page="team">${icon('team')}<span>Party Play<small id="connected"></small></span>${icon('next')}</button>
        <div class="dock pin">${icon('phone')}<span>Pairing PIN<small>Ketick Controller</small></span><strong></strong></div>
        <div class="dock">${icon('monitor')}<span id="address"></span></div>
      </footer>
      <div class="hints"><span>KetickGameHub &nbsp; / &nbsp; ${page==='details'?'Game Details':nav.find(n=>n[0]===page)[1]}</span>
      <b>✥</b> Navigate <b>OK</b> Select <b>↩</b> Back</div>
    </div>`;
    this.bind(h);
    this.status(h);
    this.players(h);
  },
  bind(h) {
    const buttons = [...document.querySelectorAll('.console button')];
    for (const b of buttons) {
      const {page,id,pref} = b.dataset;
      if (page) b.onclick = () => this.go(h,page);
      if (id) {
        b.onfocus = () => this.select(h,id);
        b.onclick = () => { this.select(h,id); this.go(h,'details'); };
      }
      if (pref) b.onclick = () => { $('#audioNote').textContent = ''; };
      if (['bowl3d','hunt3d'].includes(b.dataset.key)) b.onclick = () => h.launchClub(b.dataset.key);
      if (b.dataset.key==='kart') b.onclick = () => h.launchKart();
      if (b.dataset.key==='arena') b.onclick = () => h.launchDemo();
      if (b.id==='launch') b.onclick = () => h.startGame(this.selected);
      if (b.dataset.key==='test') b.onclick = () => {
        $('#audioNote').textContent = Neon.prefs.mute ? 'Sound is muted.' : 'Sound test requested.';
      };
      b.dataset.key = b.dataset.key || id || pref || (b.closest('nav')?'nav-':b.closest('footer')?'dock-':'open-')+page;
    }
    if (!buttons.length) return;
    if ($('.rail')) this.select(h,this.selected);
    const saved = this.focus[this.page];
    const target = buttons.find(b=>b.dataset.key===saved && (!b.dataset.id || b.dataset.id===this.selected));
    (target || $('.picked') || $('#launch') || $('.n-toggle') || $('nav .active')).focus();
  },
  select(h,id) {
    this.selected = id;
    const cards = [...document.querySelectorAll('.rail button')];
    const index = cards.findIndex(b=>b.dataset.id===id);
    cards.forEach((card,i)=>{
      card.classList.toggle('picked',i===index);
      // Rotate six covers through fixed slots without moving the focused DOM node.
      const slot = (i-index+cards.length+2)%cards.length;
      card.style.setProperty('--slot',slot);
      card.dataset.slot = slot;
    });
    const g = h.registry.get(id);
    $('#meta').innerHTML = this.meta(g);
    if (this.page==='home') {
      $('#featureArt').dataset.game = id;
      $('#featureTitle').innerHTML = this.title();
    } else {
      $('#position').textContent = '0'+(index+1)+' / 0'+cards.length;
      $('#current').textContent = g.name;
    }
  },
  status(h) {
    const {demo,failed,ip,port,name,pairingCode} = h.info;
    const state = failed ? 'Server error' : demo ? 'Browser demo' : !port ? 'Starting…' :
      !ip || ip==='?' ? 'Disconnected' : 'Local network';
    $('#network').textContent = state;
    $('#network').dataset.offline = String(!!failed || !demo && (!port || !ip || ip==='?'));
    const endpoint = failed ? 'Restart the TV app' : demo ? 'Same browser only' :
      !port ? 'Starting server…' : !ip || ip==='?' ? 'Connect TV to LAN' : ip+':'+port;
    $('#address').innerHTML = esc(name)+'<small>'+esc(endpoint)+'</small>';
    $('.pin small').textContent = 'Ketick Controller';
    const panel = $('#instant');
    if (panel) {
      const {joinUrl,qr} = h.info;
      const size = Math.sqrt(qr?.length || 0);
      panel.hidden = failed || !port || !joinUrl || !Number.isInteger(size) || size < 29 || size > 65;
      if (!panel.hidden) {
        const canvas = panel.querySelector('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0,0,size,size);
        ctx.fillStyle = '#09090f';
        for (let i=0;i<qr.length;i++) if (qr[i]==='1') ctx.fillRect(i%size,Math.floor(i/size),1,1);
        $('.pin small').textContent = 'APK · '+endpoint;
        $('#address').innerHTML = 'Join in browser<small>'+esc(joinUrl)+'</small>';
      } else if (!demo && port && ip !== '?' && !failed) {
        $('#address').innerHTML = 'Browser unavailable<small>'+esc(endpoint)+'</small>';
      }
    }
    $('.pin strong').textContent = failed || !demo && !port ? '------' : pairingCode || '------';
  },
  players(h) {
    const online = h.online(), n = online.length;
    $('#playerCount').textContent = n+' / 8 controllers';
    $('#connected').textContent = n ? n+' connected' : 'Join with your phone';
    const note = $('.requirement');
    const min = h.registry.get(this.selected).min;
    if (note) note.textContent = !n ? 'No controllers yet · Join with the PIN below' :
      n<min ? 'Waiting for '+(min-n)+' more' : n+' connected · '+min+' minimum';
    const roster = $('#roster');
    if (roster) roster.innerHTML = online.map(p =>
      `<div class="n-panel slot" style="--accent:${p.color}"><strong>${p.emoji}</strong><div>${p===h.host()?`<small>${Neon.icon('crown')} HOST</small>`:''}
      <b>${esc(p.name)}</b><span>Connected</span></div></div>`
    ).join('') + Array.from({length:8-n},(_,i)=>
      `<div class="vacant">${Neon.icon('pad')} Open slot ${n+i+1}</div>`).join('');
  },
  key(h,e) {
    const el = document.activeElement;
    const nav = [...document.querySelectorAll('nav button')];
    const cards = [...document.querySelectorAll('.rail button')];
    const prefs = [...document.querySelectorAll('.preferences button')];
    const actions = [...document.querySelectorAll('.actions button')];
    const team = $('footer button'), active = $('nav .active'), selected = $('.picked');
    const test = $('[data-key="test"]');
    const primary = selected || prefs[0] || actions[0];
    const i = cards.indexOf(el), a = actions.indexOf(el), s = prefs.indexOf(el), n = nav.indexOf(el);
    let next;
    if (e.key==='Enter') {
      if (!e.repeat) el?.click();
    } else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      const dir = e.key==='ArrowLeft' ? -1 : 1;
      if (i>=0) next = this.page==='library' ? cards[(i+dir+cards.length)%cards.length] : cards[i+dir] || active;
      else if (n>=0) next = dir>0 ? primary : el;
      else if (s>=0) next = dir>0 ? test : active;
      else if (el===test) next = prefs[0];
      else next = actions[a+dir] || active;
    } else if (e.key==='ArrowUp' || e.key==='ArrowDown') {
      const up = e.key==='ArrowUp', dir = up ? -1 : 1;
      if (n>=0) next = nav[n+dir] || (up ? el : team);
      else if (el===team) next = up ? (prefs[2] || (this.page==='home'?selected:actions[0])) : el;
      else if (s>=0) next = prefs[s+dir] || (up ? active : team);
      else if (i>=0) next = this.page==='home' ? (up ? actions[0] : team) : (up ? active : actions[0]);
      else next = up ? (this.page==='library'?selected:active) : (this.page==='home'?selected:team);
    } else return;
    if (next && next!==el) { next.focus(); Neon.tone(); }
    e.preventDefault();
  }
};
