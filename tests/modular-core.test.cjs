'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const fixture = require('./fixture.cjs');

{
 const {H,event,msg,join,errors,kicked}=fixture();
 assert.deepEqual(H.games.map(g=>g.id),["quiz","buzz","draw","impostor","ghost","carar"]);
 assert.throws(()=>H.register(H.games[0]),/Duplicate/);
 assert.throws(()=>H.register({id:"invalid"}),/Invalid/);
 event(null);event({t:"msg",cid:1,data:"{"});msg(1,[]);msg(1,{t:"pick",game:"quiz"});
 assert.equal(H.phase,"lobby");
 join(1,"d1",{pin:"000000"});assert.equal(H.online().length,0);
 for(let i=1;i<=8;i++)join(i);
 assert.equal(H.online().length,8);
 join(9);assert.equal(H.online().length,8);
 msg(2,{t:"pick",game:"quiz"});assert.equal(H.phase,"lobby");
 msg(1,{t:"pick",game:"quiz"});assert.equal(H.phase,"game");
 const p=H.host();H.addScore(p,17);
 event({t:"close",cid:1});assert.equal(H.host().id,2);
 join(9);assert.equal(H.online().length,7);
 join(10,"d1",{token:p.sessionToken});assert.equal(H.host().id,2);assert.equal(p.score,17);
 join(11,"d1",{token:p.sessionToken});assert.equal(H.session.player(10),undefined);assert.equal(H.session.player(11),p);assert.ok(kicked.includes(10));
 event({t:"close",cid:10});assert.equal(p.online,true);
 msg(11,{t:"lobby"});assert.equal(H.phase,"game");
 msg(2,{t:"lobby"});assert.equal(H.phase,"lobby");assert.ok(H.online().every(x=>x.score===0));
 assert.deepEqual(errors,[]);
 console.log("Module integration: PASS (registry, malformed input, pairing, capacity, host, reconnect, stale close)");
}
for (const count of [1,2,3,4,5,6,7,8]) {
let total=0, played=0;
for(const id of ["quiz","buzz","draw","impostor","ghost","carar"]){
 const {H,msg,join,input,until,errors,out,paired}=fixture();
 if(count<H.registry.get(id).min){
   for(let i=1;i<=count;i++)join(i);
   H.startGame(id);
   assert.equal(H.phase,'lobby');
   continue;
 }
 played++;
 const check=(p,m)=>assert.ok(p,id+": "+m);
 for(let i=1;i<=count;i++)join(i);
 check(H.games.length===6,"registry count");check(H.online().length===count,"join");check(out.filter(m=>m.t==="paired").length===count&&paired.length===count,"paired");
 join(9,"d1");check(!H.byCid.has(9)&&H.byCid.get(1).name==="P1","takeover blocked");msg(9,{t:"pick",game:id});check(H.phase==="lobby","unauth pick");
 msg(1,{t:"pick",game:id});const g=H.game;check(g&&g.id===id,"start");const ps=H.online();let rounds=0;
 while(H.phase==="game"&&rounds<30){
 rounds++;
 if(id==="quiz"){check(g.phase==="ask","quiz ask");for(const p of ps)input(p,{choice:g.correct});check(g.phase==="reveal"&&ps.every(p=>p.score>0),"quiz score/reveal");until(()=>H.phase!=="game"||g.phase==="ask");}
 if(id==="buzz"){check(g.phase==="wait","buzz wait");if(count>=3)input(ps[2],{buzz:1});until(()=>g.phase==="go");input(ps[0],{buzz:1});if(count>=2)input(ps[1],{buzz:1});for(const p of ps.slice(3))input(p,{buzz:1});check(g.phase==="between"&&ps[0].score===3*rounds&&(count===1||ps[1].score===2*rounds),"buzz score");until(()=>H.phase!=="game"||g.phase==="wait");}
 if(id==="draw"){check(g.phase==="pick","draw pick");input(g.drawer,{choice:0});check(g.phase==="draw","draw start");input(g.drawer,{d:[["b",10,10,"#000000",4],["m",20,20]]});for(const p of ps.filter(p=>p!==g.drawer))input(p,{text:g.word});check(g.phase==="reveal"&&g.solved.size===count-1,"draw guesses");until(()=>H.phase!=="game"||g.phase==="pick");}
 if(id==="impostor"){check(g.phase==="reveal","secret");check(g.impostor.lastUi.big==="???"&&ps.filter(p=>p!==g.impostor).every(p=>p.lastUi.big===g.word),"private cards");for(const p of ps)input(p,{ok:1});check(g.phase==="talk","talk");until(()=>g.phase==="vote");const imp=g.impostor;for(const p of ps)input(p,{choice:p===imp?ps.find(q=>q!==imp).id:imp.id});check(g.phase==="guess","vote");input(imp,{choice:g.guessOpts.indexOf(g.word)});check(g.phase==="res"&&g.caught,"resolve");until(()=>H.phase!=="game"||g.phase==="reveal");}
 if(id==="ghost"){until(()=>g.phase==="go");input(ps[0],{done:1});check(!g.ps(ps[0]).done,"premature done rejected");for(const p of ps){for(const ghost of g.ghosts)input(p,{hit:1,gid:ghost.id});input(p,{done:1});check(g.ps(p).dead.size===g.ghosts.length,"ghost hit count");}until(()=>g.phase==="between");until(()=>H.phase!=="game"||g.phase==="ready");}
 if(id==="carar"){until(()=>g.phase==="go");for(const p of ps){input(p,{p:[0.1,0.2,0.3]});input(p,{star:1});check(g.ps(p).stars===1&&p.score===rounds,"carar score");}until(()=>g.phase==="between");until(()=>H.phase!=="game"||g.phase==="ready");}
 }
 check(H.phase==="over","result");check(ps.every(p=>p.lastUi.screen==="result"),"result messages");msg(1,{t:"lobby"});check(H.phase==="lobby"&&H.online().every(p=>p.score===0),"return lobby");assert.deepEqual(errors,[]);
 total+=rounds;console.log(id+": PASS ("+rounds+" rounds)");
}
assert.equal(total,26+(count<2?0:count<=3?count*2:count)+(count>=3?3:0));console.log(count+" players");console.log("Classic regression: "+played+" eligible games, "+total+" rounds passed");
}

// Exercise the actual decoder with old frames rather than regenerating their envelope.
{
 const data = new Map();
 const storage = {
   getItem:k=>data.get(k) || null,
   setItem:(k,v)=>data.set(k,v),
   removeItem:k=>data.delete(k)
 };
 const {H,raw,msg,event,join,out,until,errors} = fixture(storage);
 raw(99,{t:'hello',v:1});
 assert.equal(out.at(-1).t,'versionError');
 for(let i=1;i<=8;i++)join(i);
 msg(1,{t:'pick',game:'carar'});
 until(()=>H.game.phase==='go');
 const p=H.host();
 const frame={t:'input',star:1,v:2,sid:p.sid,round:p.lastUi.seq,seq:4};
 for(const change of [{},{},{seq:3},{seq:5,round:0},{seq:6,v:1},{seq:7,sid:'bad'},{seq:8,extra:true}])
   raw(1,{...frame,...change});
 assert.equal(p.score,1);
 msg(1,{t:'ping'});
 assert.equal(out.at(-1).t,'pong');
 assert.equal(out.at(-1).score,1);
 const players=H.online();
 for(let cycle=0;cycle<10;cycle++){
   for(const player of players)event({t:'close',cid:player.cid});
   assert.equal(H.phase,'game');
   assert.equal(H.online().length,0);
   join(1000+cycle);
   assert.equal(H.online().length,0);
   for(const player of players)join(100+cycle*8+player.id,player.deviceId,{token:player.sessionToken});
   assert.equal(H.byCid.size,8);
   assert.equal(H.players.length,8);
 }
 assert.equal(p.lastUi.car.stars,1);
 raw(p.cid,{...frame,round:p.lastUi.seq});
 assert.equal(p.score,1);
 const old=p.lastUi.seq;
 until(()=>H.game.r===2 && H.game.phase==='go');
 msg(p.cid,{t:'input',star:1,round:old});
 assert.equal(p.score,1);
 msg(p.cid,{t:'input',star:1});
 assert.equal(p.score,2);
 assert.deepEqual(errors,[]);
 const restarted=fixture(storage,200000);
 assert.equal(restarted.H.phase,'over');
 assert.equal(restarted.H.online().length,0);
 restarted.join(1,p.deviceId,{token:p.sessionToken});
 assert.equal(restarted.H.host().lastUi.score,2);
 assert.equal(restarted.H.host().lastUi.lobbyBtn,true);
 restarted.msg(1,{t:'lobby'});
 assert.equal(data.size,0);
 assert.deepEqual(restarted.errors,[]);
 console.log('v2 PASS: version, replay, RTT, 80 resumes, capacity, fresh round, score recovery');
}

for (const id of ['draw','impostor','ghost','quiz']) {
  const {H,join,msg,event,input,until,errors}=fixture();
  for(let i=1;i<=8;i++)join(i);
  msg(1,{t:'pick',game:id});
  const game=H.game;
  const p=game.drawer || game.impostor || H.host();
  if(id==='ghost'){
    until(()=>game.phase==='go');
    input(p,{hit:1,gid:game.ghosts[0].id});
  }
  if(id==='quiz')input(p,{choice:game.correct});
  const screen=p.lastUi.screen;
  event({t:'close',cid:p.cid});
  join(20,p.deviceId,{token:p.sessionToken});
  assert.equal(H.game,game);
  assert.equal(p.lastUi.screen,id==='quiz'?'wait':screen);
  if(id==='impostor')assert.equal(p.lastUi.big,'???');
  if(id==='ghost')assert.deepEqual(p.lastUi.gone,[game.ghosts[0].id]);
  assert.deepEqual(errors,[]);
}
console.log('Eight-player role, answer and ghost reconnect PASS');

// Connect the shipped controller script to the TV fixture through mocked native bridges.
{
  const tv=fixture(), prefs=new Map(), sent=[];
  const code=fs.readFileSync(__dirname+'/../shared/neon/neon.js','utf8')+'\n'+['native','input','motion','smart','kart','ctrl'].map(file=>fs.readFileSync(__dirname+'/../controller/src/main/assets/ctrl/'+file+'.js','utf8')).join('\n');
  const element={style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},
    addEventListener(){},querySelectorAll:()=>[],querySelector:()=>element};
  const document={getElementById:()=>element,querySelector:()=>element};
  let cid=0, beat, retry, clock=0;
  const native={
    getPref:k=>prefs.get(k)||'',setPref:(k,v)=>prefs.set(k,v),deviceId:()=>'phone',
    startDiscovery(){},stopDiscovery(){},vibrate(){},connect(){cid++;},
    send(json){sent.push(JSON.parse(json));tv.raw(cid,sent.at(-1));}
  };
  function phone(){
    const win={CtrlNative:native};
    return Function('window','document','CtrlNative','setInterval','clearInterval','setTimeout','clearTimeout','performance',
      code+'\nreturn {win:window,S,send,connectTo};')(win,document,native,f=>beat=f,()=>{},f=>retry=f,()=>{},{now:()=>clock});
  }
  let app=phone();
  const drain=()=>{for(const m of tv.out.splice(0))if(m.cid===cid)app.win.onTvMessage(JSON.stringify(m));};
  Object.assign(app.S,{name:'Ana',pin:'123456'});
  app.connectTo({host:'dev',port:0,name:'Mock'});
  app.win.onConnState('open');
  drain();
  assert.equal(app.S.ui.screen,'menu');
  app.send({t:'pick',game:'quiz'});
  drain();
  assert.equal(app.S.ui.screen,'choices');
  beat(); clock+=36; drain();
  assert.equal(app.S.rtt,36);
  const sid=app.S.sid;
  tv.event({t:'close',cid});
  app.win.onConnState('closed');
  retry();
  app.win.onConnState('open');
  drain();
  assert.notEqual(app.S.sid,sid);
  assert.equal(app.S.ui.screen,'choices');
  tv.H.addScore(tv.H.host(),10);
  app=phone();
  app.win.onConnState('open');
  drain();
  assert.equal(app.S.score,10);
  assert.equal(tv.H.online().length,1);
  assert.deepEqual(tv.errors,[]);
  // Lose a pong and reconnect. A delayed response from the broken link must be ignored.
  beat();
  const stale=tv.out.pop();
  clock+=5999;
  beat();
  assert.ok(app.S.sid);
  clock++;
  beat();
  assert.equal(app.S.sid,'');
  app.win.onConnState('open');
  drain();
  beat();
  app.win.onTvMessage(JSON.stringify({...stale,seq:app.S.probe.seq,score:999}));
  assert.equal(app.S.rtt,null);
  assert.equal(app.S.score,10);
  beat(); clock+=850; drain();
  assert.equal(app.S.rtt,850);
  app.win.onConnState('error');
  assert.equal(app.S.view,'lost');
  retry();
  app.win.onConnState('open');
  drain();
  assert.equal(app.S.retries,0);
  assert.equal(tv.H.online().length,1);
  console.log('Lost pong, watchdog boundary, delayed response and transport failure PASS');
  console.log('Controller bridge PASS: pairing, pick, 36 ms simulated RTT, retry and process restart');
}
