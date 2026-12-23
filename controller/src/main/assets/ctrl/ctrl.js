'use strict';
// Never forward raw exceptions, messages, identifiers or credentials.
function reportFault(code) {
  if (window.GameHubQA) window.GameHubQA.fault(code);
  else console.error('GameHub: ' + code);
}
if (window.addEventListener) {
  window.addEventListener('error', () => reportFault('script'));
  window.addEventListener('unhandledrejection', () => reportFault('promise'));
}

/*
 * GameHub Controller: UI phone.
 * Native (MainActivity.kt) cari TV guna NSD dan urus WebSocket. Event masuk:
 *   onTvsFound(json), onDiscoveryError(code), onConnState(state, msg), onTvMessage(json)
 * Controller ini "bodoh": TV hantar skrin (ui.screen) dan phone hanya paparkan.
 * Skrin: menu | wait | choices | buzzer | draw | text | card | result | ar (dalam ar.js) | carar (dalam carar.js)
 */

const EMOJIS = ['😀', '😎', '🤖', '🐱', '🐯', '🦊', '🐼', '🐸', '👻', '🦄', '🐔', '🍉'];
const PALETTE = ['#000000', '#e03131', '#1971c2', '#2f9e44', '#f08c00', '#fcc419', '#7048e8', '#ffffff'];
const DEFAULT_PORT = 8765;

const S = {
  view: 'setup',        // setup | connecting | lost | game
  name: '', emoji: EMOJIS[0], pin: '', token: '',
  tvs: [], target: null,
  you: null, ui: null, sid: '', seq: 0, heartbeat: 0, probe: null, rtt: null,
  userClosed: false, retries: 0, retryTimer: 0,
  cleanup: null, backAt: 0, abortAt: 0, err: '', ar: null, carar: null,
};

// ---------- Utiliti ----------
const app = document.getElementById('app');
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function send(o, owner = S.ui) {
  if (['input','pick','lobby'].includes(o.t) && (owner !== S.ui || Touch.paused || S.view !== 'game')) return;
  if (o.t !== 'hello') {
    if (!S.sid) return;
    Object.assign(o, { sid: S.sid, seq: ++S.seq, round: S.ui && S.ui.seq });
  }
  o.v = 2;
  try { controllerIO.send(JSON.stringify(o)); } catch (e) { reportFault('transport'); }
}
function vib(ms) { try { controllerIO.vibrate(ms); } catch (e) { /* abaikan */ } }
let toastT = 0;
function toast(t) {
  const el = document.getElementById('toast');
  el.textContent = t;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2200);
}
function runCleanup() { Motion.stop(); Neon.silence(); Smart.release(); Touch.invalidate(); if (S.cleanup) { try { S.cleanup(); } catch (e) { /* abaikan */ } S.cleanup = null; } }

// ---------- Setup / cari TV ----------
function renderSetup() {
  runCleanup();
  S.view = 'setup';
  app.innerHTML = `<div class="setup">
    <header class="mobile-head">${Neon.brand}<button data-settings class="pill" aria-label="Tetapan">${Neon.icon('tune')}</button></header>
    <div class="pair-banner n-panel"><small>${Neon.icon('pad')} SMART CONTROLLER</small><h1>Jom main!</h1>
      <p>Guna Wi-Fi yang sama<br>dengan TV.</p></div>
    <section class="profile n-panel">
    <label for="nm">Nama pemain</label>
    <input id="nm" class="field" maxlength="14" placeholder="Contoh: Ketick" value="${esc(S.name)}">
    <div class="emojis">${EMOJIS.map(e => `<button data-e="${e}" class="${e === S.emoji ? 'on' : ''}">${e}</button>`).join('')}</div>
    </section>
    <section class="connect n-panel">
    <label for="pin">Kod 6 digit pada TV</label>
    <input id="pin" class="field" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="• • • • • •" value="${esc(S.pin)}">
    ${controllerIO.browser ? `<button class="n-action" id="joinTv">${Neon.icon('pad')} Sertai TV</button>
    <div class="err" id="err" role="alert">${esc(S.err)}</div>
    <small class="web-note">Sentuhan sahaja · Kamera dan gerakan memerlukan APK Android. Gunakan Wi-Fi dipercayai. Sambungan tidak disulitkan.</small>` : `
    <div class="discover"><h2>${Neon.icon('wifi')} Pilih TV</h2>
    <button class="btn ghost" id="bScan">Cari semula</button></div>
    <div id="tvs" class="tvs"></div>
    <div class="err" id="err">${esc(S.err)}</div>
    <details><summary>Sambung manual</summary>
    <div class="manual"><input id="ip" class="field" inputmode="url" placeholder="192.168.1.20:${DEFAULT_PORT}"
      value="${esc(controllerIO.getPref('ip'))}"><button class="btn" id="bIp">Sambung</button></div>
    </details>`}</section>
  </div>`;
  const nm = document.getElementById('nm');
  nm.addEventListener('input', () => { S.name = nm.value; });
  document.getElementById('pin').addEventListener('input', e => { S.pin = e.target.value.replace(/[^0-9]/g, '').slice(0,6); e.target.value = S.pin; });
  app.querySelectorAll('.emojis button').forEach(b => b.addEventListener('click', () => {
    S.emoji = b.dataset.e;
    app.querySelectorAll('.emojis button').forEach(x => x.classList.toggle('on', x === b));
  }));
  if (controllerIO.browser) {
    const join = document.getElementById('joinTv');
    join.disabled = !controllerIO.supported;
    if (join.disabled) document.getElementById('err').textContent = 'Browser tidak disokong. Gunakan browser moden atau APK Android.';
    join.onclick = () => connectTo(controllerIO.target);
    return;
  }
  document.getElementById('bScan').addEventListener('click', () => { S.err = ''; renderSetup(); controllerIO.startDiscovery(); });
  document.getElementById('bIp').addEventListener('click', () => {
    const v = document.getElementById('ip').value.trim();
    if (!v) return;
    let host = v, port = DEFAULT_PORT;
    const m = v.match(/^(.*):(\d+)$/);
    if (m && !v.startsWith('[')) { host = m[1]; port = +m[2]; }
    controllerIO.setPref('ip', v);
    connectTo({ name: host, host, port });
  });
  renderTvList();
}

function renderTvList() {
  const box = document.getElementById('tvs');
  if (!box) return;
  if (!S.tvs.length) {
    box.innerHTML = '<div class="searching muted">🔍 Mencari TV dalam WiFi…<br><small>Buka app GameHub TV dulu.</small></div>';
    return;
  }
  box.innerHTML = S.tvs.map((t, i) => `<button class="tv" data-i="${i}"><span class="ic">${Neon.icon('monitor')}</span>
    <span><div class="nm">${esc(t.name)}</div><div class="ad">${esc(t.host)}:${t.port}</div></span></button>`).join('');
  box.querySelectorAll('.tv').forEach(b => b.addEventListener('click', () => connectTo(S.tvs[+b.dataset.i])));
}

function connectTo(tv) {
  S.name = (S.name || '').trim().slice(0,14);
  if (!/^\d{6}$/.test(S.pin)) { toast('Masukkan 6 digit kod pairing pada TV'); return; }
  S.token = controllerIO.getPref('token-' + tv.host + '-' + tv.port);
  S.userClosed = false;
  if (!S.name) {
    toast('Isi nama dulu 🙂');
    const nm = document.getElementById('nm');
    if (nm) nm.focus();
    return;
  }
  controllerIO.setPref('name', S.name);
  controllerIO.setPref('emoji', S.emoji);
  S.target = tv;
  S.view = 'connecting';
  S.retries = 0;
  S.err = '';
  controllerIO.stopDiscovery();
  renderStatus('⏳', 'Menyambung…', esc(tv.name));
  controllerIO.connect(tv.host, tv.port);
}

function renderStatus(icon, title, text, withCancel = true) {
  runCleanup();
  app.innerHTML = `<div id="ui"><div class="center link-state"><div class="n-panel"><div class="signal">${Neon.icon('wifi')}</div>
    <div class="big" style="font-size:26px">${title}</div><div class="muted">${text || ''}</div>
    ${withCancel ? '<button class="btn ghost" id="bCancel">Batal</button>' : ''}</div></div></div>`;
  const b = document.getElementById('bCancel');
  if (b) b.addEventListener('click', () => leave());
}

function resetLink() {
  Smart.close();
  runCleanup();
  S.abortAt = S.backAt = 0;
  clearInterval(S.heartbeat);
  S.sid = '';
  S.ui = S.you = S.probe = S.rtt = null;
  // Keep sequence numbers increasing across retries for v2 TVs without pong sid.
}

function leave() {
  resetLink();
  controllerIO.setPref('resume', '');
  S.userClosed = true;
  clearTimeout(S.retryTimer);
  S.target = null; S.token = '';
  controllerIO.disconnect();
}

// ---------- Event dari native ----------
window.onTvsFound = s => {
  try { S.tvs = JSON.parse(s); } catch (e) { S.tvs = []; }
  if (S.view === 'setup') renderTvList();
};
window.onDiscoveryError = code => {
  S.err = `Carian auto gagal (${code}). Guna sambung manual.`;
  const el = document.getElementById('err');
  if (el) el.textContent = S.err;
};
window.onConnState = (st, msg) => {
  if (st === 'connecting') return;
  resetLink();
  clearTimeout(S.retryTimer);
  if (st === 'open') {
    if (!S.target || S.userClosed) return;
    S.view = 'game';
    send({ t: 'hello', deviceId: controllerIO.deviceId(), name: S.name, emoji: S.emoji, pin: S.pin || undefined, ...(S.token ? {token:S.token} : {}) });
    renderGameShell();
    renderUi({ screen: 'wait', icon: '🤝', title: 'Mengesahkan sesi', text: 'Menunggu TV…' });
    vib(40);
    return;
  }
  // closed / error
  if (S.userClosed || !S.target) {
    S.userClosed = false;
    S.you = null; S.ui = null;
    renderSetup();
    controllerIO.startDiscovery();
    return;
  }
  if (msg === 'replaced') {
    S.err = 'Sesi ini dibuka pada sambungan lain.';
    leave();
    return;
  }
  if (controllerIO.browser && !S.token && !S.retries) {
    S.err = 'TV tidak dapat dihubungi. Semak Wi-Fi dan imbas semula kod QR.';
    leave();
    return;
  }
  if (S.retries < 30) {
    S.retries++;
    S.view = 'lost';
    renderStatus('📡', 'Terputus dari TV', `Cuba sambung semula (${S.retries}/30)…`);
    clearTimeout(S.retryTimer);
    S.retryTimer = setTimeout(() => { if (S.target) controllerIO.connect(S.target.host, S.target.port); }, Math.min(2500, 300 * 2 ** S.retries) + Math.random() * 250);
  } else {
    S.err = `Tak dapat sambung ke ${S.target.name}. ${msg || ''}`;
    S.target = null;
    renderSetup();
    controllerIO.startDiscovery();
  }
};
window.onTvMessage = s => {
  let m;
  try { m = JSON.parse(s); } catch (e) { return; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) return;
  if (!S.target || S.view !== 'game') return;
  const key = 'token-' + S.target.host + '-' + S.target.port;
  if (m.t === 'versionError' || (m.t === 'paired' && m.v !== 2)) {
    S.err = 'Kemas kini TV dan Controller ke protokol v2.';
    leave();
  } else if (m.t === 'paired' && !S.sid && [m.sid, m.token].every(x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x))) {
    S.token = m.token;
    S.sid = m.sid;
    S.retries = 0;
    controllerIO.setPref(key, S.token);
    controllerIO.setPref('resume', JSON.stringify({ target: S.target, at: Date.now() }));
    S.heartbeat = setInterval(() => {
      if (S.probe && performance.now() - S.probe.at >= 6000) {
        resetLink();
        S.view = 'connecting';
        renderStatus('', 'TV tidak membalas', 'Menyambung semula…');
        controllerIO.connect(S.target.host, S.target.port);
        return;
      }
      if (S.probe) return;
      S.probe = { seq: S.seq + 1, at: performance.now() };
      send({ t: 'ping' });
    }, 2000);
  } else if (m.t === 'pong' && (m.sid === undefined || m.sid === S.sid) && S.probe && S.probe.seq === m.seq) {
    S.rtt = Math.round(performance.now() - S.probe.at);
    if (Number.isFinite(m.motionAt) && S.rtt<250) Motion.offset = m.motionAt+S.rtt/2-performance.now();
    S.probe = null;
    S.score = m.score;
    renderTop();
  } else if (m.t === 'pairError') {
    controllerIO.setPref(key, '');
    S.err = 'PIN atau sesi tidak sah. Semak kod TV atau tunggu 60 saat.';
    S.pin = '';
    leave();
  }
  else if (m.t === "clubState" && S.sid && S.ui?.screen==="club") ClubPad.receive?.(m);
  else if (m.t === "kartState" && S.sid && S.ui?.screen==="kart") KartPad.receive?.(m);
  else if (m.t === 'welcome' && S.sid && m.you && typeof m.you === 'object') { S.you = m.you; renderTop(); }
  else if (m.t === 'ui' && S.sid && Number.isSafeInteger(m.seq) && (!S.ui || m.seq > S.ui.seq)) { try { S.score = m.score; S.ui = m; if (Number.isFinite(m.motionAt)) Motion.offset=m.motionAt-performance.now(); renderUi(m); } catch (e) { reportFault('render'); toast('Data game tidak sah'); } }
  else if (m.t === 'toast' && S.sid && typeof m.text === 'string') toast(m.text.slice(0, 200));
  else if (m.t === 'vibrate' && S.sid && Number.isFinite(m.ms)) vib(Math.max(1, Math.min(1000, m.ms)));
  else if (m.t === 'full') { S.err = 'TV penuh (maksimum 8 pemain).'; leave(); }
};
window.ctrlBack = () => {
  if (Smart.close()) return true;
  if (S.view === 'setup') return false;
  const now = Date.now();
  if (now - S.backAt < 2000) { leave(); return true; }
  S.backAt = now;
  toast('Tekan Back sekali lagi untuk keluar');
  return true;
};

// ---------- Rangka skrin game ----------
function renderGameShell() {
  runCleanup();
  app.innerHTML = `<header class="top"><div class="signature">${Neon.brand}</div><span id="link"></span><span class="me" id="me"></span><span class="hb hidden" id="hb">HOST</span>
    <button class="btn small ghost hidden" id="bAbort">Lobi</button>
    <button data-settings aria-label="Tetapan" class="pill">${Neon.icon('tune')}</button>
    <button class="btn small ghost" id="bQuit">Keluar</button></header><div id="ui"></div>`;
  document.getElementById('bQuit').addEventListener('click', () => leave());
  document.getElementById('bAbort').addEventListener('click', () => {
    const now = Date.now();
    if (now - S.abortAt < 2500) { send({ t: 'lobby' }); S.abortAt = 0; return; }
    S.abortAt = now;
    toast('Tekan lagi untuk tamatkan game & kembali ke lobi');
  });
  renderTop();
}

function renderTop() {
  const me = document.getElementById('me');
  if (!me) return;
  const y = S.you || { name: S.name, emoji: S.emoji, color: '#6741d9', isHost: false };
  me.textContent = `${y.emoji} ${y.name}` + (S.ui?.state === 'game' ? ` · ${S.score} ★` : '');
  const link = document.getElementById('link');
  link.textContent = S.sid ? '● Online' + (S.rtt == null ? '' : ` · ${S.rtt} ms`) : 'Pairing…';
  document.querySelector('.top').style.setProperty('--c', y.color);
  document.getElementById('hb').classList.toggle('hidden', !y.isHost);
  const inGame = S.ui && ['game','demo'].includes(S.ui.state);
  document.getElementById('bAbort').classList.toggle('hidden', !(y.isHost && inGame && S.ui.screen !== 'result'));
}

function renderUi(u) {
  if (S.view !== 'game') return;
  const box = document.getElementById('ui');
  if (!box) return;
  Smart.render(u,box,SCREENS);
  renderTop();
}

// ---------- Skrin ----------
const SCREENS = {
  club(u,box) { ClubPad.mount(u,box); },
  kart(u,box) { KartPad.mount(u,box); },
  pilot(u,box) {
    box.innerHTML = `<div class="pilot"><section><small>KETICK · 3D DEMO</small><h2>Neon Arena</h2>
      <p>Seret untuk bergerak</p><button class="pill tilt">Aktifkan condong</button></section>${Smart.stick}</div>`;
    Motion.pilot(u,box);
    let vector = [0,0], pulse;
    const transmit = () => send({t:'input',move:vector},u);
    Touch.stick(box.querySelector('.stick'),(x,y)=>{
      Motion.stop();
      vector = [Math.round(100*x),Math.round(100*y)];
      if (!x && !y) {
        clearInterval(pulse);
        pulse = null;
        transmit();
      } else if (!pulse) {
        transmit();
        pulse = setInterval(transmit,60);
      }
    });
    S.cleanup = () => clearInterval(pulse);
  },
  wait(u, box) {
    box.innerHTML = `<div class="center"><div class="icon-xl">${esc(u.icon || '⏳')}</div>
      <div class="big" style="font-size:28px">${esc(u.title || 'Tunggu…')}</div>
      <div class="muted">${esc(u.text || '')}</div></div>`;
  },

  menu(u, box) { Smart.menu(u,box); },

  choices(u, box) {
    const opts = u.options || [];
    const grid = opts.length >= 4;
    box.innerHTML = `<div class="title">${esc(u.title || '')}</div>
      ${u.prompt ? `<div class="prompt">${esc(u.prompt)}</div>` : ''}
      <div class="choices ${grid ? 'grid2' : ''}">${opts.map((o,i) =>
        `<button class="choice" data-id="${esc(o.id)}" style="--c:${esc(o.color || '#495057')}">
        <span class="sh">${esc(o.icon || i+1)}</span><span>${esc(o.label)}</span></button>`).join('')}</div>
      <div class="muted" id="sent"></div>`;
    const wrap = box.querySelector('.choices');
    box.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => {
      if (S.ui !== u || wrap.classList.contains('locked')) return;
      wrap.classList.add('locked');
      b.classList.add('sel');
      vib(40);
      const raw = b.dataset.id;
      send({ t: 'input', choice: /^-?\d+$/.test(raw) ? +raw : raw });
      document.getElementById('sent').textContent = 'Jawapan dihantar ✓';
    }));
  },

  buzzer(u, box) {
    box.innerHTML = `<div class="title">${esc(u.title || '')}</div>
      <button class="buzzer" style="--c:${esc(u.color || '#e03131')}">${esc(u.label || 'TEKAN!')}</button>`;
    const b = box.querySelector('.buzzer');
    Touch.button(b, () => {
      if (S.ui !== u || b.disabled) return;
      send({ t: 'input', buzz: 1 },u);
      vib(50);
    });
  },

  card(u, box) {
    const body = `<div class="title" style="opacity:.85">${esc(u.secretTitle || '')}</div>
      <div class="big">${esc(u.big || '')}</div><div>${esc(u.text || '')}</div>`;
    box.innerHTML = `<div class="title">${esc(u.title || '')}</div>
      ${u.hold
        ? `<div class="hold" style="--c:${esc(u.color || '#5f3dc4')}" id="hold"><div id="hc">Tekan & tahan untuk lihat rahsia</div></div>`
        : `<div class="card" style="--c:${esc(u.color || '#5f3dc4')}">${body}</div>`}
      ${u.note ? `<div class="muted">${esc(u.note)}</div>` : ''}
      <div style="flex:1"></div>
      ${u.button ? `<button class="btn" id="bOk">${esc(u.button)}</button>` : ''}`;
    if (u.hold) {
      const h = document.getElementById('hold'), hc = document.getElementById('hc');
      const show = e => { e.preventDefault(); h.classList.add('on'); hc.innerHTML = body; vib(20); };
      const hide = () => { h.classList.remove('on'); hc.textContent = 'Tekan & tahan untuk lihat rahsia'; };
      Touch.button(h,show,hide);
    }
    const ok = document.getElementById('bOk');
    if (ok) ok.addEventListener('click', () => {
      ok.disabled = true;
      ok.textContent = '✓ Dihantar';
      vib(30);
      send({ t: 'input', ok: 1 },u);
    });
  },

  text(u, box) {
    box.innerHTML = `<div class="title">${esc(u.title || '')}</div>
      <div class="prompt">${esc(u.prompt || '')}</div>
      <form class="guess" id="gf"><input class="field" id="gi" maxlength="30" autocomplete="off" autocapitalize="off"
        placeholder="${esc(u.placeholder || 'Taip di sini…')}"><button class="btn">Hantar</button></form>
      <div class="history" id="hist"></div>`;
    const f = document.getElementById('gf'), i = document.getElementById('gi'), hist = document.getElementById('hist');
    f.addEventListener('submit', e => {
      e.preventDefault();
      const v = i.value.trim();
      if (!v) return;
      send({ t: 'input', text: v },u);
      const d = document.createElement('div');
      d.textContent = '› ' + v;
      hist.prepend(d);
      i.value = '';
      i.focus();
    });
  },

  draw(u, box) {
    box.innerHTML = `<div class="dword">${esc(u.title || 'Lukis')}: <b>${esc(u.word || '')}</b></div>
      <canvas id="pad" width="1000" height="750"></canvas>
      <div class="tools"><div class="pal">${PALETTE.map((c, i) =>
        `<button class="sw ${i === 0 ? 'on' : ''}" aria-label="Warna ${i+1}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>
      <div class="sizes">${[6, 14, 32].map((w, i) =>
        `<button class="sz ${i === 0 ? 'on' : ''}" aria-label="${w}px" data-w="${w}"><i style="width:${6 + w / 2}px;height:${6 + w / 2}px"></i></button>`).join('')}
        <button class="sz" id="bClr">Padam</button></div></div>
      <div class="muted" style="font-size:13px">Jangan tulis huruf! 😉</div>`;
    const cv = document.getElementById('pad'), ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, 750);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    let col = PALETTE[0], w = 6, last = null, buf = [];
    const flush = () => {
      while (buf.length) send({ t:'input', d:buf.splice(0,400) },u);
    };
    const iv = setInterval(flush, 40);
    S.cleanup = () => { clearInterval(iv); buf = []; };
    const pos = e => {
      const r = cv.getBoundingClientRect();
      return [Math.min(1000,Math.max(0,Math.round((e.clientX - r.left) / r.width * 1000))), Math.min(750,Math.max(0,Math.round((e.clientY - r.top) / r.height * 750)))];
    };
    // The wire format is a single pen. Ignore additional fingers on the canvas.
    Touch.bind(cv, e => {
      if (last) return;
      const [x, y] = pos(e);
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.arc(x, y, w / 2, 0, Math.PI * 2); ctx.fill();
      last = [x, y];
      buf.push(['b', x, y, col, w]);
      return {move: movePen, end: cancelled => {
        last = null;
        if (cancelled) buf = [];
        else flush();
      }};
    });
    function movePen(e) {
      if (!last) return;
      e.preventDefault();
      const [x, y] = pos(e);
      if (Math.abs(x - last[0]) + Math.abs(y - last[1]) < 3) return;
      ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(x, y); ctx.stroke();
      last = [x, y];
      buf.push(['m', x, y]);
    }
    box.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => {
      col = b.dataset.c;
      box.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
    }));
    box.querySelectorAll('.sz[data-w]').forEach(b => b.addEventListener('click', () => {
      w = +b.dataset.w;
      box.querySelectorAll('.sz[data-w]').forEach(x => x.classList.toggle('on', x === b));
    }));
    document.getElementById('bClr').addEventListener('click', () => {
      Touch.release();
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, 750);
      buf.push(['c']);
      flush();
    });
  },

  result(u, box) {
    box.innerHTML = `<div class="center finish"><div class="title">${Neon.icon(u.rank===1?'crown':'star')} ${esc(u.title || 'Tamat')}</div>
      <div class="rankbig">#${esc(u.rank)}</div><div class="muted">daripada ${esc(u.total)} pemain</div>
      <div class="big">${esc(u.score)} markah</div><div>${esc(u.text || '')}</div>
      ${u.lobbyBtn ? '<button class="n-action" id="bLobby">Kembali ke lobi</button>' : ''}</div>`;
    const b = document.getElementById('bLobby');
    if (b) b.addEventListener('click', () => send({ t: 'lobby' },u));
  },
};

// ---------- Mula ----------
S.name = controllerIO.getPref('name') || '';
S.emoji = controllerIO.getPref('emoji') || EMOJIS[Math.floor(Math.random() * EMOJIS.length)];

function startController() {
  try {
    const saved = JSON.parse(controllerIO.getPref('resume') || 'null');
    if (saved && (!controllerIO.browser || saved.target?.host === location.hostname && saved.target?.port === controllerIO.target.port) && Date.now() - saved.at < 1800000) {
      const tv = saved.target;
      S.token = controllerIO.getPref('token-' + tv.host + '-' + tv.port);
      if (S.token && S.name) {
        S.view = 'connecting';
        S.target = tv;
        renderStatus('📡', 'Menyambung semula…', esc(tv.name));
        controllerIO.connect(tv.host, tv.port);
        return;
      }
    }
  } catch (e) { controllerIO.setPref('resume', ''); }
  renderSetup();
  controllerIO.startDiscovery();
}
Smart.init();
startController();
