# Fasa 5 · Automated Testing & Quality Assurance

Dari root dengan Node 22, Python 3, Java 17, Gradle 8.9 dan Android SDK 34, jalankan arahan CI berikut.

```sh
set -e
node tests/security.test.cjs
node tests/modular-core.test.cjs
node --test tests/quality.test.cjs
gradle testDebugUnitTest lintDebug :tv:assembleDebug :controller:assembleDebug --no-daemon
python3 tests/check-android.py
```

CI menghentikan penerbitan APK jika suite gagal, unit test kosong/dilangkau, lint error atau aset APK berbeza. Semak laporan android-qa dan muat turun gamehub-apks daripada run yang sama. Amaran lint perlu disemak. Polisi branch protection dikendalikan berasingan.

## Apa yang diuji

Fixture menggunakan skrip TV sebenar, DOM dan bridge tiruan serta jam maya. Enam game tamat dan kembali ke lobi dengan tiga dan lapan pemain. Stress tambahan menjalankan 100 kitaran lapan pemain, close lewat, pertukaran socket dan input posisi. Ujian meliputi replay, pong lapuk, timeout, input rosak, markah AR dan pemulihan. Kadar mesej sebenar LAN dan ketepatan sensor tidak diukur. Unit JVM menyemak rate budget serentak, alamat LAN, redaksi dan kiraan CPU.

## Diagnostik debug

Gunakan APK debug pada LAN dipercayai apabila pemilik bersedia. Jalankan pada setiap peranti dan rekod model, OS, SHA, game, bilangan pemain serta tempoh.

```sh
adb -s "$SERIAL" logcat -v threadtime -s GameHubQA:I
```

Setiap kira-kira lima saat ketika WebView aktif, cpuPct mengukur masa CPU proses aplikasi berbanding masa berlalu (100% satu teras), pssKiB ialah PSS proses aplikasi, rafFps ialah kadar callback requestAnimationFrame dan rttMs ialah sampel ping aplikasi terkini pada phone (-1 jika tiada). Proses renderer berasingan tidak termasuk dalam CPU/PSS. rafFps tidak mengukur frame yang benar-benar dipaparkan. RTT bukan masa input-ke-TV. Jangan guna sampel ini sebagai bukti p95 input. Pengukuran sendiri menambah beban. Kumpulkan bukti berasingan untuk soak dua jam, penggunaan RAM rendah, kamera, motion, Wi-Fi terputus dan reconnect.

Ralat menggunakan kod tetap sahaja. Kod tidak dikenali dipetakan ke unknown. Bilangan dilog pada kuasa dua (1, 2, 4, 8…). Jangan kongsi logcat penuh, PIN, token, payload atau data pemain. Ujian fizikal ditangguh sehingga pemilik bersedia. Ia bukan syarat merge pembangunan. Validasi fizikal dan keselamatan produksi wajib sebelum keluaran komersial.
