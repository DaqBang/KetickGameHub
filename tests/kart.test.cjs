'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./fixture.cjs');

function grid(n) {
  const f=fixture(), {H,native,event,join}=f;
  const drives=[], exits=[];
  native.driveKart=(...args)=>drives.push(args);
  native.launchKart=(id,json)=>{
    assert.equal(JSON.parse(json).names.length,n);
    event({t:'engine',id,status:'active'});
  };
  native.stopArena=id=>exits.push(id);
  for(let i=1;i<=n;i++) join(i);
  H.launchKart();
  drives.length=0;
  return {...f,drives,exits};
}

test('authenticated grid of 1–8 drivers, invalid data and cross-seat claims',()=>{
  for(let n=1;n<=8;n++){
    const {H,drives,input,msg,join}=grid(n);
    const at=H.host().lastUi.motionAt;
    assert.equal(H.games.length,6);
    assert.equal(H.matchId,'kart3d');
    join(9);
    if(n===8) assert.equal(H.online().length,8);
    else {
      assert.equal(H.session.player(9).lastUi.screen,'wait');
      msg(9,{t:'input',drive:[0,1,at]});
    }
    for(let i=0;i<n;i++) {
      const p=H.players[i];
      assert.equal(p.lastUi.slot,i);
      for(const drive of [null,[1,0],[1,2,at],[0,-2,at],[NaN,0,at],[0,0,at-251],[0,0,at+26],
        [101,1,at],[-101,1,at],[0.4,0,at],['0',0,at],[0,1,at,1]]) input(p,{drive});
      for(const name of ['slot','score','finish','lap','player']) input(p,{drive:[0,1,at],[name]:1});
      msg(p.cid,{t:'input',sid:'bad',drive:[0,1,at]});
      input(p,{drive:[i,1,at]});
      input(p,{drive:[100,-1,at]});
    }
    assert.deepEqual(drives,Array.from({length:n},(_,i)=>[1,i,i,1]));
    assert.ok(H.players.every(p=>p.score===0));
    H.backToLobby();
    assert.equal(H.phase,'lobby');
  }
});

test('reconnect owns original slot, migration and pause cannot transfer old input',()=>{
  const {H,drives,exits,event,join,msg,input,out}=grid(8);
  const p=H.host(), old=p.lastUi.seq, sid=p.sid, at=p.lastUi.motionAt;
  input(p,{drive:[14,1,at]});
  event({t:'close',cid:1});
  assert.equal(H.host().id,2);
  assert.deepEqual(drives.at(-1),[1,0,0,2]);
  join(9);
  assert.equal(H.online().length,7);
  join(10,'d1',{token:p.sessionToken});
  assert.equal(p.lastUi.slot,0);
  const before=drives.length;
  msg(10,{t:'input',sid,drive:[0,1,at]});
  msg(10,{t:'input',round:old,drive:[0,1,at]});
  msg(10,{t:'lobby'});
  assert.equal(drives.length,before);
  input(p,{drive:[18,1,at]});
  assert.deepEqual(drives.at(-1),[1,0,18,1]);
  const prior=p.lastUi.seq;
  event({t:'engine',id:1,status:'paused'});
  event({t:'engine',id:1,status:'active'});
  assert.notEqual(p.lastUi.seq,prior);
  const data=JSON.stringify({rows:H.players.map((_,i)=>[i+1,3,23,47000+i,0,13]),done:true,count:0});
  event({t:'race',id:0,data});
  assert.ok(!out.some(m=>m.t==='kartState'));
  event({t:'race',id:1,data});
  assert.equal(out.filter(m=>m.t==='kartState').length,8);
  const end=drives.length;
  input(p,{drive:[99,1,at]});
  assert.equal(drives.length,end);
  msg(2,{t:'lobby'});
  assert.deepEqual(exits,[1]);
  assert.equal(H.phase,'lobby');
});
