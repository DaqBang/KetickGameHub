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
            assert '50.0 Hz' in phone.inner_text('.meters')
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
