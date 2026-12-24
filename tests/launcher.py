"""Real controller tabs are already paired by neon-browser.py."""
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
import os


def check_launcher(tv):
    press = tv.keyboard.press
    tv.bring_to_front()
    tv.mouse.move(1, 1)

    def focus(key):
        actual = tv.evaluate('document.activeElement.dataset.key')
        assert key == actual, (key, actual)

    def screen(name):
        assert tv.locator('.console').get_attribute('data-screen') == name

    def check_size(name):
        tv.evaluate("async () => Promise.all(Array.from(document.images, image => image.decode()))")
        tv.evaluate("document.fonts.ready")
        # Focus and carousel transitions can start late on throttled browser tabs.
        tv.evaluate('''async () => {
          await new Promise(requestAnimationFrame);
          await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})));
        }''')
        failures = tv.evaluate("""() => {
          const issues = [];
          for (const e of document.querySelectorAll('.console button, .dock, .slot, .synopsis, .preferences, .preview, .content, .party-bar')) {
            const r = e.getBoundingClientRect();
            if (r.width < 1 || r.height < 1 || r.left < -1 || r.top < -1 ||
                r.right > innerWidth+1 || r.bottom > innerHeight+1 ||
                (e.matches('button,.dock,.slot,.preview') &&
                  (e.scrollWidth > e.clientWidth+2 || e.scrollHeight > e.clientHeight+2)))
              issues.push([e.className, r.toJSON(), e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]);
            if (e.matches('button') && !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
              issues.push(['covered', e.dataset.key]);
          }
          return issues;
        }""")
        assert not failures, (name, tv.viewport_size, failures)

    def snapshot(name):
        updating = os.environ.get('UPDATE_LAUNCHER') == '1'
        sizes = [(1920,1080)] if updating else [(1280,720), (1920,1080), (3840,2160)]
        for width, height in sizes:
            tv.set_viewport_size(dict(width=width,height=height))
            check_size(name)
            image = Image.open(BytesIO(tv.screenshot(timeout=45000, animations='disabled'))).convert('RGB')
            assert image.size == (width,height)
            reference = Path('docs/launcher') / (name + '.jpg')
            if updating:
                reference.parent.mkdir(exist_ok=True)
                image.save(reference, quality=93)
            else:
                # Compare a low-pass rendering to tolerate platform font rasterization.
                expected = Image.open(reference).convert('RGB')
                delta = ImageChops.difference(image.resize((160,90)), expected.resize((160,90)))
                error = sum(ImageStat.Stat(delta).mean) / 3
                assert error < 8, (name, height, error)
            print(f'{name} {height}p passed')
        tv.set_viewport_size(dict(width=1920,height=1080))

    # Start from the paired lobby. No navigation via application internals.
    screen('team')
    focus('play')
    snapshot('party')
    press('ArrowLeft')
    press('ArrowUp')
    press('ArrowUp')
    press('Enter')
    screen('home')
    focus('buzz')
    snapshot('home')
    press('ArrowLeft')
    press('ArrowLeft')
    press('ArrowDown')
    press('Enter')
    screen('library')
    focus('quiz')
    press('ArrowRight')
    assert tv.locator('.rail button').count()==9
    snapshot('library')
    for key in ('draw','impostor','ghost','carar','kart3d','bowl3d','hunt3d','quiz','buzz'):
        press('ArrowRight')
        focus(key)
        press('Enter')
        screen('details')
        focus('play')
        assert tv.locator('.synopsis h1').inner_text() == tv.evaluate('Lobby.game(Hub).name')
        if key.endswith('3d'):
            assert 'Requires the Android TV app' in tv.inner_text('.synopsis')
            press('Enter')
            screen('details')
        check_size(key)
        if key == 'buzz':
            snapshot('details')
        press('Escape')
        focus(key)
    for count in [6,3,9]:
        press('ArrowUp')
        press('ArrowRight' if count!=9 else 'ArrowLeft')
        if count==9: press('ArrowLeft')
        press('Enter')
        assert tv.locator('.rail button').count()==count
        check_size('filters')
    for _ in range(5): press('ArrowLeft')
    focus('buzz')
    press('ArrowUp')
    press('ArrowUp')
    press('ArrowDown')
    press('ArrowDown')
    press('Enter')
    screen('tune')
    focus('mute')
    snapshot('settings')
    press('ArrowRight')
    press('ArrowDown')
    press('Enter')
    screen('hardware')
    focus('refresh')
    press('Escape')
    screen('tune')
    press('ArrowUp')
    focus('test')
    press('ArrowLeft')
    press('ArrowRight')
    focus('test')
    for data, label in [
        (dict(demo=False, port=0), 'Starting…'),
        (dict(failed=True), 'Server error'),
        (dict(failed=False, port=8765, ip='?'), 'Disconnected'),
        (dict(ip='192.168.1.22'), 'Local network'),
        (dict(demo=True, port=0), 'Browser demo')
    ]:
        tv.evaluate('info => Hub.updateInfo(info)', data)
        assert tv.locator('#network').inner_text() == label
        focus('test')
    press('ArrowLeft')
    press('ArrowLeft')
    press('ArrowUp')
    press('Enter')
    screen('team')
    focus('play')
    press('Enter')
    assert tv.evaluate("Hub.game.id === 'buzz'")
    tv.evaluate("Hub.endGame()")
    tv.wait_for_selector('.podium')
    assert tv.locator('#plist li').count() == 8
    press('Enter')
    screen('team')
    focus('play')
