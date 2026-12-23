'use strict';
const HubSecurity = (() => {
  const emojis = ['😀','😎','🤖','🐱','🐯','🦊','🐼','🐸','👻','🦄','🐔','🍉','🙂'];
  const games = ['quiz','buzz','draw','impostor','ghost','carar'];
  const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const exact = (x, keys) => plain(x) && Object.keys(x).every(k => keys.includes(k));
  const str = (x,n) => typeof x === 'string' && x.length <= n;
  const num = (x,min,max) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
  const int = (x,min,max) => Number.isSafeInteger(x) && num(x,min,max);
  const token = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
  const pin = x => typeof x === 'string' && /^\d{6}$/.test(x);
  const device = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x);
  const same = (a,b) => {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
  };
  const validHello = m => exact(m,['v','t','deviceId','name','emoji','pin','token']) && m.v===2 && m.t==='hello' && device(m.deviceId) && str(m.name,14) && str(m.emoji,4) && (m.pin===undefined||pin(m.pin)) && (m.token===undefined||token(m.token));
  const failed = new WeakMap();
  function authorize(h,cid,m,code,now=Date.now()) {
    if (h.byCid.has(cid)) return 'already';
    if (!validHello(m)) return 'invalid';
    const p = h.players.find(x=>x.deviceId===m.deviceId);
    if (p && token(m.token) && same(p.sessionToken,m.token)) {
      return !p.online && h.online().length>=8 ? 'full' : 'resume';
    }
    let f=(failed.get(h)||[]).filter(t=>now-t<60000);
    if(f.length>=10) return 'locked';
    if(p || !pin(code) || !same(code,m.pin)) { f.push(now); failed.set(h,f); return 'denied'; }
    // Bound retained identities as well as live sockets while a game/result is active.
    return h.online().length>=8 || (h.phase !== 'lobby' && h.players.length>=8) ? 'full' : 'new';
  }
  const op = a => Array.isArray(a) && (
    (a[0]==='c' && a.length===1) ||
    (a[0]==='m' && a.length===3 && num(a[1],-2000,3000) && num(a[2],-2000,3000)) ||
    (a[0]==='b' && a.length===5 && num(a[1],-2000,3000) && num(a[2],-2000,3000) && typeof a[3]==='string' && /^#[a-f0-9]{6}$/i.test(a[3]) && num(a[4],1,60)));
  function input(game,m) {
    if(!plain(m)||m.t!=='input') return false;
    const one=(key,check)=>exact(m,['t',key])&&check(m[key]);
    const flag=x=>x===1;
    switch(game){
      case 'hunt3d':
      case 'bowl3d': return one('action',a=>Array.isArray(a)&&a.length===5&&
        int(a[0],1,200)&&int(a[1],-100,100)&&int(a[2],-100,100)&&int(a[3],0,1)&&
        int(a[4],0,Number.MAX_SAFE_INTEGER)&&(game==='hunt3d'||(a[3]?a[2]>=10:a[1]===0&&a[2]===0)));
      case 'kart3d': return one('drive',a=>Array.isArray(a)&&a.length===3&&
        int(a[0],-100,100)&&int(a[1],-1,1)&&int(a[2],0,Number.MAX_SAFE_INTEGER));
      case 'neon3d': return one('motion',a=>Array.isArray(a)&&a.length===3&&
        int(a[0],-100,100)&&int(a[1],-100,100)&&int(a[2],0,Number.MAX_SAFE_INTEGER)) ||
        one('move',a=>Array.isArray(a)&&a.length===2&&a.every(v=>int(v,-100,100)));
      case 'quiz': return one('choice',x=>int(x,0,3));
      case 'buzz': return one('buzz',flag);
      case 'draw': return one('choice',x=>int(x,0,10)) || one('text',x=>str(x,30)) || one('d',x=>Array.isArray(x)&&x.length<=400&&x.every(op));
      case 'impostor': return one('ok',flag)||one('choice',x=>int(x,0,Number.MAX_SAFE_INTEGER));
      case 'ghost': return one('done',flag)||((exact(m,['t','hit','gid'])&&m.hit===1)||(exact(m,['t','hurt','gid'])&&m.hurt===1))&&int(m.gid,0,1000);
      case 'carar': return one('star',flag)||one('p',x=>Array.isArray(x)&&x.length===3&&x.every(v=>num(v,-1000000,1000000)));
      default:return false;
    }
  }
  function command(m,game) {
    if(!plain(m)) return false;
    if(m.t==='hello') return validHello(m);
    if(m.t==='pick') return exact(m,['t','game'])&&games.includes(m.game);
    if(m.t==='lobby') return exact(m,['t']);
    return input(game,m);
  }
  return Object.freeze({authorize,command,input,token,emoji:x=>emojis.includes(x)?x:'🙂'});
})();
if(typeof module!=='undefined' && module.exports) module.exports=HubSecurity;
