# KetickGameHub 2.0 — Masterplan teknikal
Tarikh rekod: 2026-12-21. Pelan 20 fasa yang diluluskan pemilik, disalin daripada rekod perbincangan projek; tiada fasa baharu diluluskan oleh dokumen ini.
Rujukan: [Kemajuan](PROGRESS.md) · [Technical debt](TECHNICAL_DEBT.md) · [Changelog](CHANGELOG.md).

## Visi dan skop
Android TV sebagai konsol permainan keluarga; telefon sebagai controller pintar. Premium UI, multiplayer LAN offline-first, QR join tanpa APK untuk permainan touch, 3D/motion, AI host pilihan, profil/kejohanan dan marketplace modular. Kekalkan keenam-enam Classic Games dan backup v0.2.0. Tiada kebergantungan cloud untuk core gameplay. Versi milestone ialah sasaran, bukan release yang telah diterbitkan.

## Milestone dan acceptance criteria asal
| Fasa | Modul | Acceptance criteria |
|---:|---|---|
| 1 | Baseline & Backup | Snapshot versi 0.2.0 direkodkan; kedua-dua APK dibina; enam game lulus baseline smoke test. |
| 2 | Security Hardening | Signing key produksi selamat; token pairing; validasi input; WebView origin restriction. |
| 3 | Modular Core | Network, session dan protocol dipisahkan; Classic Engine masih berfungsi. |
| 4 | Multiplayer v2 | Lapan pemain aktif maksimum; host migration; reconnect tanpa kehilangan markah yang telah disahkan. |
| 5 | Automated Testing | Unit test, lint, protocol test dan simulasi enam game lulus dalam CI. |
| 6 | Ketick Design System | Warna, typography, audio, icon dan reusable UI components konsisten. |
| 7 | Premium TV Launcher | Dashboard, library, lobby dan settings boleh dinavigasi sepenuhnya menggunakan D-pad. |
| 8 | Smart Controller | Dynamic layout, touch, joystick, haptic dan capability detection berfungsi. |
| 9 | QR Instant Join | Android dan iPhone boleh join game touch melalui browser dalam rangkaian sama tanpa APK. |
| 10 | Ketick Classics Remastered | Kesemua enam game asal lulus ujian lengkap termasuk disconnect dan kembali ke lobi. |
| 11 | Godot Integration | Satu demo 3D boleh dilancarkan dari TV Launcher, menerima input telefon dan kembali ke launcher. |
| 12 | Motion Engine | Calibration, orientation, sensor filtering, reconnect dan touch fallback berfungsi. |
| 13 | Ketick Kart 3D | Sekurang-kurangnya satu litar lengkap, lap counter, collision, ranking dan multiplayer. |
| 14 | Motion Sports & Ghost Hunter | Bowling dan Ghost Hunter mempunyai playable vertical slice; prestasi melepasi benchmark. |
| 15 | Player Profile | Profil, avatar, XP dan achievement kekal selepas restart aplikasi. |
| 16 | AI Game Director | Hos offline berfungsi; AI cloud boleh dimatikan tanpa mengganggu game. |
| 17 | Family Tournament | Beberapa game boleh digabungkan dalam satu kejohanan dengan cumulative ranking dan parental settings. |
| 18 | Game SDK | Satu game contoh boleh ditambah melalui kontrak SDK tanpa mengubah multiplayer core. |
| 19 | Marketplace | Catalog, content pack, entitlement, validasi integriti dan rollback diuji. |
| 20 | Commercial Release | Release signing, device testing, privacy policy, licensing dan distribution readiness selesai. |

| Milestone | Fasa | Sasaran |
|---|---|---|
| A — Foundation | 1–5 | 2.0 Alpha |
| B — Premium Experience | 6–10 | 2.0 Beta |
| C — Next-gen Gaming | 11–14 | 2.1 |
| D — AI & Family | 15–17 | 2.2 |
| E — Marketplace & Release | 18–20 | 2.3 |

## Seni bina sasaran
- Core Kotlin: network, session, protocol, input, storage dan security. Fasa 3 kini memisahkan TV WebView JavaScript adapter/session/router/registry; migrasi Kotlin lebih lanjut bukan dianggap siap.
- Compose TV untuk launcher; Classic WebView facade mengekalkan game ID dan peraturan. Tema Ketick Neon (dark purple, cyan, gold), D-pad dan audio konsisten.
- Godot 4.4.1 Compatibility Renderer melalui AAR dan Activity persendirian dalam proses :arena. Classic Engine dan kuasa sesi kekal pada launcher. Demo menerima input hos. Pengesahan fizikal Android TV ditangguh mengikut polisi pemilik dan wajib sebelum komersial.
- Android controller Kotlin + layout dinamik; Fasa 9 berkongsi JavaScript Smart Controller dengan browser melalui HTTP dan WebSocket LAN serta QR ZXing. Tiada PWA atau service worker pada HTTP. BroadcastChannel sedia ada ialah mock tab browser sama, bukan pairing cross-device. Secure-context browser mengehadkan kamera/sensor pada HTTP LAN; native Android kekal untuk full AR/motion.
- TV authoritative: authenticated pairing, session/round ID, sequence, heartbeat, snapshot reconnect, host migration, rate limits; JSON dahulu, binary hanya jika benchmark memerlukan.
- SensorManager, calibration/filtering, touch fallback; motion safety dan ruang permainan.
- Room/DataStore untuk profil/persistence; Android TTS/local audio untuk host offline; AI cloud pilihan, tanpa kuasa menentukan markah, dengan privacy/content validation.
- Game SDK lifecycle: init/start/pause/resume/onInput/onReconnect/stop/dispose. Marketplace awal: bundled games dan data content packs, entitlement, signed integrity, rollback; bukan arbitrary executable download.

## Classic Games yang wajib dikekalkan
| ID | Game | Pemain |
|---|---|---|
| quiz | Kuiz Rumah | 1–8 |
| buzz | Tekan Pantas | 1–8 |
| draw | Lukis & Teka | 2–8 |
| impostor | Siapa Penipu | 3–8 |
| ghost | Tembak Hantu AR | 1–8 |
| carar | Lumba AR Ruang Tamu | 1–8 |

## Sasaran kualiti (belum semua diukur)
- p95 input-to-host <= 50 ms; maksimum 8 pemain aktif; reconnect <= 5 s selepas rangkaian pulih; 30–60 FPS mengikut tier peranti.
- 6/6 game regression; core 100% offline; sesi 2 jam tanpa crash/ANR; tiada critical/high security issue terbuka untuk release.
- Uji TV 720p/1080p/4K, low RAM, tiada gyro, kamera ditolak, WiFi tanpa internet, multicast disekat, host disconnect, pemain ke-9, malformed messages, manipulasi markah, remote D-pad.
- Debug CI bukan bukti release signing atau prestasi fizikal. Rekod device model, APK/commit, tarikh dan hasil ujian.

## Tadbir urus pembangunan
Backup branch [backup/v0.2.0-baseline](https://github.com/DaqBang/KetickGameHub/tree/backup/v0.2.0-baseline) kekal pada 14f98afac15e74752154fffef5166be5e4557a48; jangan force push atau guna signing key lama. Pelan asal main/develop/feature per fasa; amalan semasa ialah feature branch + PR ke main, tiada develop branch dalam audit. Sebarang perubahan strategi branch perlu kelulusan.
Satu fasa pada satu masa; rekod acceptance, changelog, CI, APK dan release blockers. Merge hanya selepas kelulusan pemilik. Merge pembangunan tidak bermakna production-ready. Sebarang pengecualian gate mesti direkodkan, bukan dipadam.
Anggaran asal 12–24 minggu ialah anggaran kasar, bukan deadline.

## Keputusan pemilik

[Fasa 4](docs/phase4-multiplayer.md) merged melalui PR #7. [Fasa 5](docs/phase5-qa.md) diluluskan termasuk stress lapan pemain, diagnostik, pemantauan, lint, CI dan [rollback](docs/backup-rollback.md). Fasa 5 merged melalui PR #8. [Fasa 6 Ketick Neon](docs/phase6-neon.md) diluluskan untuk sistem reka bentuk. Fasa 6 merged PR #9. [Premium TV Launcher Fasa 7](docs/phase7-launcher.md) diluluskan dengan lima paparan, D-pad dan regression visual. Fasa 7 merged PR #10. [Smart Controller Fasa 8](docs/phase8-controller.md) merged melalui PR #11 untuk 0.2.7-dev. Skop meliputi enam susun atur, input serentak, maklum balas haptik dan penentukuran AR. [QR Instant Join Fasa 9](docs/phase9-join.md) merged PR #12 untuk 0.2.8-dev. [Ketick Classics Remastered Fasa 10](docs/milestone-b.md) merged PR #13 untuk 0.2.9-dev. [Fasa 11 Godot](docs/phase11-godot.md) merged PR #14 untuk 0.3.0-dev. [Fasa 12 Advanced Motion Engine](docs/phase12-motion.md) merged PR #15 untuk 0.3.1-dev. [Fasa 13 Ketick Kart 3D](docs/phase13-kart.md) merged PR #16 untuk 0.3.2-dev. [Fasa 14 Motion Bowling dan Ghost Hunter 3D](docs/milestone-c.md) merged PR #17 untuk 0.3.3-dev. [Hotfix 14.1](docs/hardware-compatibility.md) dalam semakan untuk 0.3.4-dev. Penilaian prestasi TV fizikal ditangguh. Fasa 15 belum dimulakan.

Ujian peranti fizikal ditangguh sehingga pemilik bersedia dan bukan syarat merge pembangunan. Validasi fizikal dan keselamatan produksi kekal wajib sebelum keluaran komersial. Audit lesen pihak ketiga kekal cadangan Fasa 20.
