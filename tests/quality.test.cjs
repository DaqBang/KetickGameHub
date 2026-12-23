'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./fixture.cjs');

function match(id) {
  const f = fixture();
  for (let i = 1; i <= 8; i++) f.join(i);
  f.msg(1, {t:'pick', game:id});
  assert.equal(f.H.game.id, id);
  return f;
}

test('eight controllers survive 800 replacements, delayed closes and 16000 position updates', () => {
  const {H, join, event, until, input, errors, out} = match('carar');
  until(() => H.game.phase === 'go');
  const roster = H.online();
  let cid = 10;
  for (let cycle = 0; cycle < 100; cycle++) {
    for (const p of roster) {
      const old = p.cid;
      if (cycle % 2) event({t:'close', cid:old});
      const elected = H.host();
      join(++cid, p.deviceId, {token:p.sessionToken});
      event({t:'close', cid:old});
      assert.equal(H.host(), elected);
      assert.equal(H.session.player(cid), p);
      assert.equal(H.session.player(old), undefined);
      for (let i = 0; i < 20; i++) input(p,{p:[0.1,-0.2,i]});
      assert.equal(H.game.ps(p).a,19);
      assert.equal(p.received,20);
    }
    join(++cid);
    assert.equal(out.at(-1).t,'full');
    assert.equal(H.players.length,8);
    assert.equal(H.byCid.size,8);
    assert.equal(new Set(H.online().map(p=>p.sid)).size,8);
    out.length = 0;
  }
  assert.deepEqual(errors,[]);
});

test('bad transport frames and invalid envelopes cannot change state or block a valid input', () => {
  const {H, event, raw, input, errors} = match('quiz');
  const p = H.host();
  const frame = {v:2,t:'input',sid:p.sid,seq:2,round:p.lastUi.seq,choice:0};
  for (const data of ['{','null','[]','1','"input"',null,{},'{"t":"input","choice":NaN}'])
    event({t:'msg',cid:p.cid,data});
  for (const seq of [0,-1,1.1,'2',null,2**53]) raw(p.cid,{...frame,seq});
  for (const cid of [-1,'1',null,1.5,9999]) raw(cid,frame);
  for (const choice of [true,[],{},'0',-1,4,1.5,null]) input(p,{choice});
  input(p,{choice:0,score:999});
  assert.equal(H.game.answers.size,0);
  input(p,{choice:1});
  input(p,{choice:2});
  assert.equal(H.game.answers.get(p.id).c,1);
  assert.deepEqual(errors,[]);
});

test('ghost scoring excludes duplicate hits, conflicting hurt, fake IDs and repeat completion bonuses', () => {
  const {H, until, input, errors} = match('ghost');
  const g = H.game;
  const [p,q] = H.online();
  until(()=>g.phase==='go');
  const points = {hantu:1,kelawar:2,pocong:3,raya:10};
  input(p,{hit:1,gid:1000});
  input(p,{done:1});
  assert.equal(p.score,0);
  assert.equal(g.ps(p).done,false);
  let expected = 0;
  for (const {id:gid,k} of g.ghosts) {
    input(p,{hit:1,gid});
    input(p,{hit:1,gid});
    input(p,{hurt:1,gid});
    expected += points[k];
    assert.equal(p.score,expected);
  }
  input(p,{done:1});
  input(p,{done:1});
  assert.equal(p.score,expected+5);
  for (const {id:gid} of g.ghosts) {
    input(q,{hurt:1,gid});
    input(q,{hit:1,gid});
  }
  input(q,{done:1});
  assert.equal(q.score,0);
  assert.equal(g.ps(q).dead.size,0);
  assert.deepEqual(errors,[]);
});

test('car scoring enforces burst cap, cooldown, phase and replay window', () => {
  const {H, until, input, raw, errors} = match('carar');
  const p = H.host();
  input(p,{star:1});
  assert.equal(p.score,0);
  until(()=>H.game.phase==='go');
  const frame = {v:2,t:'input',sid:p.sid,seq:10,round:p.lastUi.seq,star:1};
  raw(p.cid,frame);
  raw(p.cid,frame);
  raw(p.cid,{...frame,seq:9});
  assert.equal(p.score,1);
  for(let i=0;i<20;i++) input(p,{star:1});
  assert.equal(p.score,6);
  const left = H.timeLeft();
  until(()=>H.timeLeft() < left-1);
  input(p,{star:1});
  assert.equal(p.score,7);
  until(()=>H.game.phase==='between');
  input(p,{star:1});
  assert.equal(p.score,7);
  assert.deepEqual(errors,[]);
});

test('corrupt storage and handler failures emit only fixed codes and leave the router usable', () => {
  const privateText = 'PIN 123456 token ' + 'a'.repeat(64);
  const {H, join, msg, input, errors} = fixture({
    getItem(){ throw Error(privateText); }, removeItem(){}, setItem(){}
  });
  join(1);
  msg(1,{t:'pick',game:'quiz'});
  H.game.onInput = () => { throw Error(privateText); };
  input(H.host(),{choice:1});
  assert.deepEqual(errors,['GameHub: storage','GameHub: protocol']);
  msg(1,{t:'lobby'});
  assert.equal(H.phase,'lobby');
});

test('120 game exits release timers, drawing context and racing frames', () => {
  const {H,join,input,until,tasks,frames,errors} = fixture();
  for(let i=1;i<=8;i++) join(i);
  for(let cycle=0;cycle<20;cycle++) for(const g of H.games){
    H.startGame(g.id);
    if(g.id==='draw')input(g.drawer,{choice:0});
    if(g.id==='carar' || g.id==='ghost')until(()=>g.phase==='go');
    if(g.id==='carar')assert.equal(frames.size,1);
    if(cycle%2)H.endGame();
    H.backToLobby();
    assert.equal(tasks.size,0);
    assert.equal(frames.size,0);
    assert.equal(H.game,null);
    if(g.id==='draw')assert.equal(g.ctx,null);
  }
  assert.deepEqual(errors,[]);
});

test('host migration and fresh round ownership for every Classic', () => {
  for(const id of ['quiz','buzz','draw','impostor','ghost','carar']){
    const {H,event,join,until,errors} = match(id);
    const g=H.game;
    if(id==='ghost'||id==='carar')until(()=>g.phase==='go');
    const host=H.host(), previous=host.lastUi, sid=host.sid;
    const left=H.timeLeft();
    event({t:'close',cid:host.cid});
    const next=H.host();
    assert.notEqual(next,host);
    join(10,host.deviceId,{token:host.sessionToken});
    assert.equal(H.host(),next);
    assert.equal(H.game,g);
    assert.equal(H.timeLeft(),left);
    assert.notEqual(host.sid,sid);
    assert.ok(host.lastUi.seq>previous.seq);
    assert.equal(host.lastUi.screen,previous.screen);
    if(id==='impostor')assert.equal(host.lastUi.big,previous.big);
    assert.deepEqual(errors,[]);
    H.backToLobby();
  }
});
