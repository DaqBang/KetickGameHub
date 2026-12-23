# Fasa 12 · Advanced Motion Engine

**0.3.1-dev (13)** · [CI main selepas PR #14](https://github.com/DaqBang/KetickGameHub/actions/runs/51256589451) lulus pada `7fba31e` sebelum pelaksanaan.

## Panduan pemain

1. Buka Tetapan → Motion Lab pada Controller. Matikan **Sentuhan sahaja** jika mahu menggunakan sensor. Pegang telefon dalam posisi bermain dan tekan **Pusat**. Semak paksi dan sumber dalam Diagnostik.
2. Pilih profil ujian dalam Tetapan Motion Lab. Kepekaan, zon mati, pelicinan serta kadar disimpan pada telefon. Pusat neutral dan profil ujian bersifat sementara. Setiap permainan memilih profil yang sesuai dan menentukur semula.
3. Pair dengan PIN, pilih Party Play → 3D Demo di TV, kemudian tekan **Aktifkan condong** pada telefon hos sambil memegang posisi neutral. Condong untuk bergerak. Tekan **Pusat semula** untuk melaras. Sentuh joystick untuk kembali kepada sentuhan.
4. Selepas gangguan, pause atau pertukaran hos, aktifkan semula condong. Kamera Ghost Hunter dan Racing menggunakan orientasi untuk pandangan. Butang Pusat AR dan pilihan sentuhan kekal tersedia.

| Kalibrasi | Tetapan | Diagnostik |
|---|---|---|
| ![Kalibrasi](motion/calibration.png) | ![Tetapan](motion/settings.png) | ![Diagnostik](motion/diagnostics.png) |

![Render Godot desktop dengan input tiruan](motion/arena.png)

Galeri menggunakan Chromium dan jejak sintetik Kotlin melalui pengganti bridge Android. Label “Synthetic · RV” menandakan sumber ujian. Imej arena dirender oleh Godot 4.4.1 Compatibility di Linux menggunakan Mesa llvmpipe, dengan sampel kanan yang diterima TV dimainkan semula selama 32 langkah fizik. Bacaan HUD desktop, kadar sintetik dan umur sampel ujian tidak mewakili perkakasan Android.

## API tempatan

[Kotlin MotionEngine](../controller/src/main/java/com/ketick/gamehub/controller/MotionEngine.kt) memisahkan pengiraan daripada [MotionSensors](../controller/src/main/java/com/ketick/gamehub/controller/MotionSensors.kt). Setiap sesi mempunyai satu pendengar dan satu nilai terkini. Tiada baris gilir bingkai sensor.

| Panggilan | Semantik |
|---|---|
| `capabilities()` | Kehadiran gyro, accel, rotation, gameRotation dan motor. Kehadiran sensor sahaja tidak menjamin bacaan boleh digunakan. |
| `motionStart(profile,gain,dead,smooth,hz,tx)` | Pulangkan nama sumber atau rentetan kosong. Profil STEERING, AIM atau SPORTS. Gain 0.5–2, dead 0–0.35, smooth 0–0.9, hz 20–100, tx 10–30 dan tidak melebihi hz. UI memilih 30–100 Hz untuk pensampelan. Kadar ialah sasaran atau had. |
| `motionRead()` | JSON bagi sampel baharu atau rentetan kosong. `at` dan `age` dalam ms monotonik telefon, `hz` anggaran kadar sampel diterima berdasarkan sela masa, `q` unit [w,x,y,z] peranti ke dunia, `x,y` paksi ternormal dan `swings` kiraan calon ayunan tempatan. |
| `motionCenter()` | Tetapkan orientasi semasa sebagai neutral dan kosongkan sejarah ramalan. |
| `motionStop()` | Lepaskan pendengar dan keadaan sesi. Turut dipanggil semasa hilang sambungan, pause dan pelupusan. |

Utamakan TYPE_ROTATION_VECTOR untuk gabungan sensor Android dengan pembetulan arah sistem. Jika tiada atau pendaftaran gagal, cuba TYPE_GAME_ROTATION_VECTOR. Yaw relatif boleh hanyut. STEERING sahaja boleh menggunakan graviti daripada accelerometer apabila hampir 1 g. Tolak peranti terbalik berhampiran singulariti. Giroskop mentah tidak diintegrasi sendirian. Jika bacaan tidak boleh dipercayai atau senyap, gunakan sentuhan.

Penuras menormalisasi kuaternion, memilih lengkok terpendek untuk interpolasi linear ternormal dan menyesuaikan pemberat dengan sela masa. Gerakan perlahan di bawah 0.04 rad/s dalam kira-kira 2° dari pusat membetulkan hanyutan kecil. Perubahan paksi diramal paling jauh 15 ms dengan pembetulan maksimum 0.04. Kuaternion AIM sebenar yang dilicinkan digunakan untuk pandangan AR. Ramalan tidak digunakan untuk gesture atau markah. Jurang lebih 250 ms menetapkan semula neutral pada sampel seterusnya.

## Protokol, keselamatan dan penggunaan seterusnya

[Smart Controller](../controller/src/main/assets/ctrl/motion.js) mengekalkan orientasi mentah dalam telefon. [TV](../tv/src/main/assets/tv/core/demo.js) menawarkan `motionAt` daripada jam monotonik TV dalam UI pilot. Pong mengemas kini anggaran beza jam menggunakan separuh RTT apabila RTT kurang 250 ms. Controller lama masih menggunakan `move`. TV lama tanpa tawaran masa menerima joystick sahaja.

Contoh badan v2 selepas pengesahan envelope ialah `{"t":"input","motion":[52,-18,10532]}`. Dua integer pertama −100 hingga 100, positif ke kanan dan bawah skrin. Integer ketiga ialah anggaran waktu sampel dalam ms TV. Semak SID, seq, revisi UI, hos, skrin pilot, bentuk tepat, julat dan kenaikan masa. Tolak umur melebihi 250 ms, masa hadapan melebihi 25 ms serta sela ketibaan kurang 32 ms. Ketepatan jam klien tidak dipercayai sebagai bukti tindakan. Had rangkaian sedia ada tetap berkuat kuasa. Pelepasan menggunakan `move:[0,0]`. Sampel tempatan melebihi 200 ms tidak dihantar. Android StickSample kembali neutral selepas 300 ms tanpa input segar. Hanya paksi yang disahkan melalui adapter dan proses :arena sedia ada. Tiada server baharu.

- **Fasa 13** boleh menggunakan STEERING dan paksi lateral X selepas pelarasan orientasi skrin. Kekalkan fizik dan had stereng pada pihak permainan serta hormati neutral selepas reconnect. Tiada input pedal atau skor baharu dalam kontrak ini.
- **Fasa 14** boleh menguji SPORTS melalui perbezaan kiraan swings dalam sesi yang sama. Pengesan awal memerlukan sekurang-kurangnya tiga sampel berturutan pada 3.5–18 rad/s, sudut terkumpul 0.55 rad, rehat di bawah 1 rad/s dan jarak minimum 550 ms antara ayunan. Ini calon tempatan sahaja. Sebarang protokol permainan seterusnya memerlukan schema, semakan giliran dan pengesahan TV tersendiri. Tiada gesture dihantar sebagai markah.
- **Browser** memerlukan secure context, DeviceOrientationEvent, polisi sensor yang membenarkan dan izin pengguna jika diminta. QR HTTP LAN menyekat sensor dan mengekalkan sentuhan. Ujian keizinan menggunakan simulasi. Tiada perubahan polisi HTTP, kamera atau origin.

## Ujian dan had bukti

Ikut [workflow](../.github/workflows/build.yml) dan [prasyarat Godot](phase11-godot.md). Jalankan dari akar repo dengan KETICK_GODOT ditetapkan kepada binari mutlak 4.4.1 stable.

```bash
gradle :controller:testDebugUnitTest
python3 tests/motion-browser.py
node --test tests/controller.test.cjs tests/demo.test.cjs tests/quality.test.cjs
```

MotionTest menghasilkan `controller/build/motion/trace.json`. Playwright menggunakan jejak tersebut dengan UI sebenar dan pengangkutan tab pembangunan. Ia memeriksa pelepasan, pause dan susun atur, kemudian memainkan semula satu sampel diterima dan neutral melalui pembungkusan integer yang sepadan dalam Godot headless. Ujian pelayan LAN dan StickSample Kotlin dijalankan berasingan. Untuk menjana semula galeri pada mesin dengan display GL, gunakan `UPDATE_MOTION=1 python3 tests/motion-browser.py`.

Liputan termasuk 100,000 langkah masa sintetik, hingar, hanyutan, gerak palsu, penolakan input lama, pertukaran hos, versi lama dan 266 pusingan Classic. Tiada pengesahan sensor fizikal, prestasi telefon, Binder/JNI atau Android TV. Pengujian peranti, signing dan keselamatan komersial kekal dalam [daftar hutang](../TECHNICAL_DEBT.md).
