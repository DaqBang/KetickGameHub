# Ketick Kart 3D · Skyline Circuit

Versi 0.3.2-dev (14) dalam semakan. [CI main Fasa 12](https://github.com/DaqBang/KetickGameHub/actions/runs/51264730744) lulus pada `64afe98` sebelum pembangunan.

## Cara bermain

1. Pasangkan 1–8 pengawal dengan PIN melalui APK semasa atau QR LAN. Pada TV pilih **Party Play → Ketick Kart 3D**. Seorang pemain menjalankan ujian masa. Grid dibekukan semasa pelancaran.
2. Tahan GAS, seret stereng kiri/kanan dan gunakan BRAKE sebelum selekoh. Brek diberi keutamaan apabila kedua-dua pedal ditekan. Pada APK dengan sensor, pilih Tilt dengan telefon dalam kedudukan neutral. Recenter menetapkan semula pusat. Sentuh stereng untuk kembali ke kawalan manual. QR menggunakan sentuhan.
3. Selesaikan tiga pusingan. D-pad kiri/kanan TV menukar perspektif. OK kembali kepada pendahulu dan keluar dari podium. Back menutup permainan. Pengawal hos juga boleh kembali ke lobi.
4. Pada desktop gunakan `godot --path godot -- --kart`, anak panah untuk memandu, Q/E untuk kamera, Enter untuk auto dan Esc untuk keluar. Mod desktop interaktif ini solo.

## Peraturan dan rendering

Godot 4.4.1 Compatibility dalam proses persendirian `:arena` menggunakan geometri prosedur asal. Kamera tunggal mengikuti pelumba aktif terdepan yang masih berlumba. Perspektif pilihan kembali ke auto apabila pelumba tamat. Satu viewport mengelakkan lapan render serentak. Pelumba di luar kamera berkongsi peta litar dan bergantung pada maklumat kedudukan di telefon. Tetapan Lightweight mengurangkan menara daripada 92 ke 42 dan membuang konfeti. MultiMesh mengumpulkan objek berulang.

[Model](../godot/race.gd) berjalan pada 60 langkah simulasi sesaat. Dua saat pengenalan dan tiga saat kiraan bermula dengan grid terkunci. Jarak sepanjang Curve3D tertutup, anjakan sisi dan arah relatif menentukan kedudukan. Stereng mempunyai bantuan selekoh. Penghadang mengurangkan kelajuan, perlanggaran sesama kart mengasingkannya secara sisi tanpa lonjakan ke hadapan. Maksimum 28 pasangan diperiksa setiap langkah.

Setiap pusingan memerlukan 12 lintasan ke hadapan mengikut turutan termasuk garisan penamat. Had 0.7 m setiap langkah melebihi gerakan maksimum 32/60 m. Lompatan tidak sah, keluar batas atau berpatah balik berterusan memulihkan kart ke checkpoint terakhir. Masa penamat diinterpolasi dalam langkah lintasan. Masa sama pada milisaat berkongsi kedudukan dengan urutan slot stabil. Baki pelumba menerima DNF selepas 360 saat atau 45 saat selepas penamat pertama, mana lebih awal. Keputusan hanya untuk perlumbaan ini.

## Sempadan sesi

- GameServer, SessionManager dan pengesahan v2 sedia ada mengikat sambungan, sid, seq dan round kepada UI peribadi. [Kart](../tv/src/main/assets/tv/core/kart.js) mengikat objek pemain kepada slot. Hos baharu tidak mengambil kart lama. Sesi baharu selepas mula hanya menunggu perlumbaan seterusnya. Sambung semula sah dalam sesi aktif memulihkan slot dengan semakan UI baharu.
- Payload input hanya menerima `drive:[steer,pedal,tvStamp]` dengan integer −100…100, −1/0/1 dan masa monotonik TV dalam ms. Had umur 250 ms, toleransi masa depan 25 ms, sela minimum 25 ms kecuali neutral. Tiada medan slot, kedudukan, markah atau keputusan daripada telefon.
- Pengawal menghantar semula keadaan setiap 60 ms. Lepas sentuhan, hilang fokus dan jeda meneutralkan kawalan. Adapter menapis generasi dan slot. Messenger memindahkan sampel ke lapan ruang terkini dengan luput 250 ms. Putus sambungan menghentikan pacuan dan membrek tanpa perlanggaran sesama kart. Proses TV yang ditamatkan tidak menjamin simpanan perlumbaan.
- Godot menghantar snapshot setiap 12 langkah dan semasa tamat. Setiap telefon menerima baris sendiri melalui kartState tanpa menggantikan kawalan yang sedang ditekan. Maklum balas haptik mengikut keupayaan dan tetapan. Arena dan enam Classic kekal berasingan.

## Bukti tempatan

| Semakan | Keputusan |
| --- | --- |
| Node | 40 semakan keselamatan, regresi Classic dan v2, 18 ujian termasuk 800 penggantian sesi dan 16,000 kemas kini |
| Godot headless | `bash tests/godot.sh` meliputi 12 kitaran Arena, grid 1–8 hingga 36 checkpoint setiap kart, stereng, brek, perlanggaran, pemulihan, seri dan enam kitaran adegan Kart |
| Chromium | Launcher, Controller, Classic, input STEERING sintetik dan sentuhan. JoinTest menggunakan pelayan JVM sebenar dengan tiga halaman telefon dan lima klien protokol asli. Penerima Android diganti dalam ujian. WebKit dijalankan dalam CI |
| Android | 13 ujian TV dan 10 Controller. Lint 0 ralat dan 6 amaran. Semakan aset dan tandatangan debug lulus |
| APK debug tempatan | TV universal 119,495,759 bait untuk arm64-v8a, armeabi-v7a, x86 dan x86_64. Controller 2,961,492 bait |
| Desktop | Xvfb Mesa llvmpipe pada 1280×720. Draw calls grid 409, perlumbaan 295, kamera pemain 401, penamat 329 dan podium 384. Nod 688 semasa perlumbaan dan 791 di podium |

Jalankan arahan dalam [workflow](../.github/workflows/build.yml) untuk membina dan mengesahkan APK. Gunakan `godot --path godot --audio-driver Dummy --script res://kart_capture.gd` untuk PNG dalam `user://`. Skrip mempercepatkan simulasi dengan pemandu ujian melalui input stereng dan pedal. `UPDATE_KART=1 python3 tests/motion-browser.py` menggunakan jejak sensor sintetik dan snapshot Godot. Skrip ujian dikecualikan daripada APK.

| Grid | Perlumbaan | Kamera pemain 8 |
| --- | --- | --- |
| ![Grid](kart/grid.png) | ![Perlumbaan](kart/race.png) | ![Pemain 8](kart/multiplayer.png) |
| Garisan penamat | Podium | Pengawal |
| ![Penamat](kart/finish.png) | ![Podium](kart/podium.png) | ![Landskap](kart/controller-844.png) · [Potret](kart/controller-390.png) |

Ujian fizikal ditangguh mengikut polisi pemilik. Prestasi Android TV, Binder/JNI sebenar, sensor dan haptik fizikal belum disahkan. Signing produksi dan audit keselamatan akhir kekal terbuka sebelum komersial.
