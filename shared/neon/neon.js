'use strict';
const Neon = (() => {
  const games = {
    quiz: ['Quiz','#bd68ff','Kuiz pantas'],
    buzz: ['Rush','#ffb800','Uji refleks'],
    draw: ['Draw','#24dffe','Lukis & teka'],
    impostor: ['Impostor','#ff507e','Cari penipu'],
    ghost: ['Ghost Hunter','#24ffcf','Tembak hantu AR'],
    carar: ['Racing','#48aaff','Lumba kereta AR']
  };
  const paths = {
    library:'M3 4h4v16H3ZM10 4h4v16h-4ZM16 5l4-1 3 15-4 1Z',
    info:'M12 2a10 10 0 1 0 .01 0M12 11v6m0-10v.3',
    back:'M15 5l-7 7 7 7',
    next:'M9 5l7 7-7 7',
    crown:'M3 7l5 4 4-7 4 7 5-4-2 11H5ZM6 21h12',
    home:'M3 10 12 3l9 7v11h-6v-8H9v8H3Z',
    pad:'M8 6h8q4 0 5 5l1 7q-1 4-6-1H8q-5 5-6 1l1-7q1-5 5-5ZM6 12h5m-2.5-2.5v5M15 12h.2M18 10h.2',
    team:'M14 21v-2a6 5 0 0 0-12 0v2M8 4a4 4 0 1 0 .1 0M16 4a4 4 0 0 1 0 8m1 2q5 1 5 7',
    tune:'M3 6h5m4 0h9M3 18h9m4 0h5M8 3v6m8 6v6M3 12h12m4 0h2m-6-3v6',
    play:'M6 3 20 12 6 21Z', phone:'M6 2h12v20H6ZM11 18h2',
    wifi:'M2 8Q12-1 22 8M5 12q7-7 14 0M8 16q4-4 8 0m-4 4h.1',
    star:'m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',
    sound:'M3 9h4l6-5v16l-6-5H3ZM17 8q4 4 0 8m3-11q6 7 0 14',
    bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
    monitor:'M2 4h20v13H2ZM8 21h8m-4 0v-4'
  };
  const icon = key => `<svg aria-hidden="true" class="n-icon" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
  const brand = '<span class="n-logo"><i>K</i>Ketick<span>GameHub</span></span>';
  function card(g) {
    const [title,color] = games[g.id];
    return `<button class="n-card" data-id="${g.id}" style="--accent:${color}" aria-label="Ketick ${title}, ${g.min}–${g.max || 8} pemain">
      <img alt="" src="neon/covers/${g.id}.webp"><span>${icon('team')} ${g.min}–${g.max || 8} pemain</span></button>`;
  }
  const labels = {mute:['sound','Senyap'],motion:['bolt','Kurang gerakan'],lite:['monitor','Mod ringan']};
  const prefs = {};
  let audio;
  function tone(high = false) {
    if (prefs.mute) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
      o.frequency.value = high ? 660 : 380;
      o.frequency.exponentialRampToValueAtTime(high ? 990 : 520,t+.08);
      gain.gain.setValueAtTime(.045,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.13);
      o.connect(gain).connect(audio.destination);
      o.start(); o.stop(t+.14);
    } catch (_) { /* Audio is optional on older WebViews. */ }
  }
  // Short, locally synthesized motifs. No game timer or completion callback.
  const themes = {
    quiz:[523,659,784], buzz:[196,147], draw:[587,880,740],
    impostor:[220,233,165], ghost:[392,277,196], carar:[110,165,220],
    victory:[523,659,784,1047], tick:[880]
  };
  const voices = new Set();
  let pending;
  function silence() {
    if (pending != null) window.cancelAnimationFrame(pending);
    pending = null;
    for (const voice of voices) voice.stop();
    voices.clear();
  }
  function cue(id,phase) {
    if (!themes[id] || prefs.mute || !window.requestAnimationFrame) return;
    silence();
    pending = window.requestAnimationFrame(() => {
      pending = null;
      if (prefs.mute) return;
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state !== 'running') return;
        const start = audio.currentTime;
        const notes = phase==='go' ? [themes[id][0]*2,880] : themes[id];
        notes.forEach((hz,i) => {
          const o = audio.createOscillator(), gain = audio.createGain();
          const t = start+i*.095;
          o.type = ['buzz','carar'].includes(id) ? 'triangle' : 'sine';
          o.frequency.value = hz;
          gain.gain.setValueAtTime(.0001,t);
          gain.gain.exponentialRampToValueAtTime(.062,t+.009);
          gain.gain.exponentialRampToValueAtTime(.0001,t+.17);
          o.connect(gain).connect(audio.destination);
          o.onended = () => { voices.delete(o); o.disconnect(); gain.disconnect(); };
          voices.add(o);
          o.start(t);
          o.stop(t+.18);
        });
      } catch (_) { /* Visual feedback remains available without Web Audio. */ }
    });
  }
  function apply(k) {
    if (document.documentElement) document.documentElement.classList.toggle('n-'+k,prefs[k]);
  }
  for (const k of Object.keys(labels)) {
    try { prefs[k] = window.localStorage.getItem('neon-'+k) === '1'; } catch (_) { prefs[k] = false; }
    apply(k);
  }
  function settings(copy = {}) {
    return Object.entries(labels).map(([k,[symbol,label]]) =>
      `<button class="n-toggle" data-pref="${k}" aria-pressed="${prefs[k]}">${icon(symbol)}${copy[k] ? `<span>${copy[k][0]}<small>${copy[k][1]}</small></span>` : label}<i></i></button>`).join('');
  }
  if (document.addEventListener) document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const k = b.dataset.pref;
    if (k && Object.hasOwnProperty.call(labels,k)) {
      prefs[k] = !prefs[k];
      if (prefs.mute) silence();
      b.setAttribute('aria-pressed', String(prefs[k]));
      apply(k);
      try { window.localStorage.setItem('neon-'+k,prefs[k]?'1':'0'); } catch (_) {}
    }
    if (b.matches('.n-card,.n-toggle,.n-action,.n-nav,.btn,.tv')) tone(true);
  },true);
  return {games,brand,card,settings,icon,prefs,tone,cue,silence};
})();
