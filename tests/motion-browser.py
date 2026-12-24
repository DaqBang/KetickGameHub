"""Kotlin synthetic samples -> shipped Smart Controller -> TV v2 gate -> Godot."""
import json
import os
import subprocess
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from shutil import which
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def until(page,expression):
    for _ in range(120):
        if page.evaluate(expression):
            return
        page.wait_for_timeout(60)
    raise AssertionError((expression,errors))


# Replay one authoritative Godot time-trial snapshot without issuing a fresh input revision.
simulation = subprocess.run([os.environ['KETICK_GODOT'],'--path','godot','--headless','--script','res://race_test.gd'],
                            check=True,capture_output=True,text=True,timeout=60)
snapshot = next(line[5:] for line in simulation.stdout.splitlines() if line.startswith('SNAP '))

frames = json.loads(Path("controller/build/motion/trace.json").read_text())
server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}/'
errors = []
capture = os.getenv('UPDATE_MOTION')
with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=which('chromium') or which('google-chrome'))
    context = browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
    tv = context.new_page()
    phone = context.new_page()
    for page in [tv,phone]:
        page.set_default_timeout(8000)
        page.on('pageerror',lambda e:errors.append(str(e)))
    tv.set_viewport_size(dict(width=1280,height=720))
    tv.goto(origin+'tv/src/main/assets/tv/index.html')
    tv.evaluate("""() => {
      window.moves=[];
      HubNative.launchArena=id=>Hub.onEvent({t:'engine',id,status:'active'});
      HubNative.stopArena=()=>{};
      HubNative.moveArena=(id,x,y)=>moves.push([x,y]);
    }""")
    phone.goto(origin+'controller/src/main/assets/ctrl/index.html')
    phone.wait_for_selector('.tv')
    phone.click('[data-settings]')
    phone.click('#openMotion')
    assert phone.is_disabled('#zero')
    phone.click('#exitLab')
    phone.evaluate("""frames=>{
      window.active=false;
      window.silent=false;
      let index=0;
      Object.assign(CtrlNative,{
        capabilities:()=>JSON.stringify({rotation:true,gyro:true,accel:true,gameRotation:true}),
        motionStart:()=>{active=true;index=0;return 'Synthetic · RV'},
        motionStop:()=>{active=false},
        motionCenter:()=>{window.centered=true},
        motionRead:()=>active&&!silent&&index<frames.length?JSON.stringify(frames[index++]):''
      });
    }""",frames)
    phone.click('[data-settings]')
    phone.click('#openMotion')
    phone.wait_for_selector('#zero:enabled')
    for i,name in enumerate(['calibration','settings','diagnostics']):
        phone.click(f'[data-tab="{i}"]')
        if i==0:
            phone.click('#zero')
            assert phone.evaluate("centered")
        phone.wait_for_timeout(140)
        if i==2:
            until(phone,"document.querySelector('.meters').innerText.includes('50.0 Hz')")
        if capture:
            phone.screenshot(path='docs/motion/'+name+'.png')
    for w,h in [(844,390),(390,844)]:
        phone.set_viewport_size(dict(width=w,height=h))
        for i in range(3):
            phone.click(f'[data-tab="{i}"]')
            assert phone.evaluate("document.querySelector('.settings-sheet').scrollWidth<=innerWidth")
    phone.click('#exitLab')
    assert not phone.evaluate('active')
    phone.fill('#nm','Mia')
    phone.fill('#pin','123456')
    phone.click('.tv')
    phone.wait_for_selector('.tabs')
    tv.evaluate("Hub.launchDemo()")
    phone.click('.tilt')
    until(tv,"moves.some(([x])=>x>50)")
    phone.evaluate("window.silent=true")
    until(phone,'!active')
    until(tv,"moves.at(-1).every(v=>v===0)")
    moves = tv.evaluate('moves')
    phone.evaluate("window.silent=false")
    phone.click('.tilt')
    phone.evaluate('controllerPause(true);controllerPause(false)')
    assert not phone.evaluate('active')
    phone.click('.tilt')
    tv.evaluate("Hub.backToLobby()")
    phone.wait_for_selector('.tabs')
    assert not phone.evaluate('active')
    tv.evaluate("""() => {
        window.drives=[];
        HubNative.launchKart=HubNative.launchArena;
        HubNative.driveKart=(id,slot,x,pedal)=>drives.push([slot,x,pedal]);
        HubNative.hardwareReport=()=>JSON.stringify({ready:true,ultra:true,summary:'Ultra Lite'});
        Lobby.go(Hub,'library');
    }""")
    tv.click('[data-id=kart3d]')
    tv.click('#launch')
    phone.wait_for_selector('.kartpad')
    tv.evaluate("data=>Hub.onEvent({t:'race',id:Demo.generation,data})",snapshot)
    until(phone,"document.querySelector('#kState').textContent==='RACE'")
    for w,h in [(390,844),(844,390)]:
        phone.set_viewport_size(dict(width=w,height=h))
        phone.wait_for_timeout(150)
        assert phone.evaluate("""[...document.querySelectorAll('.wheel,.gas,.brake,.kartbar,.ktilt')].every(e=>{
          const b=e.getBoundingClientRect();return b.width && b.top>=0 && b.bottom<=innerHeight+1 && b.right<=innerWidth+1 && b.left>=-1})""")
        if os.getenv('UPDATE_KART'):
            phone.screenshot(path=f'docs/kart/controller-{w}.png')
    phone.click('.ktilt')
    phone.locator('.gas').dispatch_event('pointerdown',dict(pointerId=9))
    until(tv,'drives.some(([i,x,p])=>i===0&&x>40&&p===1)')
    phone.locator('.brake').dispatch_event('pointerdown',dict(pointerId=10))
    until(tv,'drives.at(-1)[2]===-1')
    phone.evaluate("window.dispatchEvent(new Event('blur'))")
    until(tv,'drives.at(-1)[2]===0 && drives.at(-1)[1]===0')
    assert phone.evaluate('!active && !Touch.active.size')
    wheel = phone.locator('.wheel').bounding_box()
    phone.mouse.move(wheel['x']+wheel['width']*.15,wheel['y']+wheel['height']*.5)
    phone.mouse.down()
    until(tv,'drives.at(-1)[1]<-35')
    phone.mouse.up()
    until(tv,'drives.at(-1)[1]===0')
    tv.evaluate('Hub.backToLobby()')
    phone.wait_for_selector('.tabs')
    assert phone.evaluate('!KartPad.receive && !S.cleanup')
    for game in ['bowl3d','hunt3d']:
        tv.evaluate("""() => {
            window.actions=[];
            HubNative.playAction=(id,slot,v)=>actions.push([slot,v]);
            HubNative.hardwareReport=()=>JSON.stringify({ready:true,ultra:true,summary:'Ultra Lite'});
            Lobby.go(Hub,'library');
        }""")
        assert tv.evaluate("""[...document.querySelectorAll('.shelf .rail button')].every(e=>{
            const b=e.getBoundingClientRect();return b.width && b.left>=0 && b.right<=innerWidth && b.bottom<=innerHeight})""")
        tv.click('[data-id='+game+']')
        tv.click('#launch')
        phone.wait_for_selector('.surface')
        def state(epoch):
            tv.evaluate("""([game,epoch])=>Hub.onEvent({t:'race',id:Demo.generation,data:JSON.stringify(
                {rows:[[0,1,0,epoch,30,game==='bowl3d'?0:6]],done:false,count:0})})""",[game,epoch])
        state(1)
        until(phone,"document.querySelector('#clubStatus').textContent!=='SYNC'")
        for w,h in [(390,844),(844,390)]:
            phone.set_viewport_size(dict(width=w,height=h))
            phone.wait_for_timeout(180)
            assert phone.evaluate("""[...document.querySelectorAll('.surface,.clubtools,.fire,.sensor,.kartbar')].every(e=>{
                const b=e.getBoundingClientRect();return b.width && b.top>=0 && b.bottom<=innerHeight+1 && b.right<=innerWidth+1 && b.left>=-1})""")
            if os.getenv('UPDATE_CLUB'):
                phone.screenshot(path=f'docs/club/{game}-{w}.png')
        pad=phone.locator('.surface')
        rect=pad.bounding_box()
        x=rect['x']+rect['width']*.5
        y=rect['y']+rect['height']*.8
        if game=='bowl3d':
            phone.mouse.move(x,y)
            phone.mouse.down()
            phone.mouse.move(x+15,rect['y']+10)
            phone.evaluate("window.dispatchEvent(new Event('blur'))")
            phone.mouse.up()
            assert not tv.evaluate('actions.some(a=>a[1]&65536)')
            phone.mouse.move(x,y)
            phone.mouse.down()
            phone.mouse.move(x+10,rect['y']+12,steps=3)
            phone.mouse.up()
            until(tv,'actions.some(a=>a[1]&65536)')
            state(2)
            phone.wait_for_timeout(300)
            phone.evaluate("""()=>{
                let t=0;
                CtrlNative.motionRead=()=>JSON.stringify({at:++t,age:0,hz:50,q:[1,0,0,0],x:.3,y:.8,swings:t>3?1:0})
            }""")
            phone.click('.sensor')
            until(tv,'actions.some(a=>(a[1]>>17)===2 && (a[1]&65536))')
            assert not phone.evaluate('active')
        else:
            phone.click('.sensor')
            until(tv,'actions.some(a=>(a[1]&255)===180)')
            phone.click('.sensor')
            phone.mouse.click(x+40,y)
            phone.click('.fire')
            until(tv,'actions.some(a=>(a[1]&65536) && (a[1]&255)>120)')
        tv.evaluate("Hub.backToLobby()")
        phone.wait_for_selector('.tabs')
        assert phone.evaluate('!ClubPad.receive && !S.cleanup && !active')
    assert not errors, errors
    browser.close()
server.shutdown()

# Use the same integer representation as Android StickSample, without Binder.
pack = lambda x,y: (x+100)*256+y+100
right = max(pack(*v) for v in moves)
args = [os.environ['KETICK_GODOT'],'--path','godot']
check = subprocess.run(args+['--headless','--script','res://verify.gd','--',str(right),str(pack(*moves[-1]))],
                       timeout=30,check=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
assert 'PASS Smart Controller movement' in check.stdout and 'ERROR' not in check.stdout, check.stdout
print('PASS synthetic tilt, stale neutral, pause, cleanup, motion settings and Godot replay')
if capture:
    subprocess.run(args+['--audio-driver','Dummy','--script','res://capture.gd','--',
                          str(Path('docs/motion/arena.png').resolve()),str(right)],check=True,timeout=35)
