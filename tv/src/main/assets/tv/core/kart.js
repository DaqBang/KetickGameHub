'use strict';
// Lock the starting order to SessionManager player objects, never to client-supplied IDs.
const Seats = {
  colors:['#00e5ff','#ff346e','#ffb800','#8a54ff','#47fa8a','#ff6728','#ef58ff','#ebf4ff'],
  launch(h,game='kart3d') {
    if (!['kart3d','bowl3d','hunt3d'].includes(game)) return;
    if (h.phase!=='lobby') return;
    if (!h.online().length) return h.toast('Pair a player first');
    if (!window.HubNative.launchKart) return h.toast('Kart requires the Android TV app');
    this.game=game;
    this.club=game!=='kart3d';
    this.title={kart3d:'Ketick Kart 3D',bowl3d:'Motion Bowling',hunt3d:'Ghost Hunter 3D'}[game];
    this.seats = h.online().map((p,slot)=>({p,slot}));
    this.last = null;
    Demo.launch(h,this.seats.map(s=>s.p.name),game);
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
      seat.edge = -Infinity;
      seat.sent = null;
      if (Demo.active && this.club) window.HubNative.playAction(Demo.generation,slot,0);
      else if (Demo.active) window.HubNative.driveKart(Demo.generation,slot,0,2);
      if (!p.online) continue;
      if (!key) h.ui(p,{screen:'wait',title:this.title,text:'Menunggu TV…'});
      else {
        h.ui(p,{screen:this.club?'club':'kart',game:this.game,motionAt:Demo.now(),slot,color:this.colors[slot],total:this.seats.length});
        if (this.last) this.update(h,seat);
      }
    }
    for (const p of h.online()) {
      if (!this.seats.some(s=>s.p===p)) h.ui(p,{screen:'wait',title:this.title,text:'Match in progress · Spectator'});
    }
  },
  input(p,m) {
    const seat=this.seats.find(s=>s.p===p);
    if (!seat || seat.key!==p.sid || !Demo.active) return;
    if (this.club) return this.action(seat,m.action);
    if (p.lastUi.screen!=='kart' ||
        this.last?.done || this.last?.rows[seat.slot][3]>=0) return;
    const [x,pedal,stamp]=m.drive, now=Demo.now();
    if (stamp<=seat.at || now-stamp>250 || stamp>now+25 || now-seat.received<25 && (x||pedal)) return;
    seat.at=stamp;
    seat.received=now;
    window.HubNative.driveKart(Demo.generation,seat.slot,x,pedal);
  },
  action(seat,[epoch,x,y,fire,stamp]) {
    const state=this.last, now=Demo.now();
    if (!state || state.done || seat.p.lastUi.screen!=='club' ||
        stamp<=seat.at || now-stamp>250 || stamp>now+25) return;
    const row=state.rows[seat.slot];
    if (epoch!==row[3] || (fire && state.count)) return;
    if (this.game==='bowl3d' && fire && (row[2]!==seat.slot || row[5] || seat.sent===epoch)) return;
    if (fire ? now-seat.edge<250 : now-seat.received<35) return;
    seat.at=stamp;
    seat.received=now;
    if (fire) { seat.sent=epoch; seat.edge=now; }
    window.HubNative.playAction(Demo.generation,seat.slot,(epoch<<17)|(fire<<16)|((x+100)<<8)|(y+100));
  },
  event(h,ev) {
    if (h.phase!=='demo' || h.matchId!==this.game || ev.id!==Demo.generation ||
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
    if (this.club) {
      h.send(seat.p,{t:'clubState',round:seat.p.lastUi.seq,row,count:this.last.count,done:this.last.done});
      if (row[0]>(seat.score||0)) h.vibrate(seat.p,65);
      seat.score=row[0];
      return;
    }
    h.send(seat.p,{t:'kartState',round:seat.p.lastUi.seq,row,count:this.last.count,done:this.last.done});
    if (row[3]>=0 && !seat.finished) { seat.finished=true; h.vibrate(seat.p,180); }
    else if (row[4]>(seat.hits||0)) h.vibrate(seat.p,40);
    seat.hits=row[4];
  }
};
