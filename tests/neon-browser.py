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


def capture(tab, name):
    if 'NEON_SHOTS' in os.environ:
        tab.wait_for_timeout(400)
        tab.screenshot(path=Path(os.environ['NEON_SHOTS']) / (name + '.jpg'),
                       type='jpeg', quality=92, full_page=True)


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=which('chromium') or which('google-chrome'))
    context = browser.new_context()
    tv = page('tv/src/main/assets/tv/index.html', 1600, 900)
    press = tv.keyboard.press
    tv.wait_for_selector('.picked[data-id="buzz"]')
    assert tv.locator('.pin strong').inner_text() == '123456'
    capture(tv, 'tv')
    for width,height in [(960,720),(1280,720),(1920,1080)]:
        tv.set_viewport_size(dict(width=width,height=height))
        assert tv.locator('.rail img').evaluate_all(
            '(els)=>els.length===6 && els.every(x=>x.naturalWidth===768 && x.getBoundingClientRect().bottom<innerHeight)')
    press('ArrowRight')
    assert tv.locator('.picked').get_attribute('data-id') == 'draw'
    press('ArrowUp')
    press('Enter')
    assert '2 pemain' in tv.locator('#toast').inner_text()
    press('ArrowLeft')
    press('ArrowDown')
    press('ArrowDown')
    press('ArrowDown')
    press('Enter')
    for key in ['mute','motion','lite']:
        press('Enter')
        assert tv.locator(f'[data-pref="{key}"]').get_attribute('aria-pressed') == 'true'
        press('ArrowDown')
    tv.reload()
    assert tv.locator('html').evaluate("e=>e.matches('.n-motion.n-mute.n-lite')")
    tv.evaluate('localStorage.clear()')
    tv.reload()
    phone = page('controller/src/main/assets/ctrl/index.html', 390, 844)
    phone.wait_for_selector('.tv')
    phone.click('[data-e="😎"]')
    phone.fill('#nm','Azlan')
    capture(phone, 'pairing')
    phone.fill('#pin','123456')
    phone.click('.tv')
    phone.wait_for_selector('.tabs')
    assert phone.locator('.tabs button').count() == 6
    capture(phone, 'host')
    tv.click('nav [data-page="team"]')
    assert 'Azlan' in tv.locator('#roster').inner_text()
    for name, emoji in zip(['Mia','Zara','Rafi','Aiman','Luna','Danial','Nina'], '🐼🐱🐯🤖🦄🦊🐸'):
        guest = page('controller/src/main/assets/ctrl/index.html', 360, 740)
        guest.fill('#nm', name)
        guest.click(f'[data-e="{emoji}"]')
        guest.fill('#pin', '123456')
        guest.click('.tv')
        guest.wait_for_selector('#me')
    tv.wait_for_function("document.querySelectorAll('#roster .n-panel').length === 8")
    tv.wait_for_selector('#toast.show', state='hidden')
    capture(tv, 'players')
    assert tv.locator('#roster small').inner_text().strip() == 'HOST'
    assert tv.locator('#playerCount').inner_text() == '8 / 8 controllers'
    from launcher import check_launcher
    check_launcher(tv)
    phone.click('[data-id="buzz"]')
    phone.click('.spotlight button')
    phone.wait_for_selector('.buzzer')
    assert tv.evaluate('Hub.game.id') == 'buzz'
    assert tv.evaluate('window.hubBack()')
    phone.wait_for_selector('.tabs')
    assert tv.evaluate("document.activeElement.dataset.key") == 'play'
    guest.click('#bQuit')
    tv.wait_for_function("document.querySelector('#playerCount').textContent === '7 / 8 controllers'")
    assert tv.locator('#roster .vacant').count() == 1
    studio = page('showcase/', 1280, 850)
    studio.click('[data-id="draw"]')
    assert studio.locator('h1').inner_text() == 'Ketick Draw'
    studio.keyboard.press('ArrowLeft')
    assert studio.locator('h1').inner_text() == 'Ketick Rush'
    capture(studio, 'showcase')
    assert not errors, errors
    browser.close()
server.shutdown()
print('Neon PASS: covers, D-pad, preferences, PIN pairing, host launch, back and studio')
