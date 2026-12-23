"""Render the real TV page with eight simulated v2 controllers and controlled round time."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
import os


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1',0), Handler)
Thread(target=server.serve_forever,daemon=True).start()
games = ['quiz','buzz','draw','impostor','ghost','carar']
errors = []

setup = """() => {
  let now=100000;
  Date.now=()=>now;
  window.elapse=ms=>now+=ms;
  ['Azlan','Mia','Zara','Rafi','Aiman','Luna','Danial','Nina'].forEach((name,i)=>{
    Hub.onMsg(i+1,{v:2,t:'hello',pin:'123456',deviceId:'device'+i,name,emoji:[...'😎🐼🐱🐯🤖🦄🦊🐸'][i]});
  });
  window.ps=Hub.online();
  window.input=(p,action)=>Hub.onMsg(p.cid,{v:2,t:'input',sid:p.sid,
     round:p.lastUi.seq,seq:p.received+1,...action});
  clearTimeout(Hub._toastT);
  document.querySelector('#toast').classList.remove('show');
}"""

play = """id => {
  Hub.startGame(id);
  const g=Hub.game;
  if(id==='buzz'){
    Hub.clearAll(); g.go(); Hub.clearAll();
    for(let i=0;i<3;i++){elapse([223,43,97][i]);input(ps[i],{buzz:1});}
  }
  if(id==='quiz'){
    ps.slice(0,4).forEach(p=>{elapse(500);input(p,{choice:g.correct})});
  }
  if(id==='draw'){
    g.words[0]='kucing';
    input(g.drawer,{choice:0});
    const line=(color,w,...pts)=>input(g.drawer,{d:[['b',...pts[0],color,w],...pts.slice(1).map(pt=>['m',...pt])]});
    const ink='#000000', pink='#e03131';
    line(ink,14,[230,340],[245,110],[391,214],[500,200],[590,215],[760,115],[770,340],
      [810,410],[796,502],[721,569],[590,611],[430,620],[310,590],[220,520],[196,428],[230,340]);
    line(pink,18,[279,252],[278,180],[338,226]);
    line(pink,18,[670,231],[731,187],[729,256]);
    for(let x of [385,617]){
      line(ink,39,[x,350],[x,378]);
      line('#ffffff',10,[x+6,352]);
    }
    line(pink,19,[476,404],[528,404],[500,425],[476,404]);
    line(ink,11,[435,458],[460,478],[488,466],[500,435],[514,468],[543,480],[567,454]);
    for(let d of [-1,1])for(let i of [-1,0,1])line(ink,9,[500+d*155,435+i*26],[500+d*357,430+i*66]);
    ps.filter(p=>p!==g.drawer).slice(0,4).forEach((p,i)=>input(p,{text:['harimau','singa','kucing','musang'][i]}));
  }
  if(id==='impostor')ps.forEach(p=>input(p,{ok:1}));
  if(id==='ghost'||id==='carar'){
    Hub.stopTimer(); g.go();
    ps.forEach((p,i)=>{
      if(id==='ghost'){
        for(const target of g.ghosts.slice(0,1+i%5))input(p,{gid:target.id,hit:1});
      }else{
        input(p,{p:[.4*Math.cos(i),.4*Math.sin(i),i]});
        for(let j=0;j<=i%6;j++)input(p,{star:1});
      }
    });
  }
}"""

finish = """() => {
  const g=Hub.game;
  if(g.id==='quiz')ps.slice(4).forEach(p=>input(p,{choice:(g.correct+1)%4}));
  if(g.id==='impostor'){
    g.vote();
    ps.forEach(p=>input(p,{choice:p===g.impostor?ps.find(x=>x!==p).id:g.impostor.id}));
    input(g.impostor,{choice:g.guessOpts.indexOf(g.word)});
  }
  Hub.endGame();
}"""


def verify(name):
    for width in [1280,1920,3840]:
        tv.set_viewport_size(dict(width=width,height=width*9//16))
        tv.evaluate("document.fonts.ready")
        tv.wait_for_timeout(120)
        issues = tv.evaluate("""() => {
          const rect = document.querySelector('#stage').getBoundingClientRect();
          const list = document.querySelector('#sidebar').getBoundingClientRect();
          const issues = [];
          for(const e of document.querySelectorAll(
            '#stage .q-text,.q-ans>div,.bz-circle,.bz-list,.dr-wrap,canvas,.im-order,.im-votes,.gh-p,.ca-p,.gh-feed,.medallist,.champions,.return,#plist li,#timer,#roundBadge')){
            const r=e.getBoundingClientRect();
            if(!r.width && e.id==='timer') continue;
            const bounds=e.closest('#stage')?rect:e.closest('#sidebar')?list:{top:0,left:0,right:innerWidth,bottom:innerHeight};
            if(!r.width||!r.height||r.left<bounds.left-1||r.right>bounds.right+1||
              r.top<bounds.top-1||r.bottom>bounds.bottom+1)
              issues.push([e.className||e.id,r.toJSON()]);
          }
          return issues;
        }""")
        if issues:
            errors.append((name,width,issues))
        if width==1920 and name!='tie' and os.getenv('UPDATE_CLASSICS'):
            tv.screenshot(path=Path('docs/classics')/(name+'.jpg'),type='jpeg',quality=91,animations='disabled')
    print(name, 'checked')


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=which('chromium') or which('google-chrome'))
    tv = browser.new_page(viewport=dict(width=1280,height=720))
    tv.on('pageerror', lambda e: errors.append(str(e)))
    tv.on('response', lambda r: errors.append(r.url) if r.status>=400 else None)
    tv.goto(f'http://127.0.0.1:{server.server_port}/tv/src/main/assets/tv/index.html')
    tv.evaluate(setup)
    for game in games:
        tv.evaluate(play,game)
        assert tv.evaluate('Hub.phase==="game" && Hub.online().length===8')
        tv.wait_for_timeout(420)
        verify(game)
        tv.evaluate(finish)
        tv.wait_for_selector('.podium')
        assert tv.evaluate('Hub.players.every(p=>p.lastUi.rank===1+Hub.players.filter(q=>q.score>p.score).length)')
        verify(game+'-results')
        tv.keyboard.press('Enter')
        assert tv.evaluate('Hub.phase==="lobby" && !Hub._timer && !Hub._after.size && !Arena.scores.size')
    tv.evaluate('''() => {
       ps.forEach((p,i)=>p.name='W'.repeat(13)+i);
       Hub.startGame('quiz');
       Hub.endGame();
    }''')
    assert tv.locator('.medallist[data-place="1"]').count()==3
    assert tv.locator('#plist li').count()==8
    verify('tie')
    tv.evaluate('Hub.backToLobby()')
    for mode in ['motion','lite']:
        tv.click('nav [data-page=tune]')
        tv.click(f'[data-pref={mode}]')
        for game in games:
            tv.evaluate(play,game)
            assert tv.evaluate('!document.querySelector("#stage").getAnimations({subtree:true}).length')
            tv.evaluate('Hub.backToLobby()')
            assert tv.evaluate('!Hub._timer && !Hub._after.size && !document.querySelector("[data-arena]")')
        tv.click(f'[data-pref={mode}]')
    browser.close()
server.shutdown()
assert not errors, errors
