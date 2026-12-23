'use strict';
// A TV-only launch, outside the Classic registry. Pairing, capacity and replay checks stay in Hub.
const Demo = {
  generation: 0,
  launch(h) {
    if (h.phase !== 'lobby') return;
    if (!h.host()) return h.toast('Pair a controller first');
    if (!window.HubNative.launchArena) return h.toast('3D demo requires the Android TV app');
    this.generation++;
    this.active = false;
    h.phase = 'demo';
    h.game = {id:'neon3d', stop:()=>window.HubNative.stopArena(this.generation)};
    h.matchId = h.game.id;
    h.stage.innerHTML = '<div class="center"><h1>Neon Arena</h1>Starting Godot · Back to exit</div>';
    this.sync(h);
    try { window.HubNative.launchArena(this.generation); }
    catch (_) { this.event(h,{id:this.generation,status:'failed'}); }
  },
  event(h,ev) {
    if (h.phase !== 'demo' || ev.id !== this.generation) return;
    if (ev.status==='failed' || ev.status==='closed') {
      h.backToLobby();
      if (ev.status==='failed') h.toast('3D unavailable · Check memory and OpenGL ES 3 support');
    } else if (ev.status==='paused' || ev.status==='active') {
      this.active = ev.status==='active';
      this.sync(h);
    }
  },
  sync(h) {
    // Reset held input and issue fresh private revisions on pause, replacement or host migration.
    if (this.active) window.HubNative.moveArena(this.generation,0,0);
    h.online().forEach(p => h.ui(p, this.active && p===h.host() ?
      {screen:'pilot'} : {screen:'wait',title:'Neon Arena',text:this.active?'Hos mengawal arena':'Menunggu TV…'}));
  },
  input(h,p,m) {
    if (this.active && p===h.host() && p.lastUi.screen==='pilot')
      window.HubNative.moveArena(this.generation,...m.move);
  }
};
