'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./fixture.cjs');

test('TV demo uses v2 authority, shared capacity, fresh UI and migrated host only',()=>{
  const {H,native,event,join,input,msg,errors} = fixture();
  const moves = [], stops = [];
  native.launchArena = id=>assert.equal(id,1);
  native.moveArena = (...sample)=>moves.push(sample);
  native.stopArena = id=>stops.push(id);
  for(let i=1;i<=8;i++) join(i);
  H.launchDemo();
  const state = (status,id=1)=>event({t:'engine',id,status});
  const first = H.host(), second = H.players[1];
  input(first,{move:[30,0]});
  state('active',2);
  assert.equal(moves.length,0);
  state('active');
  const seq = first.lastUi.seq;
  input(second,{move:[100,0]});
  for (const move of [[0,101],[-101,0],[0.5,1],[1],[1,0,1],[null,0],['4',0],null]) input(first,{move});
  input(first,{move:[1,1],extra:1});
  msg(1,{t:'input',move:[1,2],round:seq-1});
  msg(1,{t:'input',move:[1,2],sid:'old'});
  input(first,{move:[-50,92]});
  msg(1,{t:'input',move:[1,2],seq:first.received});
  assert.deepEqual(moves,[[1,0,0],[1,-50,92]]);
  state('paused');
  input(first,{move:[2,2]});
  state('active');
  msg(1,{t:'input',move:[1,2],round:seq});
  event({t:'close',cid:1});
  join(9);
  assert.equal(H.online().length,7);
  join(10,'d1',{token:first.sessionToken});
  assert.equal(H.online().length,8);
  assert.equal(H.host(),second);
  input(first,{move:[2,2]});
  input(second,{move:[-1,0]});
  assert.deepEqual(moves.filter(([,x,y])=>x||y),[[1,-50,92],[1,-1,0]]);
  msg(10,{t:'lobby'});
  assert.equal(H.phase,'demo');
  msg(2,{t:'lobby'});
  assert.deepEqual(stops,[1]);
  state('active');
  assert.equal(H.phase,'lobby');
  assert.equal(H.games.length,6);
  assert.deepEqual(errors,[]);
});

test('unavailable engine, failed startup and delayed events return safely',()=>{
  const {H,native,join,event} = fixture();
  join(1);
  H.launchDemo();
  assert.equal(H.phase,'lobby');
  native.launchArena = ()=>{};
  native.stopArena = ()=>{};
  for (let id=1;id<=50;id++) {
    H.launchDemo();
    event({t:'engine',id:id-1,status:'closed'});
    assert.equal(H.phase,'demo');
    event({t:'engine',id,status:id%2?'failed':'closed'});
    assert.equal(H.phase,'lobby');
    assert.equal(H.host().lastUi.screen,'menu');
  }
});
