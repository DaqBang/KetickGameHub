# Multiplayer v2 · 0.2.3-dev (5)

Pasang **kedua-dua** APK v2 pada LAN dipercayai. TV kekal autoriti game. Kod pairing enam digit diperlukan untuk identiti baharu. Browser mock menggunakan 123456.

## Kontrak

- Hello membawa `v:2`, deviceId, name, emoji dan PIN atau token sambung semula. Versi lain ditolak. TV membalas paired dengan token pemain dan sid rawak baharu bagi setiap sambungan. Socket lama hilang kuasa serta-merta.
- Setiap perintah membawa v, sid, seq (integer positif meningkat setiap sambungan) dan round (nilai seq skrin UI peribadi terakhir). TV menolak sid lama, seq berulang/menurun dan skrin lapuk sebelum menghantar payload sah kepada game. Ping hanya memerlukan versi, sesi dan urutan sah. Ini tidak menghalang pencurian token melalui LAN atau penipuan AR.
- Ping setiap dua saat. Header phone menunjukkan markah TV dan RTT aplikasi dalam ms. Selepas enam saat tanpa pong, controller membuka sambungan baharu. Retry selepas close menggunakan backoff dengan jitter sehingga 30 cubaan. Keluar menghentikan retry.
- Maksimum lapan identiti dalam game termasuk tempat pemain terputus. Host berpindah kepada pemain online paling awal dalam senarai. Host lama yang kembali tidak merampas jawatan. Di lobi tempat dikosongkan apabila terputus.
- Selepas sambung semula, TV menghantar skrin peribadi yang masih sah atau skrin tunggu sehingga giliran seterusnya. Jam game terus berjalan. Draw dan Impostor memberi lima saat sebelum memproses kehilangan peranan. TV menyimpan kanvas, telefon pelukis bermula dengan kanvas kosong. AR memulihkan sasaran selesai, posisi kereta dan bilangan bintang mengikut game. Susunan tepat bintang dan keadaan sensor tempatan boleh berubah.
- Controller menyimpan token mengikut alamat TV dan cuba menyambung semula dalam 30 minit selepas pairing. TV menyimpan roster, token dan markah dalam localStorage semasa game bermula, pemain masuk dan markah berubah. Restart TV dalam 30 minit selepas simpanan terakhir membuka keputusan terakhir. Pusingan yang terputus ditamatkan. Peranan rahsia dan input belum disahkan tidak disimpan. Kembali ke lobi memadam checkpoint. Tekan OK di TV jika semua phone hilang.
- Uji menggunakan `node tests/security.test.cjs`, `node tests/modular-core.test.cjs` dan `gradle :tv:assembleDebug :controller:assembleDebug --no-daemon`. Simulasi bukan pengukuran Wi-Fi. Uji lapan phone fizikal, pemain kesembilan, pertukaran host, restart, sensor dan masa reconnect sebelum penerimaan peranti.
