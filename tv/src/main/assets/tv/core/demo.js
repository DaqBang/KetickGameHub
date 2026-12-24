'use strict';
// A TV-only launch, outside the Classic registry. Pairing, capacity and replay checks stay in Hub.
const Demo = {
  generation: 0,
  now() { return Math.floor((window.performance || performance).now()); },
  launch(h,drivers=null,game='kart3d') {
    if (h.phase !== 'lobby') return;
    if (!h.host()) return h.toast('Pair a controller first');
    if (!drivers && !window.HubNative.launchArena) return h.toast('3D demo requires the Android TV app');
    this.generation++;
    this.active = false;
    h.phase = 'demo';
    h.game = {id:drivers?game:'neon3d', stop:()=>{
      if (drivers) Seats.dispose();
      window.HubNative.stopArena(this.generation);
    }};
    h.matchId = h.game.id;
    h.stage.innerHTML = `<div class="center"><h1>${drivers?Seats.title:'Neon Arena'}</h1>Starting Godot · Back to exit</div>`;
    this.sync(h);
    try {
      if (drivers) window.HubNative.launchKart(this.generation,JSON.stringify({names:drivers,game,lite:!!Neon.prefs.lite,mute:!!Neon.prefs.mute,motion:!!Neon.prefs.motion}));
      else window.HubNative.launchArena(this.generation);
    }
    catch (_) { this.event(h,{id:this.generation,status:'failed'}); }
  },
  event(h,ev) {
    if (h.phase !== 'demo' || ev.id !== this.generation) return;
    if (ev.status==='failed' || ev.status==='closed') {
      h.backToLobby();
      if (ev.status==='failed') h.toast(ev.reason || 'Godot initialization failed. Open Hardware Diagnostics.');
    } else if (ev.status==='paused' || ev.status==='active') {
      this.active = ev.status==='active';
      this.sync(h);
    }
  },
  sync(h) {
    if (h.matchId!=='neon3d') return Seats.sync(h);
    // Reset held input and issue fresh private revisions on pause, replacement or host migration.
    if (this.active) window.HubNative.moveArena(this.generation,0,0);
    this.lastStamp = this.lastArrival = -Infinity;
    h.online().forEach(p => h.ui(p, this.active && p===h.host() ?
      {screen:'pilot',motionAt:this.now()} : {screen:'wait',title:'Neon Arena',text:this.active?'Hos mengawal arena':'Menunggu TV…'}));
  },
  input(h,p,m) {
    if (h.matchId!=='neon3d') return Seats.input(p,m);
    if (!this.active || p!==h.host() || p.lastUi.screen!=='pilot') return;
    if (m.motion) {
      // TV monotonic epoch echoed by the pilot. Timing never grants identity or score.
      const [x,y,stamp] = m.motion, now = this.now();
      if (stamp<=this.lastStamp || stamp>now+25 || now-stamp>250 || now-this.lastArrival<32) return;
      this.lastStamp = stamp;
      this.lastArrival = now;
      window.HubNative.moveArena(this.generation,x,y);
    } else window.HubNative.moveArena(this.generation,...m.move);
  }
};
