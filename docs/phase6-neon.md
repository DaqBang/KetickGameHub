# Ketick Neon · 0.2.5-dev

Sistem visual untuk lobi Classic dan Controller sedia ada. Launcher penuh, Smart Controller dinamik dan QR kekal dalam fasa seterusnya.

## Paparan sebenar dalam Chromium

![Lobi TV](screens/tv.jpg)
![Lapan sesi controller simulasi](screens/players.jpg)

| Sambung ke TV | Pilihan host |
|---|---|
| ![Pairing](screens/pairing.jpg) | ![Host](screens/host.jpg) |

![Studio komponen](screens/showcase.jpg)

Ini render browser daripada kod aplikasi dengan BroadcastChannel dan PIN ujian 123456. Alamat dev dan pemain simulasi bukan data peranti fizikal. TV Android menggunakan PIN daripada bridge native. Ilustrasi WebP ialah seni kulit.

## Cuba komponen

Dari root repo, jalankan `python3 -m http.server 8080 --bind 127.0.0.1`. Buka `http://127.0.0.1:8080/showcase/`. Pilih kad dengan klik atau anak panah, cuba audio dan ubah tetapan. Untuk sesi simulasi buka `/tv/src/main/assets/tv/index.html` dan `/controller/src/main/assets/ctrl/index.html` dalam tab berasingan pada origin sama. Gunakan satu tab TV sahaja.

- TV menggunakan kiri/kanan untuk memilih kad. Atas memilih butang main. Kiri dari kad pertama menuju menu. OK mengaktifkan pilihan. Back dari tetapan atau pemain kembali ke koleksi.
- Pada telefon, buka tetapan melalui ikon kawalan di skrin sambungan. Tetapan Senyap, Kurang gerakan dan Mod ringan disimpan dalam localStorage mengikut origin. Dalam browser ujian, tab pada origin sama berkongsi tetapan selepas reload. Pada Android setiap APK ada storan sendiri.
- Bunyi dijana dengan Web Audio selepas interaksi. Senyap juga menyekat nada AR seterusnya. Mod ringan membuang kesan berat dan transisi UI. Tetapan sistem prefers-reduced-motion dihormati. Simulasi game dan sensor kekal.

## Sumber tunggal

`shared/neon/neon.css` memetakan warna, jarak, jejari dan masa daripada design-tokens.json dalam KetickNeon-DesignPack.zip. `neon.js` membekalkan ikon SVG, jenama, kad, pilihan dan audio. Enam WebP daripada pack dibundel tanpa perubahan. Montserrat Latin 700 dan 900 italic daripada @fontsource/montserrat 5.2.6 menggunakan SIL OFL dalam shared/neon/OFL.txt. Tiada CDN diperlukan semasa runtime.

| ID | Nama | Pemain |
|---|---|---|
| quiz | Ketick Quiz | 1–8 |
| buzz | Ketick Rush (refleks) | 1–8 |
| draw | Ketick Draw | 2–8 |
| impostor | Ketick Impostor | 3–8 |
| ghost | Ketick Ghost Hunter | 1–8 |
| carar | Ketick Racing (AR) | 1–8 |

Symlink relatif `neon` dalam kedua-dua direktori aset dan showcase perlu disokong oleh checkout. CI menyemak setiap fail dalam APK terhadap sumber. Protokol v2 dan enam skrip game TV dikekalkan.

## Ujian

Selain [gate Fasa 5](phase5-qa.md), pasang Python Playwright dan Chromium atau Google Chrome. Jalankan `python3 tests/neon-browser.py`. Untuk menjana semula imej, tetapkan `NEON_SHOTS=docs/screens`. Semak bunyi, safe area, WebView RAM rendah dan remote fizikal apabila pemilik bersedia sebelum komersial.
