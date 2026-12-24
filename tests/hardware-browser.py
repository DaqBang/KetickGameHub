"""A synthetic Android bridge. No attached TV or hardware measurements."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=which('chromium') or which('google-chrome'))
    tv = browser.new_page()
    errors = []
    tv.on('pageerror',lambda e:errors.append(str(e)))
    tv.goto(f'http://127.0.0.1:{server.server_port}/tv/src/main/assets/tv/index.html')
    tv.evaluate("""()=>{
        window.report={ready:false,ultra:true,preferUltra:false,summary:'Insufficient free memory for 3D. Close other apps and retry.',rows:{
          'Manufacturer / model':'SIMULATED TV · Test fixture',
          'Android':'11 · API 30','CPU architecture':'armv7l','Supported ABIs':'armeabi-v7a, armeabi',
          'RAM · total / available':'1024 / 256 MiB','Low RAM / pressure':'true / false',
          'Pressure / launch minimum':'128 / 320 MiB','Declared OpenGL ES':'3.0',
          'EGL context / GLES':'OpenGL ES 3.0 · simulated driver','GPU vendor':'Simulation',
          'GPU renderer':'Simulated renderer','Godot assets':'All present','Native libraries':'Both present',
          'Engine startup':'Failed · MEMORY','Last failure':'Insufficient free memory for 3D. Close other apps and retry.'
        }};
        HubNative.hardwareReport=()=>JSON.stringify(report);
        HubNative.preferUltra=on=>report.preferUltra=on;
        HubNative.probeGraphics=()=>{report.ready=true;report.summary='Ultra Lite'};
        HubNative.launchArena=()=>{};
    }""")
    tv.click('nav [data-page=library]')
    assert tv.locator('.future').count()==3
    tv.click('[data-id=kart3d]')
    assert 'Insufficient' in tv.inner_text('.synopsis')
    tv.click('#launch')
    assert tv.evaluate('Hub.phase')=='lobby'
    tv.click('nav [data-page=tune]')
    tv.click('[data-page=hardware]')
    assert not tv.locator('.pin').is_visible()
    assert tv.locator('.health dd').count()==15
    for w,h in [(1280,720),(1920,1080),(3840,2160)]:
        tv.set_viewport_size(dict(width=w,height=h))
        tv.evaluate('document.fonts.ready')
        tv.evaluate('async()=>{await new Promise(requestAnimationFrame);await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))}')
        overflow=tv.evaluate("""[...document.querySelectorAll('.health button,dt,dd')].filter(e=>{
          const r=e.getBoundingClientRect();return !(r.left>0 && r.right<=innerWidth && r.bottom<innerHeight*.82 && e.scrollWidth<=e.clientWidth+1)}).map(e=>[e.innerText,e.getBoundingClientRect().toJSON()])""")
        assert not overflow,(w,h,overflow)
        if w==1920 and os.environ.get('UPDATE_HARDWARE'):
            tv.screenshot(path='docs/launcher/diagnostics-simulation.jpg',quality=92)
    tv.click('[data-key=ultra]')
    assert tv.evaluate('report.preferUltra')
    assert 'Insufficient' in tv.inner_text('.health-summary')
    tv.click('[data-key=refresh]')
    tv.click('nav [data-page=library]')
    assert tv.locator('.future .ok').all_text_contents()==['Ultra Lite']*3
    tv.click('nav [data-page=team]')
    assert not tv.locator('[data-key=arena], [data-key=kart], [data-key=bowl3d], [data-key=hunt3d]').count()
    assert not errors,errors
    browser.close()
server.shutdown()
print('PASS simulated hardware report, safe launch refusal, Ultra Lite and library')
