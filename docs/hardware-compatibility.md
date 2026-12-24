# Hotfix 14.1 · Android TV · 0.3.4-dev

## Laporan pemilik yang masih terbuka

Sharp AQUOS-TVX19A, nama produksi SHARP BG/BE/CG, Android TV OS 11, firmware v3000, kernel 4.9.243+. Anggaran RAM sekitar 1 GB belum disahkan. Classic berfungsi. Godot memaparkan “3D unavailable · Check memory and OpenGL ES 3 support”.

Kod lama menolak semua peranti dengan `isLowRamDevice=true`, memerlukan GLES deklarasi ≥3, menyemak hanya `project.godot` dan menggunakan mesej yang sama bagi kegagalan semasa startup. Mesej itu tidak membuktikan RAM atau GPU ialah puncanya. [CI main selepas PR #17](https://github.com/DaqBang/KetickGameHub/actions/runs/51334101955) lulus sebelum kerja ini. Belum ada pengesahan hotfix pada Sharp.

## Semakan pada TV

1. Gunakan GameHub-TV.apk versi debug 0.3.4-dev (16) daripada artifak PR. Buka **Settings → Hardware Diagnostics**. Pilih **Refresh** dan tunggu probe selesai. Rekod paparan ini sebelum percubaan. PIN dan alamat LAN disembunyikan pada halaman ini. Laporan kekal setempat, tanpa ID Android, serial, MAC, token atau log exception. Hanya pilihan mod dan mesej kegagalan tetap disimpan untuk diagnostik ini.
2. Jika syarat dipenuhi, pasangkan telefon menggunakan PIN dalam Party Play. Cuba **Settings → Neon Arena · Tech demo**, keluar dengan Back dan cuba permainan daripada **Game Library → Next-Gen**. Mode Auto memilih Ultra Lite pada peranti terhad. Mode Ultra Lite juga boleh dipilih secara manual tanpa memintas syarat pelancaran.
3. Jika gagal, kembali ke diagnostik dan rekod Engine startup, Last failure serta bacaan RAM semasa. Last failure kekal selepas kejayaan seterusnya. Jika tekanan memori tinggi, tutup aplikasi lain dan ulang Refresh. Jangan paksa pelancaran pada peranti GLES 2.
4. Pastikan Classic masih boleh dimainkan dan telefon boleh menyambung semula. Catat permainan, mod, hasil dan sebarang penutupan aplikasi. Jangan kongsi skrin yang mendedahkan PIN atau maklumat rangkaian.

[Contoh simulasi diagnostik](launcher/diagnostics-simulation.jpg) · [Game Library dalam pelayar ujian](launcher/library.jpg). Kedua-dua gambar ialah render Chromium. Data simulasi tidak berasal daripada Sharp.

## Keputusan pelancaran

[Hardware.kt](../tv/src/main/java/com/ketick/gamehub/tv/Hardware.kt) menyemak aset projek dan skrip runtime serta dua fail dalam direktori pustaka asli ABI proses. Gradle menggunakan pengekstrakan JNI. Ujian APK memeriksa keempat-empat ABI. Fail hadir tidak menjamin linker berjaya.

Probe EGL berjalan pada thread berasingan. Ia mengikat pbuffer 1×1, membaca versi GL, vendor dan renderer serta melepaskan sumber. Konteks ES2 hanya untuk diagnosis apabila ES3 gagal. Deklarasi ES2 atau konteks sebenar di bawah 3 menghalang 3D. Deklarasi tidak diketahui masih memerlukan probe ES3 yang berjaya. Kegagalan EGL dan semakan belum selesai menyekat pelancaran. Probe kecil tidak menjamin surface Godot sebenar.

[Capability](../tv/src/main/java/com/ketick/gamehub/tv/Compatibility.kt) menilai semula RAM sebelum setiap pelancaran. Tiada pelancaran semasa tekanan memori, bacaan tidak sah atau RAM tersedia kurang daripada maksimum antara 320 MiB dengan ambang OS ditambah 192 MiB. Angka ini ialah dasar awal konservatif yang perlu dinilai pada perkakasan. Klasifikasi low-RAM, jumlah di bawah 1536 MiB atau tersedia di bawah 512 MiB memilih Ultra Lite secara automatik apabila syarat lain lulus.

Godot 4.4.1 Compatibility kekal dalam proses persendirian `:arena`. Untuk Ultra Lite, Intent GodotActivity membawa argumen `--resolution 1280x720 --max-fps 30` sebelum startup. Android boleh mengabaikan saiz tetingkap. Skrip permulaan kemudian menetapkan satu viewport 720p, had render 30 FPS dan MSAA dimatikan sebelum pembinaan adegan. Langkah fizik kekal 60 Hz. Bahan tanpa pencahayaan, geometri lebih ringkas, kurang hiasan, tanpa bayang dan pengurangan penggunaan tekstur sky menggantikan kerja visual tambahan. WebView mengosongkan cache memori selepas paparan launcher diganti dan mengekalkan penghala sesi v2. Tiada ukuran FPS atau penjimatan RAM TV dibuat.

Kategori kegagalan meliputi GLES, EGL, memori, aset, pustaka asli, timeout (20 saat biasa, 35 saat Ultra Lite), penamatan child dan ralat inisialisasi lain. Ralat linkage yang dilaporkan semasa onCreate berbeza daripada kegagalan proses tanpa maklumat. Penamatan mengejut tidak dianggap bukti OOM. Adapter menolak callback generasi lama dan kembali ke lobi apabila proses utama masih hidup. OS boleh membunuh kedua-dua proses di bawah tekanan yang teruk.

## Kontrak fallback masa depan

`LegacyGameAdapter` melanjutkan EngineAdapter dengan gameId dan offerInput untuk slot, revisi, arahan terhad serta masa monotonik. Versi 2D atau 2.5D memerlukan pelaksanaan sebenar, pemetaan input khusus dan ujian peraturan serta keputusan sebelum didaftarkan. Katalog perlu memilih satu adapter sahaja sebelum mula, menggunakan identiti sesi sedia ada, menyemak pemilikan slot, masa dan revisi, kemudian memanggil pause, resume, stop dan dispose. TV kekal pemilik keputusan. Tiada server baharu atau pemindahan markah daripada klien. Tiada adapter legacy didaftarkan dalam binaan ini.

## Bukti dan had

CompatibilityTest menguji keadaan RAM, GLES, EGL, aset, pustaka, startup, timeout dan penamatan proses simulasi. tests/godot.sh menggunakan Godot 4.4.1 untuk Arena, Kart, Bowling dan Ghost Hunter serta empat pelancaran Ultra Lite headless. tests/hardware-browser.py menggunakan jambatan sintetik. CI menjalankan regresi Classic, v2, Chromium, WebKit, ujian JVM, lint dan pengesahan APK. Skrip library_covers.gd menjana tiga imej WebP daripada adegan asal dan dikecualikan daripada APK. [Rollback](backup-rollback.md). Ujian pemacu sebenar, Binder/JNI, kawalan fizikal, signing produksi dan keselamatan akhir kekal terbuka.
