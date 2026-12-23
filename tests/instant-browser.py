"""Called from JoinTest with the two bound JVM servers and the actual ZXing matrix."""
import json
import os
import sys
from contextlib import ExitStack
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from queue import SimpleQueue
from shutil import which
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from websockets.sync.client import connect
from websockets.exceptions import InvalidHandshake, ConnectionClosed

origin, port, matrix = sys.argv[1:]
ip = urlsplit(origin).hostname
ws = f'ws://{ip}:{port}'
queue = SimpleQueue()
errors = []


def receive():
    for line in sys.stdin:
        kind, cid, *message = line.rstrip().split(' ', 2)
        queue.put(dict(t=kind, cid=int(cid), data=message[0] if message else ''))


def transfer(outgoing):
    for command in outgoing:
        print(*command, flush=True)
    batch = []
    while not queue.empty():
        batch.append(queue.get())
    return batch


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def until(page, condition):
    for _ in range(200):
        if page.evaluate(condition):
            return
        page.wait_for_timeout(50)
    raise AssertionError((condition, errors))


def capture(page, name):
    if os.getenv('UPDATE_JOIN'):
        page.wait_for_timeout(250)
        page.screenshot(path=f'../docs/join/{name}.jpg', type='jpeg', quality=92)


def phone(engine, name):
    page = engine.new_page(viewport=dict(width=390,height=844),has_touch=True)
    page.set_default_timeout(10000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    result = page.goto(origin)
    assert result.ok, (result.status,errors)
    assert not errors,errors
    assert page.evaluate('!window.HubNative && !window.CtrlNative && !isSecureContext')
    page.fill('#nm', name)
    return page


def pair(page, pin='123456'):
    page.fill('#pin',pin)
    page.tap('#joinTv')


def launch(host, game, selector):
    host.tap(f'[data-id="{game}"]')
    host.tap('.spotlight button')
    host.wait_for_selector(selector)


Thread(target=receive,daemon=True).start()
for route, source in [('/',origin),('/join',None),('/join','http://foreign.invalid')]:
    try:
        with connect(ws+route,origin=source,proxy=None):
            raise AssertionError('unexpected handshake')
    except InvalidHandshake:
        pass

# Exercise the server limits before pairing, without forwarding rejected frames to the TV.
for payload, code in [(b"binary",1003),("a"*32769,1009)]:
    with connect(ws+'/join',origin=origin,proxy=None) as client:
        client.send(payload)
        try:
            client.recv(timeout=5)
            raise AssertionError('unexpected response')
        except ConnectionClosed as closed:
            assert closed.rcvd and closed.rcvd.code == code, closed

# Only the test TV page runs on loopback. Phones load all content from JoinServer.
server = ThreadingHTTPServer(('127.0.0.1',0), Handler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as driver, ExitStack() as stack:
    chrome = driver.chromium.launch(env={**os.environ,'no_proxy':ip+',127.0.0.1','NO_PROXY':ip+',127.0.0.1'},executable_path=which('chromium') or which('google-chrome'))
    tv = chrome.new_page(viewport=dict(width=1600,height=900))
    tv.on('pageerror',lambda error: errors.append(str(error)))
    tv.expose_function('exchange',transfer)
    info = dict(ip=ip,port=int(port),name='Ketick TV',pairingCode='123456',joinUrl=origin,qr=matrix)
    tv.add_init_script("""const events=[];
        window.HubNative = {
          info:()=>JSON.stringify(%s),
          randomToken:()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''),
          send:(id,m)=>events.push(['send',id,m]), kick:id=>events.push(['kick',id]),
          confirmPairing:id=>events.push(['confirm',id])
        };
        async function poll(){
          if(window.onHubEvent) for(const event of await exchange(events.splice(0))) window.onHubEvent(event);
          setTimeout(poll,16);
        }
        poll();""" % json.dumps(info))
    tv.goto(f'http://127.0.0.1:{server.server_port}/src/main/assets/tv/index.html')
    for w,h in [(1280,720),(1920,1080),(3840,2160),(1600,900)]:
        tv.set_viewport_size(dict(width=w,height=h))
        tv.evaluate('async () => {await new Promise(requestAnimationFrame);await Promise.all(document.getAnimations().map(a=>a.finished))}')
        tv.wait_for_selector('#instant canvas')
        tv.evaluate("document.fonts.ready")
        assert tv.evaluate("""()=>{const rect=s=>document.querySelector(s).getBoundingClientRect();
          return rect('nav').bottom<=rect('#instant').top && rect('#instant').bottom<=rect('footer').top}""")
    assert tv.locator('#address small').inner_text()==origin
    capture(tv,'home')
    host = phone(chrome,'Azlan')
    capture(host,'pairing')
    pair(host,'234567')
    host.wait_for_selector('#err:not(:empty)')
    assert 'PIN' in host.inner_text('#err')
    pair(host)
    host.wait_for_selector('.tabs')
    webkit = driver.webkit.launch() if os.getenv('KETICK_WEBKIT') else None
    players = [host]
    for name in ['Mia','Rafi']:
        guest = phone(webkit or chrome,name)
        pair(guest)
        guest.wait_for_selector('#me')
        players.append(guest)
    until(tv,'Hub.online().length===3')
    tv.click('nav [data-page=team]')
    tv.wait_for_selector('#instant canvas')
    tv.evaluate("document.fonts.ready")
    tv.wait_for_selector('#toast.show',state='hidden')
    capture(tv,'party')
    # Five originless native protocol clients fill the same eight seats.
    native = []
    for name in ['Ana','Kai','Luna','Zara','Nina']:
        client = stack.enter_context(connect(ws+'/',proxy=None,max_queue=128))
        client.send(json.dumps(dict(t='hello',v=2,name=name,emoji='🐼',pin='123456',deviceId=name)))
        native.append(client)
    until(tv,'Hub.online().length===8')
    tv.wait_for_selector('#toast.show',state='hidden')
    capture(tv,'full')
    ninth = phone(chrome,'Siti')
    pair(ninth)
    ninth.wait_for_selector('#err:not(:empty)')
    assert 'penuh' in ninth.inner_text('#err')
    capture(ninth,'rejected')
    assert tv.evaluate('Hub.online().length===8')
    # Real WebSocket and browser touch through the v2 gate, with the Android sink instrumented.
    tv.evaluate("""() => {
        window.samples=[];
        HubNative.launchArena=id=>Hub.onEvent({t:'engine',id,status:'active'});
        HubNative.stopArena=()=>{};
        HubNative.moveArena=(id,x,y)=>samples.push([x,y]);
        Hub.launchDemo();
    }""")
    assert not host.evaluate("Motion.browserAvailable()")
    stick = host.locator('.pilot .stick')
    stick.wait_for()
    rect = stick.bounding_box()
    host.touchscreen.tap(rect['x']+rect['width']*0.8,rect['y']+rect['height']*0.5)
    until(tv,'samples.some(([x])=>x>30) && samples.at(-1)[0]===0')
    for x,y in tv.evaluate("samples"):
        print("stick",x,y,flush=True)
    assert tv.evaluate("Hub.online().length===8")
    tv.evaluate('Hub.backToLobby()')
    host.wait_for_selector('.tabs')
    # Three browser drivers share the grid with five native protocol clients.
    tv.evaluate("""() => {
        window.drives=[];
        HubNative.launchKart=HubNative.launchArena;
        HubNative.driveKart=(id,slot,x,pedal)=>drives.push([slot,x,pedal]);
        Hub.launchKart();
    }""")
    for index,driver_phone in enumerate(players):
        driver_phone.wait_for_selector('.gas')
        assert driver_phone.evaluate('S.ui.slot')==index
        driver_phone.locator('.gas').dispatch_event('pointerdown', dict(pointerId=13,pointerType='touch'))
    until(tv,'new Set(drives.filter(v=>v[2]===1).map(v=>v[0])).size===3')
    # Consume the native clients' lobby/UI frames before closing. Otherwise a
    # full receive queue blocks close() and stalls the Playwright heartbeat pump.
    for slot,client in enumerate(native,3):
        sid = None
        while True:
            packet = json.loads(client.recv(timeout=3))
            if packet['t']=='paired':
                sid = packet['sid']
            if packet.get('screen')=='kart':
                break
        assert sid and packet['slot']==slot
        client.send(json.dumps(dict(t='input',v=2,sid=sid,seq=1,round=packet['seq'],
                                    drive=[slot,1,tv.evaluate('Demo.now()')])))
    until(tv,'new Set(drives.filter(v=>v[2]===1).map(v=>v[0])).size===8')
    for driver_phone in players:
        driver_phone.locator('.gas').dispatch_event('pointercancel', dict(pointerId=13))
    until(tv,'[0,1,2].every(i=>drives.filter(v=>v[0]===i).at(-1)[2]===0)')
    tv.evaluate('Hub.backToLobby()')
    host.wait_for_selector('.tabs')
    # Use the JVM WebSocket server with a simulated Godot turn and wave.
    for game in ('bowl3d','hunt3d'):
        tv.evaluate("""game=>{
          window.edges=[];
          HubNative.playAction=(id,i,v)=>{if (v&65536) edges.push(i)};
          Hub.launchClub(game);
          const rows=Hub.online().map(()=>[0,1,2,1,30,game==='bowl3d'?0:8]);
          Hub.onEvent({t:'race',id:Demo.generation,data:JSON.stringify({rows,count:0,done:false})});
        }""",game)
        guest.wait_for_selector('.surface:not(.locked)')
        assert guest.is_hidden('.sensor')
        if game=='bowl3d':
            guest.locator('.swipe').evaluate("""el=>{
              for (const [type,y] of [['pointerdown',350],['pointermove',90],['pointerup',90]])
                el.dispatchEvent(new PointerEvent(type,{pointerId:17,clientX:125,clientY:y}));
            }""")
        else:
            guest.tap('.huntpad')
            guest.tap('.fire')
        until(tv,'edges.length===1 && edges[0]===2')
        tv.evaluate('Hub.backToLobby()')
        host.wait_for_selector('.tabs')
    for client in native:
        client.close()
    until(tv,'Hub.online().length===3')
    launch(host,'quiz','.choice')
    tv.evaluate('Hub.stopTimer()')
    guest.wait_for_selector('.choice')
    guest.tap('.choice',strict=False)
    until(tv,'Hub.game.answers.size===1')
    capture(host,'quiz')
    host.evaluate("""window.previous=S.sid;
        window.setTimeoutOriginal=setTimeout;
        window.setTimeout=(f,ms,...rest)=>setTimeoutOriginal(f,ms>=600&&ms<850?3000:ms,...rest);
        controllerIO.disconnect()""")
    host.wait_for_selector('.link-state')
    capture(host,'reconnect')
    host.wait_for_selector('.choice')
    assert host.evaluate('S.sid && S.sid!==previous && S.ui.game==="quiz"')
    host.evaluate("""window.setTimeout=setTimeoutOriginal;
      controllerIO.send(JSON.stringify({t:'input',v:2,sid:previous,seq:888,round:S.ui.seq,choice:1}))""")
    host.wait_for_timeout(180)
    assert tv.evaluate('Hub.game.answers.size===1')
    host.tap('.choice',strict=False)
    until(tv,'Hub.game.answers.size===2')
    tv.evaluate('Hub.backToLobby()')
    until(tv,'Hub.phase==="lobby"')
    # The next online player is now the host.
    leader = next(p for p in players if p.evaluate('S.you.isHost'))
    launch(leader,'buzz','.buzzer')
    tv.evaluate('Hub.clearAll();Hub.game.go();Hub.clearAll()')
    until(guest,"S.ui.label==='TEKAN!'")
    guest.tap('.buzzer')
    until(tv,'Hub.game.presses.length===1')
    tv.evaluate('Hub.backToLobby()')
    launch(leader,'impostor','#hold')
    tv.evaluate('Hub.game.talk(); Hub.game.vote()')
    guest.tap('.choice',strict=False)
    until(tv,'Hub.game.votes.size===1')
    tv.evaluate('Hub.backToLobby()')
    leader.tap('[data-id=draw]')
    leader.tap('.spotlight button')
    until(tv,"Hub.game?.id==='draw'")
    draw_sid = tv.evaluate('Hub.game.drawer.sid')
    drawer = next(p for p in players if p.evaluate('sid=>S.sid===sid', draw_sid))
    drawer.tap('.choice',strict=False)
    drawer.wait_for_selector('#pad')
    drawer.set_viewport_size(dict(width=844,height=390))
    drawer.tap('#pad')
    until(tv,'!!Hub.game.last')
    capture(drawer,'draw')
    tv.evaluate('Hub.backToLobby()')
    for game,key in [('ghost','ar'),('carar','carar')]:
        launch(leader, game, '.recenter')
        tv.evaluate('Hub.stopTimer()')
        assert guest.evaluate('Smart.manual')
        guest.wait_for_selector('.recenter')
        assert guest.evaluate(f'!S.{key}.stream && !S.{key}.gyro')
        assert 'Sentuhan' in guest.inner_text('.ar-msg')
        tv.evaluate('Hub.game.go()')
        until(guest, "S.ui.phase==='go'")
        if game == 'ghost':
            guest.tap('.ar .orb')
            assert guest.evaluate('S.ar.lastShot>0')
        else:
            guest.locator('.cr-btn').first.dispatch_event('pointerdown',dict(pointerId=7))
            assert guest.evaluate('S.carar.turn.size===1')
            guest.locator('.cr-btn').first.dispatch_event('pointercancel',dict(pointerId=7))
            assert guest.evaluate('S.carar.turn.size===0')
        assert guest.evaluate('document.body.scrollWidth<=innerWidth')
        tv.evaluate('Hub.backToLobby()')
    assert not errors, errors
    if webkit:
        webkit.close()
    chrome.close()
server.shutdown()
