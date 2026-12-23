'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fixture=require('./fixture.cjs');

for (const game of ['bowl3d','hunt3d']) test(game+' owns actions by session and turn',()=>{
  for(let n=1;n<=8;n++){
    const {H,native,join,event,input,msg}=fixture();
    const edges=[];
    native.launchKart=(id,json)=>{
      assert.equal(JSON.parse(json).game,game);
      event({t:'engine',id,status:'active'});
    };
    native.playAction=(id,i,v)=>{if(v) edges.push([i,v]);};
    native.stopArena=()=>{};
    for (let i=1;i<=n;i++) join(i);
    H.launchClub(game);
    const p=H.host(), sid=p.sid, round=p.lastUi.seq, at=p.lastUi.motionAt;
    const update=(count,done=false)=>event({t:'race',id:1,data:JSON.stringify({
      count,done,rows:H.players.map(()=>[0,1,0,1,30,game==='hunt3d'?6:0])
    })});
    const action=[1,12,65,1,at];
    update(2);
    input(p,{action});
    update(0);
    for(const invalid of [null,[1,2], [2,0,55,1,at],[1,101,10,1,at],[1,0,-101,1,at],
      [1,0,50,2,at],[1,0,50,1,at-251],[1,0,50,1,at+26],[1,'1',45,1,at]]) input(p,{action:invalid});
    for(const key of ['score','slot','pins','complete','captures']) input(p,{action,[key]:1});
    if(game==='bowl3d'){
      input(p,{action:[1,5,0,1,at]});
      if (n>1) input(H.players[1],{action});
    }
    assert.equal(edges.length,0);
    input(p,{action});
    msg(1,{t:'input',seq:p.received,action});
    input(p,{action:[1,12,65,1,at+1]});
    assert.deepEqual(edges,[[0,(1<<17)|(1<<16)|(112<<8)|165]]);
    if (n>1) {
      event({t:'close',cid:1});
      assert.equal(H.host().id,2);
      join(10,'d1',{token:p.sessionToken});
      assert.equal(p.lastUi.slot,0);
      msg(10,{t:'input',sid,action});
      msg(10,{t:'input',round,action});
      assert.equal(edges.length,1);
      input(p,{action:[1,0,0,0,at]});
      assert.equal(edges.length,2);
    }
    update(0,true);
    const end=edges.length;
    input(p,{action:[1,0,30,1,at+2]});
    assert.equal(edges.length,end);
    H.backToLobby();
  }
});
