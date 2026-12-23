'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = __dirname + '/../tv/src/main/assets/tv/';
const html = fs.readFileSync(root+'index.html','utf8');
const scripts = Array.from(html.matchAll(/<script src="([^"]+)"><\/script>/g), m=>m[1]);
assert.equal(scripts[scripts.length-1], 'boot.js');
const source = scripts.map(p=>fs.readFileSync(root+p,'utf8')).join('\n');
function fixture(localStorage, start=100000){
 const errors=[],out=[],tasks=new Map(),nodes=new Map(),paired=[],kicked=[];let clock=start,seq=0,tok=0;
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const el=()=>({innerHTML:"",textContent:"",dataset:{},children:[],classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){},querySelector(s){return get(s)},querySelectorAll(s){return s===".q-ans > div"?[0,1,2,3].map(k=>Object.assign(el(),{dataset:{k}})):[]},getContext(){return ctx},appendChild(x){this.children.push(x)},removeChild(){this.children.shift()},get firstChild(){return this.children[0]}});
 const get=s=>{if(!nodes.has(s))nodes.set(s,el());return nodes.get(s)};
 const doc={querySelectorAll:()=>[],querySelector:get,getElementById:s=>get("#"+s),createElement:el,head:el(),addEventListener(){},activeElement:null};
 const native={info:()=>JSON.stringify({ip:"test",port:8765,name:"Mock TV",pairingCode:"123456"}),randomToken:()=>String(++tok).padStart(64,"0"),send:(cid,s)=>out.push({cid,...JSON.parse(s)}),kick:cid=>kicked.push(cid),confirmPairing:cid=>paired.push(cid)};
 const add=(f,ms=0,repeat=false)=>{const n=++seq;tasks.set(n,{f,at:clock+Math.max(1,ms),repeat,ms});return n};
 const clear=n=>tasks.delete(n);
 const advance=()=>{const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next)throw Error("no pending timer");const [n,t]=next;clock=t.at;if(t.repeat)t.at+=t.ms;else tasks.delete(n);t.f()};
 const until=pred=>{for(let i=0;i<10000&&!pred();i++)advance();assert.ok(pred(),"timer limit")};
 const frames=new Set();
 const win={HubNative:native,localStorage,performance:{now:()=>clock}};
 const H=Function("window","document","HubNative","setTimeout","clearTimeout","setInterval","clearInterval","Date","console","requestAnimationFrame","cancelAnimationFrame",source+"\nreturn Hub;")(win,doc,native,(f,m)=>add(f,m),clear,(f,m)=>add(f,m,true),clear,{now:()=>clock},{error:e=>errors.push(String(e))},()=>{frames.add(++seq);return seq},id=>frames.delete(id));
 const event=ev=>win.onHubEvent(JSON.stringify(ev));
 const raw=(cid,m)=>event({t:"msg",cid,data:JSON.stringify(m)});
 const msg=(cid,m)=>{
   const p=H.session.player(cid);
   raw(cid,{v:2,...(p && m.t!=='hello'?{sid:p.sid,seq:p.received+1,round:p.lastUi?.seq}:{}),...m});
 };
 const join=(cid,id="d"+cid,extra={})=>msg(cid,{t:"hello",deviceId:id,name:"P"+cid,emoji:"🙂",pin:"123456",...extra});
 return {H,native,frames,tasks,event,raw,msg,join,input:(p,m)=>msg(p.cid,{t:"input",...m}),until,errors,out,paired,kicked};
}
module.exports = fixture;
