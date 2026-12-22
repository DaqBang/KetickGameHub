# Ketick Neon · Premium TV Launcher

0.2.6-dev (8) menggunakan komponen, ikon, font dan enam kulit WebP tempatan Fasa 6. Label launcher mengikut rujukan bahasa Inggeris. Permainan Classic dan Controller mengekalkan bahasa sedia ada.

## Tangkapan Chromium

Kelima-lima imej 1920×1080 ini datang daripada aplikasi yang berjalan dengan lapan tab Controller melalui BroadcastChannel. Nama dan avatar dipilih oleh ujian. “Browser demo” menggunakan PIN ujian 123456. Android memaparkan PIN sesi sebenar.

![Home](launcher/home.jpg)
![Game Library](launcher/library.jpg)
![Game Details](launcher/details.jpg)
![Party Play](launcher/party.jpg)
![Settings](launcher/settings.jpg)

## Navigasi

- Home bermula pada Ketick Rush. Kiri dan kanan menukar pilihan serta banner. Atas menuju Play Now. OK pada kulit membuka Game Details. Kiri dari kulit pertama membawa fokus ke menu.
- Game Library memutarkan enam kulit. Atas menuju menu dan bawah menuju tindakan. OK membuka butiran. Back mengembalikan pilihan asal.
- Party Play menggunakan game yang dipilih. Setiap tempat mewakili satu controller yang disahkan atau tempat kosong. Host menerima tanda mahkota. Change Game membuka koleksi. Bilangan pemain minimum diperiksa oleh Hub.
- Settings menyimpan Mute sound, Reduced motion dan Lightweight mode pada TV. Gunakan kanan untuk Test Sound. Audio dijana tempatan selepas interaksi. Tetapan telefon berasingan.
- Back ketika game atau keputusan menamatkan sesi seperti Fasa 4. Launcher memulihkan halaman dan fokus. Back pada subhalaman kembali ke halaman sebelumnya. Pada Home, Back mengembalikan fokus ke kulit sebelum keluar. Gunakan Escape pada browser.

## Status dan sempadan

Controller yang dipaparkan datang daripada sesi dalam talian. Tiada isyarat ready tambahan. Status rangkaian menunjukkan permulaan pelayan, ralat sambungan pelayan, kehilangan alamat IPv4 atau rangkaian tempatan. Alamat diperiksa setiap dua saat di luar thread UI. Status LAN tidak menguji Internet, multicast atau kebolehcapaian dari setiap telefon. Gunakan alamat manual jika discovery gagal.

Ujian fizikal Wi-Fi, remote, overscan, WebView, prestasi 4K dan audio ditangguh mengikut keputusan pemilik. Signing produksi dan keselamatan komersial kekal terbuka. Tiada pembangunan Smart Controller Fasa 8.

## Ujian visual

Jalankan dari root dengan Chrome atau Chromium, Python Playwright dan Pillow. Ikut versi CI dalam .github/workflows/build.yml.

```sh
python3 tests/neon-browser.py
```

Ujian mengawal halaman menggunakan papan kekunci, menguji syarat pemain, Back, perubahan status, keputusan dan disconnect. Untuk setiap halaman, ia merakam 1280×720, 1920×1080 dan 3840×2160. Ujian membandingkan purata beza mutlak RGB selepas penskalaan ke 160×90 dengan rujukan 1080p (ambang 8 daripada 255). Ujian geometri menyemak kedudukan, limpahan dan titik tengah butang. Perbezaan kecil seperti teks atau rasterisasi font boleh terlepas daripada perbandingan ini.

Selepas menilai perubahan visual yang disengajakan, gunakan `UPDATE_LAUNCHER=1 python3 tests/neon-browser.py` untuk menjana rujukan 1080p baharu. Semak kelima-lima imej dan jalankan semula tanpa pemboleh ubah itu untuk mengesahkan semua resolusi.
