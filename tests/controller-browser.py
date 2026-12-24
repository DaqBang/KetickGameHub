"""Run from repository root with Python Playwright and local Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
import os


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
errors = []


def page(path, width, height):
    tab = context.new_page()
    tab.set_default_timeout(12000)
    tab.set_viewport_size(dict(width=width, height=height))
    tab.on("pageerror", lambda error: errors.append(str(error)))
    tab.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    tab.goto(f'http://127.0.0.1:{server.server_port}/{path}')
    tab.evaluate('document.fonts.ready')
    return tab


def until(tab,expression):
    for _ in range(120):
        if tab.evaluate(expression):
            return
        tab.wait_for_timeout(75)
    raise AssertionError((expression,errors))


def check(tab, name):
    for w,h in [(390,844),(844,390)]:
        tab.set_viewport_size(dict(width=w,height=h))
        tab.wait_for_timeout(100)
        overflow = tab.evaluate("""() => [...document.querySelectorAll(
            '#app,#ui,.settings-sheet,button,input,canvas,.stick,.hold')]
            .filter(e=>e.offsetWidth && (e.scrollWidth>e.clientWidth+2 ||
                e.getBoundingClientRect().right>innerWidth+1 ||
                e.getBoundingClientRect().left < -1)).map(e=>e.id||e.className)""")
        assert not overflow, (name,w,overflow)
        if 'UPDATE_CONTROLLER' in os.environ:
            tab.screenshot(path=Path('docs/controller') / f'{name}-{w}.jpg',
                           type='jpeg', quality=91, full_page=True)
    print(name, 'OK')


def down(tab, selector, pointer):
    tab.locator(selector).dispatch_event('pointerdown', dict(pointerId=pointer, pointerType='touch'))


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=which('chromium') or which('google-chrome'))
    context = browser.new_context()
    tv = page('tv/src/main/assets/tv/index.html',1280,720)
    phones = []
    for name in ['Azlan','Mia','Luna']:
        phone = page('controller/src/main/assets/ctrl/index.html',390,844)
        phone.wait_for_selector('.tv')
        phone.fill('#nm', name)
        if not phones:
            check(phone,'pairing')
            phone.click('[data-settings]')
            check(phone,'settings')
            assert phone.is_disabled('#haptic')
            phone.click('#closePrefs')
        phone.fill('#pin','123456')
        phone.click('.tv')
        phone.wait_for_selector('#me')
        phones.append(phone)
    host = phones[0]
    until(host, 'S.rtt !== null && S.ui.screen==="menu"')
    check(host,'host')
    host.click('.orb[aria-label=Seterusnya]')
    assert host.get_attribute('[aria-pressed=true]','data-id') == 'draw'
    for game, selector in [('quiz','.choice'),('buzz','.buzzer'),('draw','#pad'),
                           ('impostor','#hold'),('ghost','.ar .orb'),('carar','.cr-btn')]:
        host.click(f'[data-id="{game}"]')
        host.click('.spotlight button')
        until(tv, f"Hub.game?.id==='{game}'")
        phone = host
        if game == 'draw':
            phone = phones[tv.evaluate('Hub.players.indexOf(Hub.game.drawer)')]
            phone.locator('.choice').first.click()
        if game in ['buzz','ghost','carar']:
            tv.evaluate('Hub.clearAll(); Hub.game.go(); if (Hub.game.id==="buzz") Hub.clearAll()')
            until(phone, "S.ui.phase==='go' || S.ui.label==='TEKAN!'")
        phone.wait_for_selector(selector)
        check(phone, game)
        if game == 'quiz':
            phone.evaluate("window.oldAnswer=document.querySelector('.choice')")
            phone.locator('.choice').first.click()
            until(tv, 'Hub.game.answers.size===1')
        if game == 'buzz':
            assert phone.evaluate("()=>{const n=S.seq; oldAnswer.click(); return n===S.seq}")
            down(phone,'.buzzer',4)
            until(tv, 'Hub.game.presses.length===1')
        if game == 'draw':
            down(phone,'#pad',3)
            down(phone,'#pad',4)
            assert phone.evaluate('Touch.active.size===1')
            phone.evaluate('window.dispatchEvent(new Event("blur"))')
            assert phone.evaluate('!Touch.active.size')
        if game == 'impostor':
            down(phone,'#hold',5)
            assert phone.is_visible('#hold.on')
            phone.evaluate('controllerPause(true)')
            assert not phone.is_visible('#hold.on')
            phone.evaluate('controllerPause(false)')
            tv.evaluate('Hub.game.talk(); Hub.game.vote()')
            phone.wait_for_selector('.choice')
            check(phone,'vote')
        if game == 'ghost':
            phone.evaluate('S.ar.onOri({alpha:15,beta:80,gamma:0})')
            phone.click('.recenter')
            assert phone.evaluate('S.ar.gyro && Math.abs(S.ar.view().pitch)<0.001')
            phone.evaluate('S.ar.lastMotion-=3000')
            until(phone, '!S.ar.gyro')
        if game == 'carar':
            for event in ['blur','disconnect']:
                down(phone,'.cr-btn[data-d="-1"]',1)
                down(phone,'.cr-btn[data-d="1"]',2)
                assert phone.evaluate('S.carar.turn.size===2')
                if event=='blur':
                    phone.evaluate('window.dispatchEvent(new Event("blur"))')
                    assert phone.evaluate('!S.carar.turn.size')
                else:
                    phone.evaluate('window.oldRace=S.carar; window.retry=CtrlNative.connect; CtrlNative.connect=()=>{window.pendingRetry=true}; CtrlNative.disconnect()')
                    phone.wait_for_selector('.link-state')
                    assert phone.evaluate('!oldRace.turn.size && !S.sid && !Touch.active.size')
                    check(phone,'reconnect')
                    assert phone.is_visible('.link-state')
                    phone.evaluate('CtrlNative.connect=retry; if(window.pendingRetry) retry()')
                    until(phone, "S.sid && S.ui && S.view==='game'")
                    until(phone,'S.carar && S.carar!==oldRace && !S.carar.turn.size && !Touch.active.size')
        tv.evaluate('Hub.endGame()')
        phone.wait_for_selector('.finish')
        assert phone.evaluate('!S.ar && !S.carar && !S.cleanup && !Touch.active.size')
        check(phone,game+'-result')
        tv.evaluate('Hub.backToLobby()')
        host.wait_for_selector('#ui[data-screen=menu],#ui[data-screen=wait]')
    tv.evaluate("""() => {
        window.moves=[];
        HubNative.launchArena=id=>Hub.onEvent({t:'engine',id,status:'active'});
        HubNative.stopArena=()=>{};
        HubNative.moveArena=(id,x,y)=>moves.push([x,y]);
        Lobby.go(Hub,'tune');
    }""")
    tv.click('[data-key=arena]')
    pilot = next(p for p in phones if p.evaluate("S.you.isHost"))
    pilot.wait_for_selector('.pilot .stick')
    check(pilot,'pilot')
    box = pilot.locator('.pilot .stick').bounding_box()
    pilot.mouse.move(box['x']+box['width']*.85,box['y']+box['height']*.5)
    pilot.mouse.down()
    until(tv,'moves.some(([x])=>x>40)')
    pilot.mouse.up()
    until(tv,'moves.at(-1).every(v=>v===0)')
    tv.evaluate('Hub.backToLobby()')
    pilot.wait_for_selector('.tabs')
    assert pilot.evaluate('!S.cleanup && !Touch.active.size')
    assert not errors, errors
    browser.close()
server.shutdown()
