# KetickGameHub — Progress & evidence
Snapshot audit 2026-12-21. Kod main pada `424505a9c9e66fca7125da9675d328b4447117d7` (PR #5 sudah merged sebelum audit). Versi 0.2.2-dev, versionCode 4, minSdk 23, compile/target 34. Dua APK: TV dan Controller.
[Masterplan](MASTERPLAN.md) · [Technical debt](TECHNICAL_DEBT.md) · [Changelog](CHANGELOG.md).

## Status pembangunan

- Fasa 4 merged melalui [PR #7](https://github.com/DaqBang/KetickGameHub/pull/7) pada 5da67c0. [PR CI](https://github.com/DaqBang/KetickGameHub/actions/runs/51072201021) dan [main CI](https://github.com/DaqBang/KetickGameHub/actions/runs/51074339114) berjaya.
- Fasa 5, 0.2.4-dev (6) merged [PR #8](https://github.com/DaqBang/KetickGameHub/pull/8) pada f341aa9. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51076856231) berjaya. [QA](docs/phase5-qa.md) dan [rollback](docs/backup-rollback.md). Lulus tempatan bagi 40 assertion security, 72 pusingan Classic, 800 reconnect tambahan, 16,000 kemas kini posisi, enam ujian JVM, lint tanpa error dan kedua-dua APK. Tujuh amaran lint tempatan masih terbuka.
- Fasa 6, 0.2.5-dev (7) merged [PR #9](https://github.com/DaqBang/KetickGameHub/pull/9) pada 0df8189. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51088222406) berjaya. [Paparan dan studio](docs/phase6-neon.md). Ujian Chromium tempatan meliputi D-pad, tetapan kekal, pairing, lapan sesi dan pelancaran Rush.
- Fasa 7, 0.2.6-dev (8) merged [PR #10](https://github.com/DaqBang/KetickGameHub/pull/10) pada 34dc170. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51093306207) berjaya. [Lima paparan dan kaedah ujian](docs/phase7-launcher.md). Simulasi lapan controller, D-pad, status rangkaian dan screenshot 720p, 1080p serta 4K dalam Chromium.
- Fasa 8, 0.2.7-dev (9) merged [PR #11](https://github.com/DaqBang/KetickGameHub/pull/11) pada 81ac91f. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51157633579) berjaya sebelum Fasa 9. [Smart Controller, bukti Chromium dan arahan ujian](docs/phase8-controller.md). Enam Classic berkongsi input sentuhan, tetapan tempatan dan pemulihan sesi v2.
- Fasa 9, 0.2.8-dev (10) merged [PR #12](https://github.com/DaqBang/KetickGameHub/pull/12) pada a146bf1. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51161982564) berjaya. [QR Instant Join, galeri dan ujian](docs/phase9-join.md). Simulasi tiga browser dan lima klien protokol Android, penolakan pemain kesembilan serta pemulihan UI Quiz dengan SID baharu.
- Fasa 10, 0.2.9-dev (11) merged [PR #13](https://github.com/DaqBang/KetickGameHub/pull/13) pada 23b1fd6. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51252200934) berjaya sebelum Fasa 11. [Laporan Milestone B dan 12 paparan](docs/milestone-b.md). Lulus 266 pusingan bagi 45 kombinasi, 120 kitaran keluar, pemulihan hos, 12 ujian JVM, lint tanpa error dan kedua-dua APK debug.
- Fasa 11, 0.3.0-dev (12) merged [PR #14](https://github.com/DaqBang/KetickGameHub/pull/14) pada 7fba31e. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51256589451) lulus sebelum Fasa 12. [Integrasi Godot, render desktop dan bukti ujian](docs/phase11-godot.md). Lulus 12 kitaran headless, 100 kitaran adapter, 14 ujian Node, 40 semakan keselamatan, 266 pusingan Classic, 15 ujian JVM dan kedua-dua APK debug. Lint tempatan 0 ralat dan 6 amaran. Ujian input menggunakan bridge simulasi bagi Binder. Runtime Android TV belum diuji.
- Fasa 12, 0.3.1-dev (13) merged [PR #15](https://github.com/DaqBang/KetickGameHub/pull/15) pada 64afe98. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51264730744) lulus sebelum Fasa 13. [Motion Lab, API dan bukti sintetik](docs/phase12-motion.md). Tempatan lulus 21 ujian JVM, 16 ujian Node, 40 assertion keselamatan, 266 pusingan Classic, Chromium, Godot headless dan kedua-dua APK debug. Lint 0 ralat dan 6 amaran. Sensor fizikal belum diuji.
- Fasa 13, 0.3.2-dev (14) merged [PR #16](https://github.com/DaqBang/KetickGameHub/pull/16) pada 2bdf27e. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51329196708) lulus sebelum Fasa 14. [Skyline Circuit, kawalan, bukti dan tangkapan skrin](docs/phase13-kart.md). Simulasi Godot meliputi 1–8 pelumba dan enam kitaran buka/tutup. Runtime TV fizikal belum diuji.
- Fasa 14, 0.3.3-dev (15) merged [PR #17](https://github.com/DaqBang/KetickGameHub/pull/17) pada 12de594. [CI main](https://github.com/DaqBang/KetickGameHub/actions/runs/51334101955) lulus sebelum hotfix. [Milestone C, bukti dan tangkapan skrin](docs/milestone-c.md). Motion Bowling dan Ghost Hunter 3D mempunyai simulasi 1–8 pemain hingga keputusan. Penilaian TV fizikal masih terbuka.
- Hotfix 14.1, 0.3.4-dev (16) dalam semakan. [Diagnostik, Ultra Lite dan perpustakaan sembilan permainan](docs/hardware-compatibility.md). Kegagalan pelancaran 3D pada Sharp AQUOS-TVX19A dilaporkan pemilik. Punca dan hasil hotfix pada TV belum disahkan.
- Ujian peranti ditangguh sehingga pemilik bersedia. Merge pembangunan tidak memerlukannya. Bukti fizikal dan keselamatan produksi wajib sebelum komersial.

| Fasa | Modul | Status |
|---:|---|---|
| 1 | Baseline & Backup | Selesai (rekod baseline) |
| 2 | Security Hardening | Merged — acceptance/release blocker terbuka |
| 3 | Modular Core | Merged — modular core PASS; checklist pemilik ditanda |
| 4 | Multiplayer v2 | Merged PR #7 |
| 5 | Automated Testing | Merged PR #8 |
| 6 | Ketick Design System | Merged PR #9 |
| 7 | Premium TV Launcher | Merged PR #10 |
| 8 | Smart Controller | Merged PR #11 |
| 9 | QR Instant Join | Merged PR #12 |
| 10 | Ketick Classics Remastered | Merged PR #13 |
| 11 | Godot Integration | Merged PR #14 |
| 12 | Motion Engine | Merged PR #15 |
| 13 | Ketick Kart 3D | Merged PR #16 |
| 14 | Motion Sports & Ghost Hunter | Merged PR #17 |
| 15 | Player Profile | Belum mula |
| 16 | AI Game Director | Belum mula |
| 17 | Family Tournament | Belum mula |
| 18 | Game SDK | Belum mula |
| 19 | Marketplace | Belum mula |
| 20 | Commercial Release | Belum mula |

## Acceptance & bukti
| Fasa | Gate | Bukti / status |
|---|---|---|
| 1 | Snapshot 0.2.0, backup | PASS: backup ref 14f98afac15e74752154fffef5166be5e4557a48, disahkan semula |
| 1 | Dua APK baseline | PASS: [CI 50766957668](https://github.com/DaqBang/KetickGameHub/actions/runs/50766957668), rekod build |
| 1 | 6 game baseline smoke | PASS: rekod simulasi 6/6, 35 pusingan; bukan Android fizikal |
| 2 | PIN/token, validation, WebView | Implemented: [PR #4](https://github.com/DaqBang/KetickGameHub/pull/4); 40 security assertions dan regression |
| 2 | Production signing key selamat | OPEN: konfigurasi dan verify task ada; key baharu dan release APK belum disahkan |
| 2 | Ujian fizikal | Pemilik melaporkan build awal 06a5e32 lulus; retest khusus final review 4955ed7 tidak direkodkan secara berasingan |
| 3 | Network/session/protocol berasingan | PASS: core/network.js, session.js, protocol.js; registry.js dan Hub facade |
| 3 | Classic Engine berfungsi | PASS: 6/6, 35 pusingan simulasi, 40 security assertions, module integration |
| 3 | Build CI kedua-dua APK | PASS: PR dan post-merge CI, langkah test/build/upload disahkan |
| 3 | Fizikal dan kelulusan | Pemilik menanda 10/10 checklist dalam chat (termasuk 6 game, 8 pemain, reconnect, offline, kamera/motion, D-pad dan merge). Self-report sahaja; tiada device log, model, APK hash atau tarikh ujian terperinci. PR #5 memang merged sebelum audit. |
| 8–20 | Acceptance masing-masing | Belum mula; rujuk MASTERPLAN.md |

## GitHub evidence (disahkan semasa audit)
| Ref | Commit |
|---|---|
| main | 424505a9c9e66fca7125da9675d328b4447117d7 |
| PR #4 merge | 35ee2a0e2f10fa27eec34f12d9889a95c80b7dc6 |
| feature/phase-03-modular-core / PR #5 head | 2aecac92d0db89e7406fae8b706f49efcc6966d9 |
| backup/v0.2.0-baseline | 14f98afac15e74752154fffef5166be5e4557a48 |

| Run | Head | Keputusan |
|---|---|---|
| [50784139223](https://github.com/DaqBang/KetickGameHub/actions/runs/50784139223) | PR #5, 2aecac9 | Completed / success; regression, build, upload PASS |
| [50789474154](https://github.com/DaqBang/KetickGameHub/actions/runs/50789474154) | main, 424505a | Completed / success; regression, build, upload PASS |

Artifact debug main: [gamehub-apks #17431319320](https://github.com/DaqBang/KetickGameHub/actions/runs/50789474154/artifacts/17431319320), 3,129,048 bytes, expires 2027-03-21T11:21:36Z, reported digest sha256:2727d9ce2e7be439e2dbd74729ee8faa63c6173f09fa93a9397b03bf6ef48600.
Artifact PR #5: [#17430014382](https://github.com/DaqBang/KetickGameHub/actions/runs/50784139223/artifacts/17430014382), 3,129,044 bytes, expires 2027-03-21T10:50:18Z.
Metadata dan langkah upload disahkan, archive/APK bytes tidak dimuat turun atau diperiksa; digest ialah digest artifact yang dilaporkan GitHub, bukan certificate fingerprint.

CI menjalankan `node tests/security.test.cjs`, `node tests/modular-core.test.cjs`, dan Gradle assembleDebug untuk kedua-dua modul. Mock DOM/native/timer tidak membuktikan kamera, sensor, LAN atau Android runtime. Tiada lint/unit Android suite penuh atau benchmark fizikal disahkan.

## Preservation semasa audit Fasa 3
Tree main dan PR #5 head mempunyai 42 blob dan kandungan sama. Ketujuh-tujuh fail games (6 game + data) mempunyai hash sama seperti merge Fasa 2. Fasa 2 memang mengubah ghost.js untuk guard done; jangan dakwa semua fail sama dengan v0.2.0. Backup tidak diubah. Keystore lama tiada pada main tetapi masih dalam backup/history; jangan guna.
