# Milestone B · Premium Experience

**0.2.9-dev (11) · Sedia untuk semakan pemilik.** Fasa 6–9 telah masuk ke main. Fasa 10 berada pada cabang pembangunan. Kelulusan merge dan permulaan Fasa 11 masih di tangan pemilik.

| Fasa | Hasil | Bukti |
|---|---|---|
| 6 | [Ketick Neon](phase6-neon.md) dengan token, komponen, seni asal dan studio interaktif | [CI main 0df8189](https://github.com/DaqBang/KetickGameHub/actions/runs/51088222406) |
| 7 | [Launcher TV](phase7-launcher.md) dengan lima paparan, fokus D-pad dan lobi langsung | [CI main 34dc170](https://github.com/DaqBang/KetickGameHub/actions/runs/51093306207) |
| 8 | [Smart Controller](phase8-controller.md) dengan enam susun atur dinamik dan pemulihan input | [CI main 81ac91f](https://github.com/DaqBang/KetickGameHub/actions/runs/51157633579) |
| 9 | [QR Instant Join](phase9-join.md) melalui HTTP LAN, PIN dan sesi v2 berkongsi lapan tempat | [CI main a146bf1](https://github.com/DaqBang/KetickGameHub/actions/runs/51161982564) |
| 10 | [Arena](../tv/src/main/assets/tv/arena.js), keputusan TV dan telefon, bunyi serta ujian semua saiz kumpulan | [CI cabang](https://github.com/DaqBang/KetickGameHub/actions?query=branch%3Afeature%2Fphase-10-classics-remastered) |

## Galeri Chromium 1920 × 1080

| Classic | Paparan TV | Keputusan |
|---|---|---|
| Ketick Quiz | [Pentas soalan](classics/quiz.jpg) | [Podium](classics/quiz-results.jpg) |
| Ketick Rush | [Arena refleks](classics/buzz.jpg) | [Podium](classics/buzz-results.jpg) |
| Ketick Draw | [Studio dan tekaan](classics/draw.jpg) | [Podium](classics/draw-results.jpg) |
| Ketick Impostor | [Giliran petunjuk](classics/impostor.jpg) | [Podium](classics/impostor-results.jpg) |
| Ketick Ghost Hunter | [Gelombang dan nyawa](classics/ghost.jpg) | [Podium](classics/ghost-results.jpg) |
| Ketick Racing | [Peta dan bintang](classics/carar.jpg) | [Podium](classics/carar-results.jpg) |

Jana semula dengan `UPDATE_CLASSICS=1 python3 tests/classics-browser.py` dari akar repo. Chromium memaparkan UI sebenar dengan lapan pemain simulasi, jam ujian dan input berskrip. Untuk galeri, skrip memanggil `Hub.endGame()` selepas aksi contoh. Ujian pusingan penuh dijalankan berasingan. Tiada rakaman fizikal atau ukuran prestasi perkakasan.

## Pelaksanaan dan bukti tempatan

Intro dan transisi berjalan serentak dengan permainan. Hub kekal mengawal masa, input dan markah. HUD membaca masa sedia ada dan podium menggunakan kedudukan yang sama dengan Controller. Web Audio menjana motif setiap permainan secara luar talian jika dibenarkan. Browser LAN menyokong Quiz, Rush, Draw dan Impostor. Kamera dan gerakan penuh Ghost Hunter serta Racing memerlukan APK.

| Ujian | Keputusan |
|---|---|
| security.test.cjs dan modular-core.test.cjs | 40 semakan keselamatan, 45 kombinasi sah bagi 1–8 pemain, 266 pusingan, 80 sambungan semula, replay, RTT simulasi dan timeout lulus |
| quality.test.cjs dan controller.test.cjs | 12 ujian lulus termasuk 800 penggantian sambungan, 16,000 kemas kini posisi, validasi AR, 120 kitaran keluar, migrasi hos dan pemulihan setiap Classic |
| neon-browser.py dan controller-browser.py | Chromium lulus navigasi launcher, input dan keputusan enam permainan dalam potret dan landskap serta sambungan semula |
| classics-browser.py | 12 paparan dan satu seri lapan nama panjang pada 720p, 1080p dan 2160p lulus semakan geometri. Mod kurang gerakan dan ringan diuji pada enam permainan |
| Gradle dan check-android.py | 8 ujian JVM TV dan 4 Controller lulus. Lint 0 ralat dan 5 amaran. Dua APK debug lulus semakan aset dan tandatangan |
| Instant Join | Pelayan JVM dengan tiga browser dan lima klien simulasi protokol Android, penolakan pemain kesembilan dan pemulihan Quiz. Chromium tempatan, WebKit melalui CI |

## Syarat sebelum komersial

- [Hutang teknikal dan daftar RB](../TECHNICAL_DEBT.md) kekal berkuat kuasa. Ganti key lama, sahkan tandatangan release, migrasi data, sandaran luar talian dan [latihan rollback](backup-rollback.md). Kekalkan backup/v0.2.0-baseline.
- HTTP dan WebSocket LAN masih cleartext. Hadkan kepada rangkaian dipercayai. Sahkan identiti TV, enkripsi, perlindungan token, kawalan trafik dan semak semula replay v2 serta skor AR yang dilapor klien.
- Pemilik menangguh ujian peranti untuk merge pembangunan. Sebelum release, uji TV, remote, Android, iPhone, QR, Wi-Fi, kamera, sensor, haptik, latensi, FPS, CPU dan RAM termasuk sesi dua jam.
- Lengkapkan audit lesen, privasi dan pengedaran. Semak lima amaran lint dan panduan pemasangan release sebelum edaran.
