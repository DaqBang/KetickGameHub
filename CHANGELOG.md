# Changelog — KetickGameHub
Rekod retrospektif 2026-12-21 daripada sejarah pembangunan, commit, PR dan CI. Versi -dev ialah debug development, bukan production release. [Progress](PROGRESS.md) · [Technical debt](TECHNICAL_DEBT.md).

## 0.3.4-dev — Hotfix 14.1 (dalam semakan)

- TV dan Controller menggunakan versionCode 16. [Hardware Diagnostics](docs/hardware-compatibility.md) memaparkan semakan EGL, RAM, aset, pustaka asli dan kegagalan terakhir.
- Android low-RAM memilih Ultra Lite apabila syarat grafik dan memori dipenuhi. Godot 4.4.1 kekal dengan sasaran 720p dan 30 FPS dalam mod ini.
- Game Library menyatukan enam Classic dan tiga Next-Gen. Neon Arena ialah demo dalam Settings. Tiada fallback 2D diiklankan.

## 0.3.3-dev — Fasa 14 Motion Sports & Ghost Hunter 3D (merged PR #17)

- [Milestone C](docs/milestone-c.md) menambah Motion Bowling sepuluh frame dan Ghost Hunter 3D koperatif tiga gelombang dalam Party Play. Kedua-dua APK menggunakan versionCode 15.
- Sesi v2 membawa input SPORTS, AIM dan sentuhan ke Godot untuk 1–8 pemain. TV menentukan jatuhan pin, tangkapan dan markah. Keenam-enam Classic, Arena dan Kart kekal tersedia.
- Ujian baharu merangkumi giliran, markah, pengasingan pemain, reconnect, pendua, sentuhan, sensor sintetik serta kitaran adegan.

## 0.3.2-dev — Fasa 13 Ketick Kart 3D (merged PR #16)

- TV dan Controller menggunakan versionCode 14. [Skyline Circuit](docs/phase13-kart.md) menambah tiga pusingan, masa solo, grid 1–8 pemain, kamera pilihan, kedudukan langsung dan podium.
- Input stereng sentuhan atau STEERING asli serta pedal melalui sesi v2. Godot TV menentukan perlanggaran, checkpoint, masa dan keputusan.
- CI menguji simulasi perlumbaan, pengasingan pemain, pemulihan sesi, kawalan telefon dan kandungan APK universal.

## 0.3.1-dev — Fasa 12 Advanced Motion Engine (merged PR #15)

- TV dan Controller menggunakan versionCode 13. [Motion Lab](docs/phase12-motion.md) menambah kalibrasi, profil, penapisan kuaternion dan diagnostik.
- Neon Arena menerima condong pilihan hos melalui v2 dan mengekalkan joystick. Pandangan AR menggunakan vektor putaran jika tersedia. Semantik markah Classic kekal.
- Ujian Kotlin, browser dan Godot menambah jejak sintetik, kawalan kadar dan penolakan input lama. Pengesahan fizikal ditangguh.

## 0.3.0-dev — Fasa 11 Godot Integration (merged PR #14)

- TV dan Controller menggunakan versionCode 12. Party Play melancarkan [Neon Arena](docs/phase11-godot.md) dengan Godot 4.4.1 Compatibility dan kamera orang ketiga.
- Hos menggerakkan robot dengan joystick APK atau browser melalui sesi v2 sedia ada. Input dihentikan apabila pause, bertukar hos atau sampel luput. Tiada perubahan ID atau peraturan Classic.
- CI menguji Godot headless, input, lifecycle dan aset native APK. Bukti desktop dan binaan Android direkod berasingan daripada ujian peranti tertangguh.

## 0.2.9-dev — Fasa 10 Ketick Classics Remastered (merged PR #13)

- Kedua-dua APK menggunakan versionCode 11. Enam Classic berkongsi HUD, kedudukan langsung, intro, kira detik, audio tempatan dan podium yang menghormati seri.
- Paparan keputusan Smart Controller, peta Racing dan pelepasan sumber lukisan, video dan audio dikemas kini. Masa, skor, had pemain dan protokol v2 dikekalkan.
- CI menambah semakan paparan TV tiga resolusi. [Laporan Milestone B](docs/milestone-b.md) menyertakan galeri dan keputusan ujian.

## 0.2.8-dev — Fasa 9 QR Instant Join (merged PR #12)
- versionCode 10. QR ZXing dan URL manual di Home dan Party Play. TV menyajikan [controller browser](docs/phase9-join.md) dengan aset tempatan dan PIN sedia ada.
- Protokol v2, token sesi dan had lapan pemain dikongsi. Quiz, Rush, Draw dan Impostor menggunakan sentuhan. Ghost Hunter dan Racing menggunakan mod sentuhan tanpa kamera atau sensor dalam browser.
- Allowlist HTTP, semakan Host dan Origin, CSP, ujian QR dan integrasi browser dengan pelayan sebenar. HTTP dan WS masih cleartext.

## 0.2.7-dev — Fasa 8 Smart Controller (merged PR #11)
- versionCode 9 untuk TV dan Controller. [Galeri Chromium](docs/phase8-controller.md) untuk pairing, tetapan, pad host, enam Classic dan penyambungan semula dalam potret dan landskap.
- Pelepasan input apabila skrin bertukar, sambungan putus atau aplikasi dijeda. RTT daripada ping/pong v2. Tiada arahan baharu atau perubahan pemarkahan TV.
- Pilihan tempoh getaran Android, pengesanan sensor, kepekaan, penentukuran AR dan kawalan sentuhan. CI menambah ujian pointer, sensor simulasi, haptik JVM dan integrasi controller.

## 0.2.6-dev — Fasa 7 Premium TV Launcher (merged PR #10)
- versionCode 8. [Home, Game Library, Game Details, Party Play dan Settings](docs/phase7-launcher.md) dengan navigasi D-pad, pemulihan fokus dan bunyi tempatan.
- Status pelayan dan alamat LAN dinamik, roster lapan controller, ikon host serta PIN sesi. Tiada perubahan protokol v2 atau skrip Classic.
- Regression screenshot untuk lima paparan pada tiga resolusi dalam CI.

## 0.2.5-dev — Fasa 6 Ketick Neon (merged PR #9)
- versionCode 7. Token, komponen, enam kulit, ikon, Montserrat tempatan, audio dan mod paparan dikongsi TV dan Controller.
- Lobi Classic, panel pemain, pairing telefon, pemilihan host dan [studio interaktif](docs/phase6-neon.md). CI menambah ujian browser serta pengesahan aset APK.
- ID, peraturan, had pemain dan protokol v2 kekal.

## 0.2.4-dev — Fasa 5 QA (merged PR #8)
- versionCode 6, suite tiga dan lapan pemain, stress, malformed input, AR, native JUnit, lint, semakan aset APK dan artifact android-qa.
- Diagnostik beredaksi, CPU/PSS, kadar callback frame dan RTT. Panduan backup dan rollback.
- Betulkan pong lapuk selepas reconnect dan keserasian set pairing untuk API 23. Tiada perubahan game TV.

## 0.2.3-dev — Fasa 4 Multiplayer v2 (merged PR #7, 5da67c0)
- Kedua-dua APK versionCode 5. [Protokol v2](docs/phase4-multiplayer.md) memerlukan kemas kini TV dan Controller serentak.
- Reconnect, migration host, snapshot peribadi, pemulihan markah selepas restart, semakan urutan dan RTT. Enam fail game TV dan data dikekalkan.
- Regression Node meliputi lapan pemain, pertukaran socket, replay, peranan dan restart.

## Unreleased — Project governance
- Cadangan empat dokumen root: MASTERPLAN.md, PROGRESS.md, TECHNICAL_DEBT.md dan CHANGELOG.md.
- Rekod 20 fasa asal, acceptance, CI evidence, release blockers dan kelulusan per fasa.
- Dokumentasi sahaja; tiada version bump, perubahan game, merge main atau permulaan Fasa 4.

## 0.2.2-dev — Fasa 3 Modular Core (merged)
- [PR #5](https://github.com/DaqBang/KetickGameHub/pull/5), feature commit [2aecac9](https://github.com/DaqBang/KetickGameHub/commit/2aecac92d0db89e7406fae8b706f49efcc6966d9), merge [424505a](https://github.com/DaqBang/KetickGameHub/commit/424505a9c9e66fca7125da9675d328b4447117d7).
- Added: TV core network adapter, SessionManager, Protocol router, GameRegistry, integration regression dan docs/phase3-modular-core.md.
- Changed: Hub compatibility facade, HTML script order, versionCode 4, versionName 0.2.2, CI Node security/modular regression sebelum debug build.
- Preserved: keenam-enam Classic scripts + data byte-identical kepada Fasa 2, native transport, controller source, JSON wire format, security schema, backup.
- Verified: 40 security assertions, module integration, 6/6 game dan 35 pusingan simulasi; [PR CI](https://github.com/DaqBang/KetickGameHub/actions/runs/50784139223) dan [main CI](https://github.com/DaqBang/KetickGameHub/actions/runs/50789474154) success. Pemilik menanda checklist fizikal/merge 10/10; tiada log peranti terperinci.
- Known: release blockers Fasa 2 kekal. Registry bukan SDK/marketplace, tiada Fasa 4.

## 0.2.1-dev — Fasa 2 Security Hardening (merged, release gates open)
- [PR #4](https://github.com/DaqBang/KetickGameHub/pull/4), initial 06a5e32, final review 4955ed7, merge [35ee2a0](https://github.com/DaqBang/KetickGameHub/commit/35ee2a0e2f10fa27eec34f12d9889a95c80b7dc6).
- Added: PIN pairing, random session token, identity/capacity checks, input schema, rate/frame limits, WebViewAssetLoader/CSP, camera origin restriction, private signing environment.
- Changed: debug .dev application IDs, versionCode 3, versionName 0.2.1, disabled Android backup, guard premature ghost done.
- Final review: unauthenticated connection timeout 10s, bounded retained roster, controller message guards, verifyProductionSigning task, security tests.
- Removed: tracked legacy keystore daripada active tree sahaja; kekal di history/backup, jangan guna semula.
- Verified: initial debug CI dan owner physical smoke pass pada 06a5e32; final review 40 security assertions dan 6/6 game regression; [final debug CI](https://github.com/DaqBang/KetickGameHub/actions/runs/50781944657) success dalam rekod projek.
- Known: production signing, transport/TV identity, replay, AR scoring, signature migration dan retest evidence masih terbuka.

## 0.2.0 — Fasa 1 Baseline & Backup
- Snapshot [14f98af](https://github.com/DaqBang/KetickGameHub/commit/14f98afac15e74752154fffef5166be5e4557a48), [backup/v0.2.0-baseline](https://github.com/DaqBang/KetickGameHub/tree/backup/v0.2.0-baseline).
- Dua Android APK, WebSocket/NSD LAN, enam Classic Games: quiz, buzz, draw, impostor, ghost, carar.
- [Baseline CI](https://github.com/DaqBang/KetickGameHub/actions/runs/50766957668) success dalam rekod projek; 6/6 game, 35 pusingan simulasi. Backup ref disahkan semula.
- Known: signing key lama terdedah; versi baseline hanya untuk preservation, bukan public distribution.
