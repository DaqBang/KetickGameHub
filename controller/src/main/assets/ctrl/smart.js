'use strict';
const Touch = new TouchRouter();
const Smart = {
  gain: 1, manual: false, sheet: null,
  init() {
    this.gain = AimCalibration.sensitivity(controllerIO.getPref('gain'));
    this.manual = !!controllerIO.browser || controllerIO.getPref('manual') === '1';
    if (!window.addEventListener) return;
    window.controllerPause = paused => {
      if (paused) { this.release(); Motion.stop(); }
      Touch.paused = paused;
      if (!paused) this.resumeAim();
    };
    window.addEventListener('blur', () => { this.release(); Motion.stop(); });
    window.addEventListener('focus', () => this.resumeAim());
    window.addEventListener('pagehide', () => { this.release(); Motion.stop(); });
    window.addEventListener('orientationchange', () => { this.release(); Motion.stop(); this.resumeAim(); });
    window.addEventListener('resize', () => this.release());
    document.addEventListener('visibilitychange', () => window.controllerPause(document.hidden));
    document.addEventListener('click', e => {
      if (e.target.closest('[data-settings]')) this.settings();
    });
  },
  release() {
    Touch.release();
    if (typeof ClubPad !== "undefined") ClubPad.neutral?.();
    if (typeof KartPad !== "undefined") KartPad.neutral?.();
  },
  resumeAim() {
    const ar = S.ar || S.carar;
    if (ar && !Motion.source && controllerIO.motionStart) Motion.aim(ar);
  },
  close() {
    if (!this.sheet) return false;
    Motion.stop();
    this.sheet.remove();
    this.sheet = null;
    this.resumeAim();
    return true;
  },
  settings() {
    this.release();
    this.close();
    Motion.stop();
    let caps = {};
    try { caps = JSON.parse(controllerIO.capabilities()); } catch (_) { /* browser */ }
    const status = v => controllerIO.browser ? "APK sahaja" : v === true ? 'Ada' : v === false ? 'Tiada' : 'Tidak diketahui';
    const level = controllerIO.getPref('haptic') || '2';
    const sheet = document.createElement('div');
    this.sheet = sheet;
    sheet.className = 'settings-sheet';
    sheet.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Tetapan controller">
      <header>${Neon.brand}<button class="pill" id="closePrefs">Tutup</button></header>
      <h1>Tetapan controller</h1>
      <div class="pref-grid"><div class="n-panel"><h2>${Neon.icon('tune')} Maklum balas</h2>
        <label>Getaran · ${status(caps.motor)}<select id="haptic" ${caps.motor ? '' : 'disabled'}>
        <option value="0">Matikan</option><option value="1">Ringan</option><option value="2">Biasa</option></select></label>
        ${Neon.settings()}</div>
      <div class="n-panel"><h2>${Neon.icon('monitor')} Gerakan & sentuhan</h2>
        <p>Giroskop <b>${status(caps.gyro)}</b></p><p>Akselerometer <b>${status(caps.accel)}</b></p>
        <label>Kepekaan sasaran <output></output><input type="range" min="0.5" max="2" step="0.1" value="${this.gain}"></label>
        <label>Sentuhan sahaja<input id="manualOnly" type="checkbox" ${controllerIO.browser?'disabled':''} ${this.manual?'checked':''}></label>
        <button id="openMotion" class="pill">${Neon.icon('tune')} Motion Lab</button>
        <small>Leret atau guna kayu ria untuk membidik. Tekan Pusat dalam game AR untuk menentukur.</small>
      </div></div></section>`;
    document.body.appendChild(sheet);
    sheet.querySelector('#closePrefs').onclick = () => this.close();
    const haptic = sheet.querySelector('#haptic');
    haptic.value = level;
    haptic.onchange = () => { controllerIO.setPref('haptic',haptic.value); vib(60); };
    const slider = sheet.querySelector('input[type=range]');
    const display = () => { sheet.querySelector('output').textContent = this.gain.toFixed(1)+'×'; };
    display();
    slider.oninput = () => {
      this.gain = AimCalibration.sensitivity(slider.value);
      controllerIO.setPref('gain', String(this.gain));
      display();
    };
    sheet.querySelector('#manualOnly').onchange = e => {
      this.manual = e.target.checked;
      controllerIO.setPref('manual',this.manual?'1':'0');
    };
    sheet.querySelector('#openMotion').onclick = () => Motion.lab(sheet,caps);
    sheet.querySelector('#closePrefs').focus();
  },
  // Each screen owns its listeners and buffered actions until the next TV UI revision.
  render(u, box, screens) {
    const sameAR = (u.screen==='ar' && S.ar) || (u.screen==='carar' && S.carar);
    this.release();
    if (sameAR) { sameAR.update(u); return; }
    runCleanup();
    const screen = Object.prototype.hasOwnProperty.call(screens,u.screen) ? u.screen : 'wait';
    const game = Object.prototype.hasOwnProperty.call(Neon.games,u.game) ? u.game : '';
    if (box.dataset) {
      box.dataset.game = game;
      box.style.setProperty('--art', game ? 'url(neon/covers/'+game+'.webp)' : 'none');
      box.dataset.screen = screen;
      box.style.setProperty('--accent',Neon.games[game]?.[1] || '#bc77ff');
    }
    screens[screen](u,box);
    if (game && screen !== 'wait' && !['ar','carar'].includes(screen)) {
      Neon.cue(screen==='result' && u.rank===1 ? 'victory' : game, screen);
    }
    if (game && !['ar','carar','result'].includes(screen) && box.insertAdjacentHTML) {
      box.insertAdjacentHTML('afterbegin',`<div class="game-strip"><span>${Neon.icon('pad')} Ketick ${Neon.games[game][0]}</span></div>`);
    }
  },
  stick: '<div class="stick" aria-label="Kayu ria"><i>K</i></div>',
  action(letter, label, color) {
    return `<button class="orb" aria-label="${label}" style="--orb:${color}">${letter}</button>`;
  },
  dpad() {
    return `<div class="dpad">${['⌃','❮','❯','⌄'].map((symbol,i)=>
      `<button class="dir" data-step="${i<2?-1:1}">${symbol}</button>`).join('')}${this.stick}</div>`;
  },
  menu(u,box) {
    const games = (u.games || []).filter(g => Object.prototype.hasOwnProperty.call(Neon.games,g.id) &&
      Number.isInteger(g.min) && g.min>=1 && g.min<=8);
    if (!games.length) { box.textContent = 'Tiada game tersedia'; return; }
    const current = () => S.ui===u && S.sid && !Touch.paused;
    let index = Math.max(0,games.findIndex(g=>g.id===(this.lastGame||'buzz')));
    box.innerHTML = `<div class="tabs">${games.map(g=>`<button class="game-tab" style="--accent:${Neon.games[g.id][1]}" data-id="${g.id}">${Neon.games[g.id][0]}</button>`).join('')}</div>
      <div class="gamepad">${this.dpad()}<section class="spotlight n-panel"></section>
      <div class="cluster">${this.action('Y','Tetapan','#ffb000')}${this.action('X','Sebelum','#00ceff')}${this.action('B','Seterusnya','#ff316d')}${this.action('A','Main','#25dc86')}</div></div>
      <div class="legends"><span>X / B · Pilih</span><span>A · Main</span><span>Y · Tetapan</span></div>`;
    const tabs = [...box.querySelectorAll('.game-tab')];
    const panel = box.querySelector('.spotlight');
    const launch = () => {
      if (!current()) return;
      const g = games[index];
      if (!g.ok) return toast('Perlu '+g.min+' pemain');
      vib(30); send({t:'pick',game:g.id});
    };
    const select = i => {
      index = (i+games.length)%games.length;
      const g = games[index];
      this.lastGame = g.id;
      tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===index)));
      panel.innerHTML = `<div style="background-image:url(neon/covers/${g.id}.webp)"></div>
        <h2>Ketick ${Neon.games[g.id][0]}</h2>
        <small>${Neon.games[g.id][2]} · ${g.min}–8 pemain</small>
        <button class="n-action">${Neon.icon('play')} ${g.ok?'Mula':'Perlu '+g.min+' pemain'}</button>`;
      panel.querySelector('button').onclick = launch;
    };
    const step = d => { if (current()) { select(index+d); vib(18); Neon.tone(); } };
    tabs.forEach((b,i)=>b.onclick=()=>select(i));
    box.querySelectorAll('.dir').forEach(b=>Touch.button(b,()=>step(+b.dataset.step)));
    let neutral = true;
    Touch.stick(box.querySelector('.stick'),(x,y)=>{
      const axis = Math.abs(x)>Math.abs(y)?x:y;
      if (!axis) neutral = true;
      else if (neutral && Math.abs(axis)>.55) { neutral = false; step(Math.sign(axis)); }
    });
    const commands = [()=>this.settings(),()=>step(-1),()=>step(1),launch];
    box.querySelectorAll('.orb').forEach((b,i)=>b.onclick=commands[i]);
    select(index);
  }
};
