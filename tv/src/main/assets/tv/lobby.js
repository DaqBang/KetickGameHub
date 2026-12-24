'use strict';

// Navigation is local to the TV. The multiplayer phase stays "lobby" on every page.
const LauncherGames = {
  kart3d: ['Arcade racing','Race three laps around Skyline Circuit, or set a solo time. The TV tracks checkpoints and finishing order.', 'Steer by touch or tilt · Gas and brake'],
  bowl3d: ['Motion sports','Knock down ten pins over ten frames. Hold your phone securely, use a controlled swing and never throw the device.', 'Swipe to roll or arm a swing'],
  hunt3d: ['Cooperative','Work together to catch ghosts in three timed waves. Reach each team quota before the clock runs out.', 'Drag or aim with motion · Tap Fire'],
  quiz: ['Trivia', 'Read the question on TV and pick an answer on your phone. Faster correct answers earn more points.', 'Tap a choice'],
  buzz: ['Reaction', 'Wait for green, then hit your buzzer. The first three players score 3, 2 and 1 points. Tap early and lose a point.', 'Tap the buzzer'],
  draw: ['Drawing', 'Choose a word and sketch it on your phone. Everyone else watches the TV and types a guess before time runs out.', 'Draw or type'],
  impostor: ['Social deduction', 'Check your secret card privately. Give clues and vote for the player without the word. A caught impostor gets a chance to guess it.', 'Reveal and vote'],
  ghost: ['AR action', 'Aim your phone and tap to shoot the ghosts. Clear each wave before they reach you. Swipe to turn if motion controls are unavailable.', 'Aim and tap'],
  carar: ['AR racing', 'Point your phone at the floor to place the track. Steer left and right to collect stars and avoid spinning out on cones.', 'Steer with arrows']
};

const NextGames = [
  {id:'kart3d',name:'Ketick Kart 3D',color:'#ffbd36'},
  {id:'bowl3d',name:'Motion Bowling',color:'#24ebff'},
  {id:'hunt3d',name:'Ghost Hunter 3D',color:'#c898ff'}
].map(g=>({...g,min:1,max:8,nextGen:true}));

const Lobby = {
  filter:'all',
  report() {
    try {
      if (window.HubNative.hardwareReport) return JSON.parse(window.HubNative.hardwareReport());
    } catch (_) { return {summary:'Hardware check failed. Retry from Settings.'}; }
    return {summary:'Requires the Android TV app'};
  },
  game(h,id=this.selected) { return NextGames.find(g=>g.id===id) || h.registry.get(id); },
  play(h) {
    if (!this.game(h).nextGen) return h.startGame(this.selected);
    const cap=this.report();
    if (!cap.ready) {
      h.toast(cap.summary);
      this.show(h,this.page);
      return;
    }
    if (this.selected==='kart3d') h.launchKart();
    else h.launchClub(this.selected);
  },
  hardware() {
    const cap=this.cap;
    return `<section class="health"><div class="section-title"><div><small>LOCAL REPORT</small>
      <h1>Hardware Diagnostics</h1></div><div class="actions">
      ${window.HubNative.preferUltra?`<button class="n-nav" data-key="ultra">Mode · ${cap.preferUltra?'Ultra Lite':'Auto'}</button>`:''}
      <button class="n-action" data-key="refresh">Refresh</button>
      <button class="n-nav" data-page="tune">Settings</button></div></div>
      <div class="health-summary" role="status">${esc(cap.summary)}</div>
      <dl class="n-panel">${Object.entries(cap.rows||{}).map(([k,v])=>
        `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
  },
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
        $('.picked')?.focus({preventScroll:true});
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
    if (NextGames.some(g=>g.id===this.selected)) return `<div id="featureArt" style="background-image:url(next/${this.selected}.webp)"></div>`;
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
    const games=this.filter==='next'?NextGames:this.filter==='classic'?h.games:[...h.games,...NextGames];
    if (!games.some(g=>g.id===this.selected)) this.selected=games[0].id;
    const badge=this.cap.ready?(this.cap.ultra?'Ultra Lite':'Eligible'):this.cap.pending?'Checking':'Unavailable';
    const cards=games.map(g=>g.nextGen?
      `<button class="n-card future" data-id="${g.id}" style="--accent:${g.color}">
        <img alt="" src="next/${g.id}.webp"><strong>${g.name}</strong><small class="${this.cap.ready?'ok':''}">${badge}</small></button>`:Neon.card(g));
    return `<div class="shelf">
      <div class="section-title"><h1>Game Library</h1>
      <div class="filters">${[['all','All Games'],['classic','Classics'],['next','Next-Gen']].map(([key,title])=>
        `<button data-key="${key}" class="n-nav" aria-pressed="${this.filter===key}">${title}</button>`).join('')}</div>
      <strong id="position"></strong></div>
      <div class="rail ${this.filter}">${cards.join('')}</div>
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
      <div class="poster"><img alt="${g.name} cover" src="${g.nextGen?'next':'neon/covers'}/${g.id}.webp"></div>
      <div class="synopsis">
        <div class="featured">${Neon.icon('pad')} ${g.nextGen?'NEXT-GEN':'KETICK CLASSICS'}</div>
        <h1>${g.name}</h1>
        <div class="metadata">${this.meta(g)}</div>
        <p>${desc}</p>${g.nextGen?`<b class="health-summary">${esc(this.cap.summary)}</b>`:''}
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
      ${this.actions('<button class="secondary n-nav" data-page="library">'+Neon.icon('library')+' Change Game</button>')}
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
      <div class="preview n-panel">
        <h2>${Neon.icon('monitor')} TV tools</h2>
        <button class="n-action" data-key="test">${Neon.icon('sound')} Test Sound</button>
        <button class="n-nav" data-page="hardware">Hardware Diagnostics</button>
        ${window.HubNative.launchArena?'<button class="n-nav" data-key="arena">Neon Arena · Tech demo</button>':''}
        <small id="audioNote" role="status"></small>
      </div></div>
    </section>`;
  },
  show(h, page) {
    clearTimeout(this.poll);
    if (page!==this.page) $("#toast")?.classList.remove("show");
    this.page = page;
    h.stage.scrollLeft = 0;
    if (page==='home' && NextGames.some(g=>g.id===this.selected)) this.selected='buzz';
    this.cap=page==='home' || (page==='team' && !this.game(h).nextGen) ? {} : this.report();
    if (this.cap.pending && ['library','hardware','details','team'].includes(page)) {
      this.poll=setTimeout(()=>{
        if (h.phase==='lobby' && this.page===page) { this.remember(); this.show(h,page); }
      },600);
    }
    const {icon,brand} = Neon;
    const nav = [['home','Home'],['library','Game Library'],['team','Party Play'],['tune','Settings']];
    const active = page==='details' ? 'library' : page==='hardware'?'tune':page;
    const g = this.game(h);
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
      <div class="hints"><span>KetickGameHub &nbsp; / &nbsp; ${page==='details'?'Game Details':page==='hardware'?'Hardware Diagnostics':nav.find(n=>n[0]===page)[1]}</span>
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
      if (b.closest('.filters')) b.onclick=()=>{
        this.filter=b.dataset.key;
        delete this.focus.library;
        this.show(h,'library');
      };
      if (b.dataset.key==='ultra') b.onclick=()=>{
        window.HubNative.preferUltra(!this.cap.preferUltra);
        this.remember();
        this.show(h,'hardware');
      };
      if (b.dataset.key==='refresh') b.onclick=()=>{
        window.HubNative.probeGraphics?.();
        this.show(h,'hardware');
      };
      if (b.dataset.key==='arena') b.onclick = () => h.launchDemo();
      if (b.id==='launch') b.onclick = () => this.play(h);
      if (b.dataset.key==='test') b.onclick = () => {
        $('#audioNote').textContent = Neon.prefs.mute ? 'Sound is muted.' : 'Sound test requested.';
      };
      b.dataset.key = b.dataset.key || id || pref || (b.closest('nav')?'nav-':b.closest('footer')?'dock-':'open-')+page;
    }
    if (!buttons.length) return;
    if ($('.rail')) this.select(h,this.selected);
    const saved = this.focus[this.page];
    const target = buttons.find(b=>b.dataset.key===saved && (!b.dataset.id || b.dataset.id===this.selected));
    (target || $('.picked') || $('#launch') || $('.n-toggle') || $('[data-key=refresh]') || $('nav .active')).focus({preventScroll:true});
  },
  select(h,id) {
    this.selected = id;
    const cards = [...document.querySelectorAll('.rail button')];
    const index = cards.findIndex(b=>b.dataset.id===id);
    cards.forEach((card,i)=>{
      card.classList.toggle('picked',i===index);
    });
    const g = this.game(h,id);
    $('#meta').innerHTML = this.meta(g);
    if (this.page==='home') {
      $('#featureArt').dataset.game = id;
      $('#featureTitle').innerHTML = this.title();
    } else {
      $('#position').textContent = '0'+(index+1)+' / 0'+cards.length;
      $('#current').textContent = g.name;
      if (g.nextGen) $('#meta').textContent = '1–8 players · '+this.cap.summary;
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
    const g = this.game(h), min=g.min;
    const unavailable=g.nextGen && !this.cap.ready;
    const launch=$('#launch');
    if (launch && g.nextGen) launch.textContent = unavailable?'Unavailable':'Play Now';
    if (note) note.textContent = unavailable && this.page==='team' ? this.cap.summary : !n ? 'No controllers yet · Join with the PIN below' :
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
    const tools=[...document.querySelectorAll('.preview button')], t=tools.indexOf(el);
    const filters=[...document.querySelectorAll('.filters button')], f=filters.indexOf(el);
    const test=tools[0];
    const primary = selected || prefs[0] || actions[0];
    const i = cards.indexOf(el), a = actions.indexOf(el), s = prefs.indexOf(el), n = nav.indexOf(el);
    let next;
    if (e.key==='Enter') {
      if (!e.repeat) el?.click();
    } else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      const dir = e.key==='ArrowLeft' ? -1 : 1;
      if (f>=0) next=filters[f+dir] || active;
      else if (i>=0) next = this.page==='library' ? cards[(i+dir+cards.length)%cards.length] : cards[i+dir] || active;
      else if (n>=0) next = dir>0 ? primary : el;
      else if (s>=0) next = dir>0 ? test : active;
      else if (t>=0) next = prefs[t] || prefs[0];
      else next = actions[a+dir] || active;
    } else if (e.key==='ArrowUp' || e.key==='ArrowDown') {
      const up = e.key==='ArrowUp', dir = up ? -1 : 1;
      if (f>=0) next=up?active:selected;
      else if (t>=0) next=tools[t+dir] || (up?active:team);
      else if (n>=0) next = nav[n+dir] || (up ? el : team);
      else if (el===team) next = up ? (prefs[2] || (this.page==='home'?selected:actions[0])) : el;
      else if (s>=0) next = prefs[s+dir] || (up ? active : team);
      else if (i>=0 && this.page==='library') {
        if (this.filter==='all' && up && i>=6) next=cards[(i-6)*2];
        else if (this.filter==='all' && !up && i<6) next=cards[6+Math.floor(i/2)];
        else next=up?filters.find(b=>b.dataset.key===this.filter):actions[0];
      } else if (i>=0) next=up?actions[0]:team;
      else next = up ? (this.page==='library'?selected:active) : (this.page==='home'?selected:team);
    } else return;
    if (next && next!==el) { next.focus({preventScroll:true}); Neon.tone(); }
    e.preventDefault();
  }
};
