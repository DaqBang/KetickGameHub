"""Reject empty native suites, missing lint reports and stale APK assets in CI."""
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile
import json

for module in ("tv", "controller"):
    build = Path(module, "build")
    results = build / "test-results/testDebugUnitTest"
    suites = [ElementTree.parse(p).getroot() for p in results.glob("TEST-*.xml")]
    tests = sum(int(s.attrib["tests"]) for s in suites)
    if not tests or any(int(s.attrib[k]) for s in suites for k in ("errors", "failures", "skipped")):
        raise SystemExit(f"{module} requires passing native tests with no skips")
    lint = ElementTree.parse(build / "reports/lint-results-debug.xml")
    issues = [issue.attrib["severity"] for issue in lint.findall("issue")]
    if {"Error", "Fatal"}.intersection(issues):
        raise SystemExit(f"{module} lint errors")
    print(f"{module} passed {tests} native tests, lint warnings {issues.count('Warning')}")
    folder = build / "outputs/apk/debug"
    metadata = json.loads((folder / "output-metadata.json").read_text())
    artifact, = metadata["elements"]
    with ZipFile(folder / artifact["outputFile"]) as apk:
        assets = Path(module, "src/main/assets")
        if module == 'tv':
            for name in ('project.godot','arena.gd','kart.gd','race.gd','race_hud.gd','sports.gd','club.gd','club_hud.gd','arena.tscn','GODOT-LICENSE.txt','GODOT-COPYRIGHT.txt'):
                if apk.read('assets/'+name) != Path('godot',name).read_bytes():
                    raise SystemExit(f'Stale arena asset {name}')
            for abi in ('arm64-v8a','armeabi-v7a','x86','x86_64'):
                for library in ('libgodot_android.so','libc++_shared.so'):
                    if not apk.getinfo(f'lib/{abi}/{library}').file_size:
                        raise SystemExit(f'Empty native library {abi}/{library}')
            if any(f in apk.namelist() for f in ('assets/verify.gd', 'assets/capture.gd', 'assets/race_test.gd', 'assets/sports_test.gd', 'assets/ultra_test.gd', 'assets/library_covers.gd', 'assets/kart_capture.gd')):
                raise SystemExit('Unexpected Godot development scripts')
            shared = Path('controller/src/main/assets/ctrl')
            for name in ('input.js','motion.js','smart.js','kart.js','club.js','ctrl.js','ar.js','carar.js','ctrl.css','mobile.css','smart.css'):
                if apk.read('assets/join/'+name) != (shared/name).read_bytes():
                    raise SystemExit(f"Stale browser asset {name}")
            if "assets/join/native.js" in apk.namelist():
                raise SystemExit("Unexpected native transport in join bundle")
        # pathlib skips directory symlinks. Check the shared pack explicitly.
        neon = assets / ("tv" if module == "tv" else "ctrl") / "neon"
        if len(list((neon / "covers").glob("*.webp"))) != 6:
            raise SystemExit("Expected six shared Ketick covers")
        for file in [*assets.rglob("*"), *neon.rglob("*")]:
            if file.is_file() and file.read_bytes() != apk.read(file.relative_to(assets.parent).as_posix()):
                raise SystemExit(f"APK differs from {file}")
    print(f"{module} {artifact['versionName']} assets verified")
