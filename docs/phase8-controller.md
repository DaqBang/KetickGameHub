# Smart Controller · 0.2.7-dev

Pad host menggunakan tab game, D-pad, kayu ria atau X/B untuk memilih. A menghantar `pick` untuk game yang cukup pemain. Y membuka tetapan. Pemain lain menerima skrin ikut arahan TV. Tiada arahan bahu, turbo, mikrofon atau chat. Semua aset Neon dimuatkan secara tempatan.

## Galeri Chromium

Tangkapan aplikasi sebenar dengan TV dan tiga tab controller pada mesin sama melalui BroadcastChannel. RTT hanya untuk sesi browser. Tiada kamera atau sensor fizikal digunakan. Mod AR dipaparkan dengan latar gantian. Skrin reconnect dirakam ketika sambungan simulasi ditahan sebelum retry.

| Paparan | Potret 390 × 844 | Landskap 844 × 390 |
|---|---|---|
| Pairing | [Pairing](controller/pairing-390.jpg) | [Pairing](controller/pairing-844.jpg) |
| Tetapan | [Tetapan](controller/settings-390.jpg) | [Tetapan](controller/settings-844.jpg) |
| Host | [Host](controller/host-390.jpg) | [Host](controller/host-844.jpg) |
| Quiz | [Quiz](controller/quiz-390.jpg) | [Quiz](controller/quiz-844.jpg) |
| Rush | [Rush](controller/buzz-390.jpg) | [Rush](controller/buzz-844.jpg) |
| Draw | [Draw](controller/draw-390.jpg) | [Draw](controller/draw-844.jpg) |
| Impostor | [Impostor](controller/impostor-390.jpg) | [Impostor](controller/impostor-844.jpg) |
| Undian | [Undian](controller/vote-390.jpg) | [Undian](controller/vote-844.jpg) |
| Ghost Hunter | [Ghost Hunter](controller/ghost-390.jpg) | [Ghost Hunter](controller/ghost-844.jpg) |
| Racing | [Racing](controller/carar-390.jpg) | [Racing](controller/carar-844.jpg) |
| Reconnect | [Reconnect](controller/reconnect-390.jpg) | [Reconnect](controller/reconnect-844.jpg) |

## Input dan sesi

- `input.js` menjejak pointer mengikut ID dan generasi skrin. Pembatalan tidak menembak. `smart.js` mengurus pilihan, peralihan dan pelepasan. `ctrl.js` membatalkan pen dan menyembunyikan peranan apabila fokus hilang. Draw mengekalkan satu aliran pen mengikut format TV.
- `MainActivity.kt` menyemak generasi socket sebelum menyerahkan mesej kepada WebView. Sesi yang dipulihkan menggunakan token, SID baharu dan UI daripada TV. Tiada input lama dimainkan semula.
- Android melaporkan kehadiran sensor dan motor. Browser tanpa jambatan memaparkan status tidak diketahui. Getaran ringan memendekkan denyut. Mod ringan mengehadkan resolusi kanvas AR kepada satu piksel per piksel CSS.
- Ghost Hunter menerima leretan, kayu ria dan butang A dalam mod sentuhan. Racing kekal auto-gerak dengan stereng kiri/kanan. Pusat menetapkan semula pandangan atau kedudukan karpet. Pilih sentuhan sahaja atau biarkan mod sentuhan mengambil alih selepas dua saat tanpa sampel orientasi yang sah.

## Ulang ujian

Jalankan dari akar repo dengan Node 22, Chromium, Python Playwright dan Android SDK 34 seperti workflow Build APKs.

```sh
node tests/security.test.cjs
node tests/modular-core.test.cjs
node --test tests/quality.test.cjs tests/controller.test.cjs
python3 tests/neon-browser.py
python3 tests/controller-browser.py
gradle testDebugUnitTest lintDebug :tv:assembleDebug :controller:assembleDebug
python3 tests/check-android.py
```

Gunakan `UPDATE_CONTROLLER=1 python3 tests/controller-browser.py` untuk merakam galeri baharu. Susunan soalan, pemain, kedudukan AR dan RTT berubah mengikut sesi. CI menyemak geometri serta interaksi. Ujian menggunakan transisi pusingan TV yang dipercepatkan dan menahan tamat masa Rush semasa tangkapan. [Rollback](backup-rollback.md) dan [gate komersial](../TECHNICAL_DEBT.md) kekal.
