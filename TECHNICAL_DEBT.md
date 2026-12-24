# KetickGameHub — Technical Debt & Release Gates
Audit 2026-12-21, main `424505a9c9e66fca7125da9675d328b4447117d7`. [Masterplan](MASTERPLAN.md) · [Progress](PROGRESS.md).
Status: OPEN = belum ditutup; PARTIAL = mitigasi ada, bukti/risiko masih tertunggak. Keutamaan ialah triage projek, bukan skor CVSS. Semua item RB ialah release blocker; merge pembangunan bukan pelepasan blocker. Sasaran fasa di bawah ialah cadangan penjadualan, bukan kelulusan kerja.

## Hotfix 14.1 · Sharp AQUOS-TVX19A · OPEN

Classic berfungsi tetapi pemilik melaporkan pelancaran Godot gagal pada Android TV 11 v3000. RAM sekitar 1 GB belum disahkan. [Prosedur pengesahan dan dasar memori](docs/hardware-compatibility.md). Rekod bacaan sebenar, kejayaan atau kategori kegagalan, pulih ke Classic dan penggunaan memori berulang. Probe EGL kecil tidak menjamin surface sebenar atau kestabilan pemacu. Had memori memerlukan ukuran fizikal. Prestasi, Binder/JNI, signing produksi dan keselamatan akhir kekal terbuka.

## Fasa 14 · Motion Sports dan Ghost Hunter 3D (merged PR #17)

[Milestone C](docs/milestone-c.md) merangkumi bukti simulasi, render desktop dan binaan debug. Profilkan penggunaan GPU, RAM, haba dan kadar bingkai pada TV sebenar. Uji JNI, Binder, D-pad, pemulihan fokus, audio, haptik, ambang ayunan selamat, kepersisan AIM dan latensi lapan telefon. Tentukan pelarasan kuota koperatif dan masa giliran melalui ujian keluarga. Sesi aktif tidak disimpan selepas proses Godot mati. Selesaikan signing produksi, semakan keselamatan akhir dan migrasi Actions yang deprecated sebelum komersial. Ujian fizikal menunggu pemilik dan tidak menghalang merge pembangunan.

## Fasa 13 · Ketick Kart 3D (merged PR #16)

Uji pertukaran proses melalui Binder/JNI, D-pad, haptik, latensi STEERING, lapan telefon pada Wi-Fi sebenar, kehilangan fokus dan pemulihan selepas TV tidur apabila pemilik bersedia. Profil penggunaan RAM, haba dan kestabilan bingkai pada TV kelas rendah masih terbuka. Kamera tunggal menghadkan pandangan pelumba di belakang. Ujian desktop dan input sintetik tidak mengesahkan prestasi Android. Signing produksi dan audit keselamatan akhir kekal syarat komersial.

## Fasa 12 · Motion Engine (merged PR #15)

[Jejak sintetik](docs/phase12-motion.md) belum mengesahkan ketepatan orientasi, gangguan magnet, kadar sensor OEM, putaran skrin, penggunaan bateri, latensi atau kadar positif palsu sebenar. Semak ambang pengesan sukan dan drift menggunakan peranti selepas pemilik bersedia. QR LAN kekal sentuhan. Uji sambungan semula, sensor tidak stabil, WebView dan Binder/JNI dengan TV fizikal sebelum komersial. Enam amaran lint tempatan, signing produksi dan keselamatan akhir kekal terbuka.

## Fasa 11 · Godot (merged PR #14)

TD-11 PARTIAL — [Neon Arena](docs/phase11-godot.md) dibina untuk TV. Semak kos APK debug universal (~114 MiB tempatan), cold start, memori dua proses, throttling WebView semasa Activity lain aktif, kitaran Binder/JNI, kematian proses dan pemulihan fokus Back. Enam amaran lint tempatan meliputi Wi-Fi, orientasi, banner dan backup. Semak semula pengecualian SystemFacade jika menaik taraf AAR. Uji sokongan GLES, ABI, keserasian saiz halaman native dan pengedaran per ABI sebelum release. Pengesahan peranti ditangguh oleh pemilik. Signing produksi, audit lesen dan keselamatan akhir kekal wajib.

## Fasa 10 · Ketick Classics Remastered (merged PR #13)

[Simulasi Milestone B](docs/milestone-b.md) menguji susun atur, masa permainan dan pelepasan sumber. TD-07 masih memerlukan profil RAM, FPS, audio dan kamera pada WebView TV serta telefon sebenar. Uji nama panjang, seri, overscan, mod ringan dan pertukaran aplikasi pada peranti. Lima amaran lint tempatan kekal (TV 4, Controller 1). Semak semula sebelum release. Penangguhan peranti hanya untuk pembangunan. Semua gate komersial kekal.

## Fasa 9 · QR Instant Join (merged PR #12)

PARTIAL — [Ujian browser melalui pelayan JVM](docs/phase9-join.md) tidak membuktikan keserasian Android atau iPhone fizikal. Uji QR pada jarak TV sebenar, akses LAN Safari, perubahan IP, VPN, Wi-Fi tetamu, tidur dan sambung semula apabila pemilik bersedia. LAN memerlukan IPv4 yang boleh dicapai dan komunikasi antara klien. Semakan Host dan Origin tidak melindungi daripada pengintip LAN atau penukaran respons HTTP. RB-02 kekal terbuka untuk HTTP dan WebSocket.

## Fasa 8 · Smart Controller (merged PR #11)

PARTIAL — [Simulasi Chromium](docs/phase8-controller.md) menguji input, pertukaran orientasi dan sambungan semula. Pengesanan sensor Android tidak menjamin aliran orientasi WebView. Apabila pemilik bersedia, uji kebenaran kamera, ketepatan paksi dan drift ketika berputar, getaran pada beberapa jenis motor, multi-touch sebenar, gangguan aplikasi dan LAN pada telefon. Semak juga kebolehbacaan pada paparan kecil dan penggunaan kuasa. Semua ujian peranti ditangguh untuk merge pembangunan. Validasi fizikal, signing produksi dan hardening keselamatan kekal syarat komersial.

## Fasa 7 · Premium TV Launcher (merged PR #10)

[Regression Chromium](docs/phase7-launcher.md) menguji layout dan fokus. Perbandingan berskala mungkin tidak mengesan perubahan teks kecil. Status LAN berdasarkan alamat IPv4 dan port pelayan. Semak pertukaran Wi-Fi, multicast, VPN, remote sebenar, overscan dan kos render 4K apabila pemilik bersedia. Signing produksi, validasi fizikal dan keselamatan akhir kekal gate komersial.

## Fasa 6 · Ketick Neon (merged PR #9)

[Studio dan ujian Chromium](docs/phase6-neon.md) menggunakan symlink Git. Sokongan checkout Windows tanpa symlink belum disahkan. Ukur penggunaan memori tekstur, FPS, overscan, keserasian WebView dan audio remote pada peranti apabila pemilik bersedia. Validasi fizikal dan semua gate keselamatan produksi kekal sebelum komersial. Tiada syarat ujian fizikal untuk merge pembangunan.

## Fasa 5 · merged PR #8

Fasa 4 merged PR #7. Jadual audit di bawah merekod keadaan sebelum Fasa 4. TD-05/06 dilaksanakan bagi diagnostik beredaksi, lint, ujian JVM dan simulasi. TD-01/07 kekal terbuka bagi flood LAN sebenar, CPU/RAM/FPS, latency dan soak peranti. Tujuh amaran lint tempatan meliputi orientasi, Wi-Fi TV, banner dan polisi backup. TD-08 kini ada [prosedur](docs/backup-rollback.md), sandaran offline dan drill belum disahkan. RB-04/05 ada regression replay dan AR, pengesahan anti-cheat produksi masih diperlukan. RB-06 ditangguh mengikut pemilik dan bukan gate merge pembangunan. Semua keperluan fizikal dan keselamatan produksi kekal sebelum release komersial.

## Perubahan Fasa 4

[Multiplayer v2](docs/phase4-multiplayer.md) menangani RB-04 bagi perintah selepas pairing, TD-02 bagi checkpoint markah, TD-03 bagi migration dan TD-04 bagi versi wajib. TD-05 kini ada RTT. RB-08 dikemas kini dalam README. Bukti simulasi dalam PROGRESS.md. Penerimaan peranti, perlindungan token tersimpan, transport dan signing produksi kekal terbuka untuk semakan komersial. Jadual berikut ialah rekod risiko asal.

## Release blockers
| ID | Keutamaan / status | Isu dan bukti | Acceptance penutupan |
|---|---|---|---|
| RB-01 | Kritikal / OPEN | Key lama pernah terdedah, masih di backup/history. Main tiada fail key; verifyProductionSigning ada, belum ada bukti key/release baharu. | Jana key baharu di luar repo, backup terenkripsi, verify kedua-dua signed release APK dengan apksigner; rekod public certificate SHA-256 sahaja. Jangan guna key lama. |
| RB-02 | Kritikal / OPEN | GameServer WebSocket tanpa TLS; kedua-dua manifest membenarkan cleartext. PIN/token terdedah pada LAN bermusuhan. | Transport encrypted dengan trust model yang diuji; tiada downgrade plaintext untuk production. |
| RB-03 | Tinggi / OPEN | TV identity belum authenticated secara kriptografi; discovery/IP sahaja tidak membuktikan TV sebenar. | Pairing mengesahkan identiti TV, tolak fake TV/MITM, uji reconnect/rotation. |
| RB-04 | Tinggi / OPEN | Protocol router/security schema tiada session/round ID dan sequence replay guard. | Tolak duplicate, stale, out-of-order input mengikut kontrak; ujian regression dan reconnect. |
| RB-05 | Tinggi / PARTIAL | AR hit/hurt/star dilapor client; guard done bukan anti-cheat lengkap. | TV authoritative validation dan ujian input palsu, duplicate, timing/score invariants. |
| RB-06 | Tinggi / PARTIAL | Ujian fizikal Fasa 2 awal dilapor lulus; checklist Fasa 3 ditanda 10/10, tiada device evidence terperinci atau retest khusus final Fasa 2. | Rekod peranti/OS, commit/APK, hasil enam game, 8 pemain, reconnect, offline, D-pad, kamera/sensor, malformed/oversized messages dan WebView isolation. |
| RB-07 | Tinggi / OPEN | Signature migration: debug .dev ID berasingan; production ID asal, key baharu tidak boleh update APK lama terus. Debug CI key mungkin berbeza antara run. | Pelan migration/install/rollback dan data preservation diuji; jangan uninstall baseline tanpa backup. |
| RB-08 | Tinggi / OPEN | README masih menyuruh guna key lama dan menyatakan upgrade in-place, hello tanpa PIN/token; panduan tambah game tidak menyebut allowlist security. | Betulkan README dan panduan dev/release, pairing dan schema registry; jangan ulang password lama. |
| RB-09 | Tinggi / OPEN | Dependency/license/privacy/distribution readiness belum diaudit penuh. | Audit dependencies, licensing, privacy/camera/AI data dan syarat distribution; lulus Fasa 20. |

## Technical debt / cadangan backlog
| ID | Keutamaan | Penemuan atau cadangan | Sasaran cadangan |
|---|---|---|---|
| TD-01 | Tinggi | Global PIN failure budget dan global rate budget boleh menjejaskan pemain sah ketika flood; 10s unauth timeout sudah ada. Uji fairness, churn dan resource exhaustion. | Fasa 4/5 |
| TD-02 | Tinggi | SessionManager menyimpan state dalam memori; recovery selepas process/TV restart belum dijamin. | Fasa 4 |
| TD-03 | Tinggi | Host kini first-online, boleh kembali kepada host lama selepas reconnect; perlu kontrak migration dan state snapshot yang jelas. | Fasa 4 |
| TD-04 | Tinggi | Tiada protocol version negotiation; registry masih bergantung pada allowlist 6 ID dalam security.js. | Fasa 4/18 |
| TD-05 | Sederhana | Centralized error handling, structured redacted logs, latency metrics belum lengkap. Jangan log PIN/token atau data sensitif. | Fasa 4/5 |
| TD-06 | Tinggi | CI Node regression ada, tetapi Android unit/lint, real network stress, fuzz, 8-player soak dan device matrix belum lengkap. | Fasa 5 |
| TD-07 | Sederhana | CPU/RAM/FPS, p95 latency, 2h soak dan reconnect target belum dibenchmark. | Fasa 5 |
| TD-08 | Tinggi | Backup branch disahkan; independent offline backup dan rollback drill belum ada bukti. | Fasa 5 |
| TD-09 | Sederhana | PARTIAL · QR LAN berfungsi dalam simulasi. Browser hanya sentuhan. Ujian peranti sebenar dan pengangkutan selamat masih terbuka. | Fasa 9 |
| TD-10 | Sederhana | docs/phase2-security.md ringkasan awal masih menyebut tiada idle unauth timeout, tetapi follow-up dan GameServer sudah ada 10s timeout. | Dokumentasi susulan |
| TD-11 | Sederhana | Kotlin core/Compose/Godot/SDK ialah seni bina sasaran; Fasa 3 hanya TV JS modular facade. | Mengikut masterplan |
| TD-12 | Sederhana | Dependency/security scanning dan branch protection policy belum disahkan; jangan anggap enforced. | Fasa 5/20 |

## Polisi penutupan
Simpan bukti commit, test/run ID, tarikh, reviewer dan keputusan pemilik untuk setiap item. Critical/high mesti ditutup untuk public release; pengecualian pembangunan LAN dipercayai tidak mengubah status release. Jangan hantar key/password dalam chat atau repo. Rujuk [panduan signing](docs/phase2-security.md) dan [Fasa 3](docs/phase3-modular-core.md). Tiada perubahan kod atau penyelesaian blocker dibuat dalam PR dokumentasi ini.
