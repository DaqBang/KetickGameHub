# QR Instant Join · 0.2.8-dev

## Cara masuk

1. Buka Home atau Party Play pada TV. Sambungkan telefon dan TV ke LAN yang sama. Internet tidak diperlukan.
2. Imbas QR atau taip alamat **http://** lengkap dengan port daripada **Join in browser**. Jangan gunakan port APK untuk browser. Jika kod hilang, semak rangkaian TV. Jika alamat bertukar atau TV dimulakan semula, imbas kod terkini.
3. Isi nama, pilih avatar dan masukkan enam digit PIN TV. Tekan **Sertai TV**. Maksimum lapan pemain termasuk pengguna APK. Selepas sepuluh kegagalan PIN dalam satu minit, tunggu sehingga sekatan tamat.
4. Kekalkan tab semasa sambungan terganggu. Apabila TV masih menyimpan sesi, controller mengambil semula skrin semasa dan SID baharu. Jika sesi tamat, masukkan PIN terkini. Rangkaian tetamu dengan pengasingan klien boleh menyekat akses.

## Galeri Chromium

Tangkapan UI sebenar daripada ujian JVM tempatan. QR menggunakan alamat dan port pelayan ujian semasa rakaman. PIN ialah data ujian. Alamat dalam gambar tidak boleh digunakan untuk sesi baharu.

| TV | Browser |
|---|---|
| [Home dan QR](join/home.jpg) | [Pairing](join/pairing.jpg) |
| [Party Play](join/party.jpg) | [Quiz](join/quiz.jpg) |
| [Lapan pemain](join/full.jpg) | [Draw landskap](join/draw.jpg) |
| [Penolakan pemain kesembilan](join/rejected.jpg) | [Sambung semula](join/reconnect.jpg) |

## Reka bentuk dan sempadan keselamatan

- TV memilih alamat IPv4, mengutamakan Wi-Fi atau Ethernet, dan menyemak perubahan setiap dua saat. ZXing mengkodkan URL sahaja. Pelayan HTTP menggunakan port yang diberikan sistem. UI tidak memaparkan QR sebelum HTTP dan WebSocket tersedia.
- `JoinServer.kt` menerima GET HTTP/1.1 dengan Host sepadan. Pemetaan tepat kepada aset APK tetap tanpa penyahkodan laluan, akses cakera bebas, senarai direktori, parameter atau endpoint rahsia. Had termasuk 8 KiB pengepala, empat pekerja, 16 giliran, tamat masa sambungan dan belanjawan 80 permintaan/s dengan kapasiti 240. CSP mengehadkan sambungan kepada endpoint TV dan menyekat bingkai serta worker.
- `browser.js` menggunakan WebSocket sebenar di `/join` dan Origin HTTP TV yang tepat. Laluan APK `/` hanya untuk sambungan tanpa Origin. Klien bukan browser boleh membentuk pengepala sendiri. Identiti tetap disahkan melalui `HubSecurity` dan `SessionManager`. Kedua-dua laluan menggunakan penghala v2 yang sama, maksimum 16 socket termasuk sesi menunggu, timeout pairing 10 saat, teks 32 KiB, had kadar setiap socket dan global, skema input, SID, nombor urutan dan semakan pusingan.
- ID rawak browser dan token TV disimpan dalam sessionStorage tab atau memori jika storan disekat. PIN tidak ditulis ke storan browser. Tiada jambatan Android atau pengangkutan BroadcastChannel dalam bundle web.
- **Gunakan LAN dipercayai sahaja.** HTTP dan WS tidak menyulitkan trafik atau membuktikan identiti TV. Pihak yang boleh memintas trafik boleh membaca PIN, token dan peranan rahsia atau menggantikan kod. Jangan dedahkan port ke Internet. Keselamatan pengangkutan, signing produksi dan validasi fizikal wajib sebelum komersial.
- Quiz, Rush, Draw dan Impostor berkongsi input Phase 8. Ghost Hunter guna leret, kayu ria dan tembak. Racing guna pandangan tetap dan stereng sentuh. Tiada permintaan kamera, gerakan, getaran native atau service worker dari browser. Gunakan APK Android untuk AR dan gerakan penuh. Penskoran dan semakan TV tidak berubah.

## Ujian

`JoinTest` menguji pengekodan dan penyahkodan QR, URL, Origin serta HTTP. Tetapkan KETICK_PYTHON untuk menjalankan integrasi. `tests/instant-browser.py` menyambungkan halaman TV Chromium kepada pelayan Kotlin melalui paip ujian yang menggantikan panggilan WebView. Tiga tab menggunakan HTTP dan WS sebenar. Lima klien simulasi menggunakan laluan protokol APK. Ujian memanjangkan sela retry untuk rakaman dan mempercepat transisi pusingan. Tiada peranti fizikal terlibat.

```sh
python3 -m venv /tmp/join-qa
/tmp/join-qa/bin/pip install playwright==1.52.0 websockets==15.0.1 Pillow==11.3.0
/tmp/join-qa/bin/python -m playwright install --with-deps webkit
export KETICK_PYTHON=/tmp/join-qa/bin/python KETICK_WEBKIT=1
gradle testDebugUnitTest --rerun-tasks lintDebug :tv:assembleDebug :controller:assembleDebug --no-daemon
python3 tests/check-android.py
```

Perlu Chromium atau Google Chrome pada PATH. Tanpa KETICK_WEBKIT, semua tab menggunakan Chromium. Untuk rakaman baharu tetapkan UPDATE_JOIN=1. Ujian browser desktop tidak mengesahkan Safari iPhone, Android fizikal atau imbasan melalui kamera. [Rollback](backup-rollback.md) kekal tersedia.
