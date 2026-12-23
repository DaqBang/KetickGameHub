# Milestone C · Godot dan permainan gerakan

**Laporan penyiapan pembangunan, 0.3.3-dev (15), dalam semakan.** Skop Fasa 11–14 meliputi enjin kedua, input gerakan dan tiga permainan Godot. [CI main selepas PR #16](https://github.com/DaqBang/KetickGameHub/actions/runs/51329196708) lulus pada `2bdf27e` sebelum Fasa 14. Penanda aras TV fizikal masih terbuka mengikut polisi pemilik. Fasa 15 belum dimulakan.

## Katalog dan seni bina

| Fasa | Kandungan | Pemain |
| --- | --- | --- |
| Classic | Quiz `quiz`, Rush `buzz`, Ghost Hunter `ghost`, Racing `carar` | 1–8 |
| Classic | Draw `draw` dan Impostor `impostor` | 2–8 dan 3–8 |
| [11](phase11-godot.md) | Neon Arena `neon3d`, demo Godot 4.4.1 | Seorang hos mengawal |
| [12](phase12-motion.md) | Sensor Android, kalibrasi, profil STEERING, SPORTS dan AIM | Mengikut pengawal |
| [13](phase13-kart.md) | Ketick Kart 3D `kart3d`, tiga pusingan di Skyline Circuit | 1–8 |
| 14 | Motion Bowling `bowl3d`, sepuluh frame bergilir | 1–8 |
| 14 | Ghost Hunter 3D `hunt3d`, tiga gelombang koperatif | 1–8 |

GameServer Kotlin dan SessionManager TV mengekalkan satu kumpulan lapan sesi v2 untuk APK dan QR LAN. [Seats](../tv/src/main/assets/tv/core/kart.js) mengikat sesi sah kepada slot ketika mula. Pertukaran hos tidak memindahkan slot. Penyertaan baharu menunggu permainan seterusnya. Sambungan semula sah mendapat revisi UI baharu dan snapshot terkini. Aktiviti persendirian `:arena` menggunakan adapter Fasa 11, Messenger dan pemalam KetickInput. Back kembali ke lobi. OK menutup podium. Proses yang dimatikan tidak menjamin pemulihan perlawanan.

Untuk Fasa 14, UI menghantar `action:[epoch,x,y,fire,tvStamp]`. Pengesahan mengikat sambungan, sid, seq dan round sebelum menyemak lima integer, giliran atau gelombang dan umur maksimum 250 ms dengan toleransi masa depan 25 ms. Paksi terhad kepada ±100. Bowling memerlukan kuasa 10–100 dan hanya pemain aktif boleh melepaskan bola. Sela minimum 35 ms untuk sampel biasa dan 250 ms untuk tindakan. Tiada slot, pin, tangkapan, keputusan atau markah diterima daripada telefon.

[ActionSamples](../tv/src/main/java/com/ketick/gamehub/tv/EngineAdapter.kt) menyimpan lapan nilai. Bit 17 ke atas membawa epoch, bit 16 membawa tindakan sekali baca, dua bait bawah membawa paksi ditambah 100. Nilai sifar menandakan putus atau luput. Jeda mengosongkan penimbal. [Godot](../godot/sports.gd) menyemak semula epoch dan keadaan permainan pada 60 langkah simulasi sesaat. Snapshot peribadi setiap enam langkah dan semasa tamat membawa markah, frame atau gelombang, giliran atau tangkapan, epoch, baki saat dan status bola atau kuota.

## Cara bermain

Pasangkan telefon dengan PIN melalui APK semasa atau QR. Pilih permainan dalam **Party Play**. QR LAN menggunakan sentuhan. Tetapan TV mengawal audio, gerakan dan mod ringan.

**Motion Bowling.** Pegang telefon dengan kukuh. Gunakan gerakan terkawal. Jangan sekali-kali membaling telefon. Leret ke atas dengan sedikit arah kiri atau kanan dan lepaskan. Jarak menegak mengawal kuasa. Pada APK serasi, pilih Arm swing dan gunakan satu ayunan kecil terkawal. Gerakan mengikut pengesan SPORTS Fasa 12. Setiap pelepasan memerlukan pengaktifan semula. Leret untuk mengambil alih.

Simulasi lorong menggunakan perlanggaran cakera, pemindahan momentum dan geseran bagi sepuluh pin. Pin jatuh dikeluarkan daripada balingan berikutnya. Strike menunggu dua balingan bonus dan spare menunggu satu. Frame akhir memberi bola tambahan mengikut jatuhan. Papan markah hanya menjumlahkan frame yang bonusnya sudah diketahui. Bola yang sedang bergerak terus dikira apabila pemain terputus. Had setiap balingan ialah 30 saat. Apabila pemain aktif terputus, baki masa dihadkan kepada 10 saat. Sesi yang kembali boleh bermain dalam masa itu. Masa tamat dikira kosong supaya giliran tidak tergantung.

**Ghost Hunter 3D.** Seret retikel dan tekan FIRE atau pilih Motion aim pada APK serasi. Recenter menetapkan pusat. Setiap gelombang memberi 30 saat untuk menangkap 5, 7 atau 9 hantu ditambah bilangan pemain awal. Kelajuan, bilangan sasaran dan ketepatan yang diperlukan meningkat. Setiap tangkapan memberi 100, 200 atau 300 mata individu mengikut gelombang dan menaikkan kiraan pasukan. Sasaran yang ditangkap hilang satu saat. Kegagalan mencapai kuota menamatkan perlawanan. Kuota tidak berubah jika pemain terputus.

## Bukti automatik

| Lapisan | Bukti tempatan |
| --- | --- |
| Node | 40 semakan keselamatan, 45 kombinasi Classic dengan 266 pusingan, 80 resume dan 20 ujian termasuk tekanan 800 pertukaran sesi serta 16,000 kemas kini |
| Godot headless | 12 kitaran Arena, enam kitaran adegan Kart, 1–8 pelumba dan 16 perlawanan Fasa 14 hingga keputusan serta semakan bilangan nod selepas keluar |
| Peraturan | Permainan sempurna 300, semua spare 150, gutter, bonus frame akhir, masa tamat, penolakan giliran lama, sasaran bergerak, tembakan berulang, kuota, kalah dan menang |
| Pengawal | Chromium, dua orientasi, swipe dibatalkan, pelepasan, SPORTS dan AIM sintetik. JoinTest menggunakan HTTP dan WebSocket JVM dengan penerima Android serta keadaan permainan simulasi. CI turut menjalankan WebKit |
| Android | 14 ujian TV, 10 Controller, lint 0 ralat dan 6 amaran. Kandungan APK dan tandatangan debug disemak |
| APK tempatan | TV universal 119,523,383 bait untuk arm64-v8a, armeabi-v7a, x86 dan x86_64. Controller 2,970,780 bait |

Lihat [workflow](../.github/workflows/build.yml) untuk arahan ujian dan binaan. Jalankan `godot --path godot -- --bowling` dan seret tetikus ke atas atau `godot --path godot -- --hunt` dan klik sasaran untuk sesi solo desktop. Gunakan `bash tests/godot.sh` untuk simulasi tanpa paparan.

## Render desktop dan had

Tangkapan 1280×720 menggunakan Compatibility, Xvfb dan Mesa llvmpipe. [Skrip](../godot/sports_test.gd) memacu model sebenar dengan input sintetik untuk lapan pemain. Jalankan `godot --path godot --audio-driver Dummy --script res://sports_test.gd -- --capture` untuk PNG dalam `user://`. Gunakan `UPDATE_CLUB=1 python3 tests/motion-browser.py` selepas binaan ujian Kotlin dengan KETICK_GODOT ditetapkan untuk skrin telefon Chromium.

| Permainan | Permainan lapan pemain | Keputusan | Pengawal |
| --- | --- | --- | --- |
| Bowling | ![Lorong](club/bowling.png) | ![Podium](club/bowling-results.png) | ![Bowling](club/bowl3d-844.png) [Potret](club/bowl3d-390.png) |
| Ghost Hunter 3D | ![Rumah agam](club/hunt.png) | ![Podium](club/hunt-results.png) | ![Hunter](club/hunt3d-844.png) [Potret](club/hunt3d-390.png) |

| Sampel desktop | Draw calls | Nod |
| --- | ---: | ---: |
| Bowling | 213 | 179 |
| Podium Bowling | 151 | 269 |
| Ghost Hunter 3D | 301 | 252 |
| Podium Ghost Hunter 3D | 184 | 378 |

Semua model dan bunyi permainan baharu dijana secara prosedur tanpa aset rangkaian. Satu viewport dikongsi. Mod ringan mengurangkan gerbang, bintang dan hiasan podium. Reduced motion menetapkan kamera lorong dan mengurangkan animasi kosmetik. Sampel desktop tidak mengesahkan FPS, prestasi atau suhu TV. Sebelum pelepasan komersial, sahkan Binder/JNI, sensor, haptik, Wi-Fi lapan peranti, keselamatan gerakan, profil prestasi, signing produksi dan keselamatan akhir termasuk had cleartext LAN. Ujian peranti fizikal ditangguh atas arahan pemilik. [Daftar risiko](../TECHNICAL_DEBT.md) · [Rollback](backup-rollback.md).
