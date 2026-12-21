'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = __dirname + '/../tv/src/main/assets/tv/';
const html = fs.readFileSync(root+'index.html','utf8');
const scripts = Array.from(html.matchAll(/<script src="([^"]+)"><\/script>/g), m=>m[1]);
assert.equal(scripts[scripts.length-1], 'boot.js');
const source = scripts.map(p=>fs.readFileSync(root+p,'utf8')).join('\n');
function fixture(){
 const errors=[],out=[],tasks=new Map(),nodes=new Map(),paired=[],kicked=[];let clock=100000,seq=0,tok=0;
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const el=()=>({innerHTML:"",textContent:"",dataset:{},children:[],classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){},querySelector(s){return get(s)},querySelectorAll(s){return s===".q-ans > div"?[0,1,2,3].map(k=>Object.assign(el(),{dataset:{k}})):[]},getContext(){return ctx},appendChild(x){this.children.push(x)},removeChild(){this.children.shift()},get firstChild(){return this.children[0]}});
 const get=s=>{if(!nodes.has(s))nodes.set(s,el());return nodes.get(s)};
 const doc={querySelector:get,getElementById:s=>get("#"+s),createElement:el,head:el(),addEventListener(){},activeElement:null};
 const native={info:()=>JSON.stringify({ip:"test",port:8765,name:"Mock TV",pairingCode:"123456"}),randomToken:()=>String(++tok).padStart(64,"0"),send:(cid,s)=>out.push({cid,...JSON.parse(s)}),kick:cid=>kicked.push(cid),confirmPairing:cid=>paired.push(cid)};
 const add=(f,ms=0,repeat=false)=>{const n=++seq;tasks.set(n,{f,at:clock+Math.max(1,ms),repeat,ms});return n};
 const clear=n=>tasks.delete(n);
 const advance=()=>{const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next)throw Error("no pending timer");const [n,t]=next;clock=t.at;if(t.repeat)t.at+=t.ms;else tasks.delete(n);t.f()};
 const until=pred=>{for(let i=0;i<10000&&!pred();i++)advance();assert.ok(pred(),"timer limit")};
 const win={HubNative:native};
 const H=Function("window","document","HubNative","setTimeout","clearTimeout","setInterval","clearInterval","Date","console","requestAnimationFrame","cancelAnimationFrame",source+"\nreturn Hub;")(win,doc,native,(f,m)=>add(f,m),clear,(f,m)=>add(f,m,true),clear,{now:()=>clock},{error:e=>errors.push(String(e))},()=>++seq,()=>{});
 const event=ev=>win.onHubEvent(JSON.stringify(ev));
 const msg=(cid,m)=>event({t:"msg",cid,data:JSON.stringify(m)});
 const join=(cid,id="d"+cid,extra={})=>msg(cid,{t:"hello",deviceId:id,name:"P"+cid,emoji:"🙂",pin:"123456",...extra});
 return {H,event,msg,join,input:(p,m)=>msg(p.cid,{t:"input",...m}),until,errors,out,paired,kicked};
}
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
 join(10,"d1",{token:p.sessionToken});assert.equal(H.host(),p);assert.equal(p.score,17);
 join(11,"d1",{token:p.sessionToken});assert.equal(H.session.player(10),undefined);assert.equal(H.session.player(11),p);assert.ok(kicked.includes(10));
 event({t:"close",cid:10});assert.equal(p.online,true);
 msg(2,{t:"lobby"});assert.equal(H.phase,"game");
 msg(11,{t:"lobby"});assert.equal(H.phase,"lobby");assert.ok(H.online().every(x=>x.score===0));
 assert.deepEqual(errors,[]);
 console.log("Module integration: PASS (registry, malformed input, pairing, capacity, host, reconnect, stale close)");
}
let total=0;
for(const id of ["quiz","buzz","draw","impostor","ghost","carar"]){
 const {H,msg,join,input,until,errors,out,paired}=fixture();
 const check=(p,m)=>assert.ok(p,id+": "+m);
 for(let i=1;i<=3;i++)join(i);
 check(H.games.length===6,"registry count");check(H.online().length===3,"join");check(out.filter(m=>m.t==="paired").length===3&&paired.length===3,"paired");
 join(9,"d1");check(!H.byCid.has(9)&&H.byCid.get(1).name==="P1","takeover blocked");msg(9,{t:"pick",game:id});check(H.phase==="lobby","unauth pick");
 msg(1,{t:"pick",game:id});const g=H.game;check(g&&g.id===id,"start");const ps=H.online();let rounds=0;
 while(H.phase==="game"&&rounds<30){
 rounds++;
 if(id==="quiz"){check(g.phase==="ask","quiz ask");for(const p of ps)input(p,{choice:g.correct});check(g.phase==="reveal"&&ps.every(p=>p.score>0),"quiz score/reveal");until(()=>H.phase!=="game"||g.phase==="ask");}
 if(id==="buzz"){check(g.phase==="wait","buzz wait");input(ps[2],{buzz:1});until(()=>g.phase==="go");input(ps[0],{buzz:1});input(ps[1],{buzz:1});check(g.phase==="between"&&ps[0].score===3*rounds&&ps[1].score===2*rounds,"buzz score");until(()=>H.phase!=="game"||g.phase==="wait");}
 if(id==="draw"){check(g.phase==="pick","draw pick");input(g.drawer,{choice:0});check(g.phase==="draw","draw start");input(g.drawer,{d:[["b",10,10,"#000000",4],["m",20,20]]});for(const p of ps.filter(p=>p!==g.drawer))input(p,{text:g.word});check(g.phase==="reveal"&&g.solved.size===2,"draw guesses");until(()=>H.phase!=="game"||g.phase==="pick");}
 if(id==="impostor"){check(g.phase==="reveal","secret");check(g.impostor.lastUi.big==="???"&&ps.filter(p=>p!==g.impostor).every(p=>p.lastUi.big===g.word),"private cards");for(const p of ps)input(p,{ok:1});check(g.phase==="talk","talk");until(()=>g.phase==="vote");const imp=g.impostor;for(const p of ps)input(p,{choice:p===imp?ps.find(q=>q!==imp).id:imp.id});check(g.phase==="guess","vote");input(imp,{choice:g.guessOpts.indexOf(g.word)});check(g.phase==="res"&&g.caught,"resolve");until(()=>H.phase!=="game"||g.phase==="reveal");}
 if(id==="ghost"){until(()=>g.phase==="go");input(ps[0],{done:1});check(!g.ps(ps[0]).done,"premature done rejected");for(const p of ps){for(const ghost of g.ghosts)input(p,{hit:1,gid:ghost.id});input(p,{done:1});check(g.ps(p).dead.size===g.ghosts.length,"ghost hit count");}until(()=>g.phase==="between");until(()=>H.phase!=="game"||g.phase==="ready");}
 if(id==="carar"){until(()=>g.phase==="go");for(const p of ps){input(p,{p:[0.1,0.2,0.3]});input(p,{star:1});check(g.ps(p).stars===1&&p.score===rounds,"carar score");}until(()=>g.phase==="between");until(()=>H.phase!=="game"||g.phase==="ready");}
 }
 check(H.phase==="over","result");check(ps.every(p=>p.lastUi.screen==="result"),"result messages");msg(1,{t:"lobby"});check(H.phase==="lobby"&&H.online().every(p=>p.score===0),"return lobby");assert.deepEqual(errors,[]);
 total+=rounds;console.log(id+": PASS ("+rounds+" rounds)");
}
assert.equal(total,35);console.log("Classic regression: 6/6 games, "+total+" rounds passed");
