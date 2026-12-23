# Fasa 11 · Godot 4 dan Classic Engine

**0.3.0-dev (12) · Integrasi pembangunan.** [CI main selepas PR #13](https://github.com/DaqBang/KetickGameHub/actions/runs/51252200934) berjaya pada `23b1fd6`. Versi ini menambah satu demo bebas skor. Enam ID Classic dan kontrak v2 kekal. Motion Engine dan Ketick Kart di luar skop.

## Cuba Neon Arena

1. Pasang kedua-dua APK debug yang sepadan atau gunakan QR untuk browser. Sambungkan telefon ke LAN TV dan pair dengan PIN sedia ada.
2. Pada TV, buka **Party Play → 3D Demo**. Butang hanya muncul dengan bridge TV Android. Hos mengawal satu robot. Sehingga tujuh lagi boleh menonton dan mengambil alih apabila dipilih sebagai hos selepas disconnect.
3. Seret joystick pada Smart Controller. Lepaskan untuk berhenti. Cuba halangan dan sempadan. Tekan Back pada TV atau tekan Lobi dua kali pada telefon hos untuk kembali.
4. Pada desktop gunakan anak panah dan Esc. HUD memaparkan FPS enjin, sela frame terakhir dalam ms, bilangan resource dan draw calls. Sela frame bukan ukuran masa GPU atau RTT rangkaian.

![Pandangan awal desktop](godot/entry.png)
![Selepas bergerak di arena](godot/move.png)

Kedua-dua PNG 1280 × 720 ialah render Godot sebenar menggunakan Compatibility, Xvfb dan Mesa llvmpipe Linux dengan input papan kekunci berskrip. Nilai pada HUD hanya bagi proses desktop tersebut.

## Keputusan seni bina

| Pilihan | Penilaian |
|---|---|
| GodotFragment dalam Activity launcher | Mudah berkongsi memori tetapi WebView, fokus dan permukaan GL berkongsi kitaran hidup. Godot 4.4.1 memerlukan restart proses untuk memulakan semula singleton native dengan bersih. Ini membahayakan sesi launcher. |
| APK Godot berasingan | Memerlukan pemasangan kedua pada TV, penyelarasan versi dan IPC antara aplikasi. |
| **AAR dalam TV APK, GodotActivity dalam proses :arena** | Dipilih supaya runtime native boleh ditamatkan tanpa membunuh GameServer. Kos tambahan meliputi RAM proses kedua, masa mula, IPC dan saiz APK universal. Android masih boleh menghentikan proses launcher semasa tekanan memori. |

Godot 4.4.1 stable menggunakan Kotlin stdlib 1.9.20 dan Fragment 1.7.1. Ia dibina dengan Kotlin 1.9.24, AGP 8.5.2, Gradle 8.9, JDK 17 dan SDK 34 projek ini. AAR 4.7.2 menggunakan Kotlin 2.1.21 dan memerlukan penilaian migrasi. Kekalkan minSdk 23. Renderer `gl_compatibility` dipilih untuk desktop dan Android. TV yang dilaporkan low RAM, tiada GLES 3 atau tiada projek akan kembali ke launcher. Kegagalan launch, keluar awal dan timeout 20 saat sebelum READY mengembalikan UI lobi.

- [GameServer](../tv/src/main/java/com/ketick/gamehub/tv/GameServer.kt) dan WebView launcher kekal dalam proses utama bersama SessionManager. Tiada pelayan baharu. PIN, token, had bersama lapan pemain, rate limit, SID, seq dan semakan revisi UI sedia ada digunakan sebelum [Demo.input](../tv/src/main/assets/tv/core/demo.js).
- Input v2 membawa `{"t":"input","move":[x,y]}` dalam envelope biasa. Tepat dua integer dalam julat −100 hingga 100. Hanya hos aktif dengan skrin pilot boleh menggerakkan robot. Perubahan ahli atau pause mengeluarkan revisi baharu. Joystick menghantar sampel setiap 60 ms semasa dipegang. Pelepasan menghantar neutral. Sampel melebihi 300 ms sejak dihantar oleh adapter TV menjadi neutral.
- [ArenaAdapter](../tv/src/main/java/com/ketick/gamehub/tv/EngineAdapter.kt) mengawal launch, ready, pause, resume, stop dan dispose. ID generasi menolak callback lama. Android Messenger menghantar dua paksi dan masa monotonik ke [Activity persendirian](../tv/src/main/java/com/ketick/gamehub/tv/ArenaActivity.kt). Plugin KetickInput hanya mengumumkan kesiapsiagaan dan membaca sampel atomik. Tiada identiti, PIN atau token dihantar ke GDScript. Proses berasingan masih berkongsi UID aplikasi. Hanya kod permainan yang dipercayai dibenarkan.
- GodotActivity mengurus permukaan dan renderer semasa pause/resume. Back, Lobi dan kehilangan launcher menutup Activity. Hanya proses anak ditamatkan semasa pelupusan. Demo tidak menulis checkpoint Classic. Pemulihan selepas kematian proses launcher memerlukan pairing semula.

## Binaan dan ujian

Gunakan [workflow](../.github/workflows/build.yml) untuk versi Python, browser dan pemasangan Godot rasmi dengan semakan SHA-256. Dari akar repo pada Linux dengan Gradle, Android SDK, Chromium, Playwright dan WebKit terpasang, tetapkan GODOT kepada laluan mutlak binari Godot Linux 4.4.1 stable.

```bash
bash tests/godot.sh
node tests/security.test.cjs
node tests/modular-core.test.cjs
node --test tests/quality.test.cjs tests/controller.test.cjs tests/demo.test.cjs
python3 tests/neon-browser.py
python3 tests/controller-browser.py
python3 tests/classics-browser.py
export KETICK_PYTHON="$(command -v python3)" KETICK_WEBKIT=1 KETICK_GODOT="$GODOT"
gradle testDebugUnitTest lintDebug :tv:assembleDebug :controller:assembleDebug --no-daemon
python3 tests/check-android.py
"$GODOT" --path godot --rendering-method gl_compatibility --script res://capture.gd
```

Arahan terakhir memerlukan display GL dan menyimpan PNG dalam `user://`. Gradle Sync menyalin hanya project.godot, arena.tscn, arena.gd dan dua notis lesen ke akar assets TV. Geometri, bahan dan pencahayaan dijana dalam kod asli projek. Tiada import editor, PCK, template eksport, CDN atau muat turun runtime diperlukan. Semakan APK membandingkan sumber dan memastikan kedua-dua library native untuk arm64-v8a, armeabi-v7a, x86 dan x86_64. Build debug merangkumi semua ABI dengan pemampatan library. Tandatangan debug dan metadata boleh berbeza antara mesin.

| Bukti | Had pengesahan |
|---|---|
| Godot headless 4.4.1 | 12 kitaran scene, gerakan, neutral, pelanggaran dan pelupusan. Tiada GPU digunakan. |
| Desktop | Dua render di atas. Tiada dakwaan prestasi Android. |
| JS dan JVM | 50 kitaran launcher simulasi, 100 kitaran adapter, penolakan input lama dan tidak sah, migrasi hos, 266 pusingan Classic. |
| Integrasi | Playwright menggunakan Smart Controller dalam dua orientasi. Ujian LAN menghantar sentuhan browser melalui WebSocket sebenar ke Hub, ArenaAdapter dan StickSample. Ia memainkan semula sampel gerakan dan pelepasan dalam Godot headless. Penghantaran dalam memori mengganti Binder dalam ujian ini. WebKit menyertai sebagai tetamu dalam CI. |
| Android | Kompilasi, lint, ujian JVM dan pembungkusan APK. Tiada emulator, runtime Binder/JNI atau Android TV fizikal disahkan. |

## Lesen dan baki kerja

Godot AAR `org.godotengine:godot:4.4.1.stable` (SHA-256 `eea688de108d7d72ed157e98a53f640ca8b4db33a4fd560d1b6774c9e4456926`) menggunakan [MIT](../godot/GODOT-LICENSE.txt) dengan [notis pihak ketiga](../godot/GODOT-COPYRIGHT.txt). AndroidX Fragment 1.7.1 menggunakan Apache-2.0. Manifest membuang servis expansion downloader. Pengecualian lint khusus untuk SystemFacade downloader tidak memberi kebenaran notifikasi. Semak lesen semula sebelum edaran.

[Daftar hutang](../TECHNICAL_DEBT.md) merekod ujian peranti yang ditangguh, signing, keselamatan dan had WebView latar. Uji startup sejuk, Home/resume, pertukaran hos, Back, kegagalan GL, tekanan memori dan kitaran berturut-turut pada TV sebenar sebelum komersial.
