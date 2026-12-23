'use strict';
// Lock the starting order to SessionManager player objects, never to client-supplied IDs.
const Kart = {
  colors:['#00e5ff','#ff346e','#ffb800','#8a54ff','#47fa8a','#ff6728','#ef58ff','#ebf4ff'],
  launch(h) {
    if (h.phase!=='lobby') return;
    if (!h.online().length) return h.toast('Pair a driver first');
    if (!window.HubNative.launchKart) return h.toast('Kart requires the Android TV app');
    this.seats = h.online().map((p,slot)=>({p,slot}));
    this.last = null;
    Demo.launch(h,this.seats.map(s=>s.p.name));
  },
  dispose() {
    this.seats = [];
    this.last = null;
  },
  sync(h) {
    for (const seat of this.seats) {
      const {p,slot}=seat;
      const key = p.online && Demo.active ? p.sid : null;
      if (seat.key === key) continue;
      seat.key = key;
      seat.at = seat.received = -Infinity;
      if (Demo.active) window.HubNative.driveKart(Demo.generation,slot,0,2);
      if (!p.online) continue;
      if (!key) h.ui(p,{screen:'wait',title:'Ketick Kart 3D',text:'Menunggu TV…'});
      else {
        h.ui(p,{screen:'kart',motionAt:Demo.now(),slot,color:this.colors[slot],total:this.seats.length});
        if (this.last) this.update(h,seat);
      }
    }
    for (const p of h.online()) {
      if (!this.seats.some(s=>s.p===p)) h.ui(p,{screen:'wait',title:'Ketick Kart 3D',text:'Race in progress · Spectator'});
    }
  },
  input(p,m) {
    const seat=this.seats.find(s=>s.p===p);
    if (!seat || seat.key!==p.sid || !Demo.active || p.lastUi.screen!=='kart' ||
        this.last?.done || this.last?.rows[seat.slot][3]>=0) return;
    const [x,pedal,stamp]=m.drive, now=Demo.now();
    if (stamp<=seat.at || now-stamp>250 || stamp>now+25 || now-seat.received<25 && (x||pedal)) return;
    seat.at=stamp;
    seat.received=now;
    window.HubNative.driveKart(Demo.generation,seat.slot,x,pedal);
  },
  event(h,ev) {
    if (h.phase!=='demo' || h.matchId!=='kart3d' || ev.id!==Demo.generation ||
        typeof ev.data!=='string' || ev.data.length>2048 || this.last?.done) return;
    let state;
    try { state=JSON.parse(ev.data); } catch (_) { return; }
    if (!state || !Array.isArray(state.rows) || state.rows.length!==this.seats.length ||
        typeof state.done!=='boolean' || !Number.isInteger(state.count) ||
        !state.rows.every(row=>Array.isArray(row) && row.length===6 && row.every(Number.isFinite))) return;
    this.last=state;
    for (const seat of this.seats) if (seat.key) this.update(h,seat);
  },
  update(h,seat) {
    const row=this.last.rows[seat.slot];
    h.send(seat.p,{t:'kartState',round:seat.p.lastUi.seq,row,count:this.last.count,done:this.last.done});
    if (row[3]>=0 && !seat.finished) { seat.finished=true; h.vibrate(seat.p,180); }
    else if (row[4]>(seat.hits||0)) h.vibrate(seat.p,40);
    seat.hits=row[4];
  }
};
