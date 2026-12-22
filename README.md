# GameHub: game party untuk Android TV, guna phone sebagai controller

Dua APK:

- **GameHub TV** (`tv/`): skrin game. Ia menjalankan server WebSocket pada port 8765 dan mengumumkan dirinya melalui NSD/mDNS (`_ketickhub._tcp`).
- **GameHub Controller** (`controller/`): app phone. Ia mencari TV secara auto dalam WiFi yang sama, kemudian menjadi controller.

Game Party (fasa 1):

| Game | Pemain | Input phone |
|---|---|---|
| ❓ Kuiz Rumah | 1–8 | Pilih jawapan (4 warna) |
| ⚡ Tekan Pantas | 1–8 | Butang buzzer besar |
| 🎨 Lukis & Teka | 2–8 | Kanvas lukis / taip tekaan |
| 🕵️ Siapa Penipu | 3–8 | Kad rahsia (tekan & tahan) + undi |
| 👻 Tembak Hantu (AR) | 1–8 | Kamera + giroskop: pusing badan, tekan skrin untuk tembak |
| 🚗 Lumba AR Ruang Tamu | 1–8 | Kamera ke lantai, pandu kereta kecil atas karpet maya dengan butang ◀ ▶. Kutip bintang, elak kon |

[QA dan diagnostik](docs/phase5-qa.md) · [Backup dan rollback](docs/backup-rollback.md)

## Build (GitHub Actions)

1. Push repo ini ke GitHub (branch `main`).
2. Buka tab **Actions** → **Build APKs**. Ia berjalan sendiri pada setiap push, atau tekan *Run workflow*.
3. Muat turun artifact `gamehub-apks`. Di dalamnya ada `GameHub-TV.apk` dan `GameHub-Controller.apk`.

Gunakan pasangan APK debug 0.2.6-dev daripada run CI yang sama. Jangan guna signing key lama. Lihat [Multiplayer v2](docs/phase4-multiplayer.md).

## Pasang

```bash
adb connect <IP-TV>:5555
adb install -r GameHub-TV.apk          # ke TV
adb install -r GameHub-Controller.apk  # ke setiap phone (atau pasang terus dari fail)
```

## Cara main

1. Buka **GameHub TV** di TV.
2. Buka **GameHub Controller** di phone, isi nama dan kod pairing TV, pilih emoji, tekan nama TV.
3. Phone pertama yang masuk menjadi **host** 👑 dan memilih game. Remote TV juga boleh memilih game (D-pad + OK).
4. Butang **Back** pada remote membawa semua pemain kembali ke lobi. Dalam [launcher](docs/phase7-launcher.md), Back mengembalikan halaman dan fokus sebelum keluar dari Home.

Kalau TV tidak dijumpai secara auto (sesetengah router menyekat multicast), guna **Sambung manual** dan taip IP yang tertera di bawah skrin lobi TV, contohnya `192.168.1.20:8765`.

## Uji dalam browser (tanpa APK)

Dari root repo:

```bash
python3 -m http.server 8080
```

Buka `http://localhost:8080/tv/src/main/assets/tv/index.html` dalam satu tab dan `http://localhost:8080/controller/src/main/assets/ctrl/index.html` dalam beberapa tab lain (browser yang sama). Tab-tab itu berhubung melalui `BroadcastChannel`. Ini boleh dibuat di Termux juga.

## Seni bina

```
Phone (Controller APK)                TV (TV APK)
WebView ctrl.js  <-> CtrlNative       WebView hub.js + games/*.js <-> HubNative
                     OkHttp WS  ====> Java-WebSocket server :8765
                     NsdManager <==== NSD register _ketickhub._tcp
```

Semua logik game berada dalam JavaScript di TV. Phone hanya memaparkan skrin yang dihantar oleh TV, jadi game baru **tidak perlu kemas kini app controller**, kecuali game yang perlukan skrin baru (contohnya skrin `ar`).

### Tembak Hantu (AR)

Skrin `ar` (`controller/.../ctrl/ar.js`) buka kamera belakang melalui `getUserMedia` dan baca giroskop melalui `deviceorientation`. Tiada ARCore: hantu diletakkan mengikut arah (yaw/pitch), jarak disimulasi. Setiap phone dapat set hantu yang sama setiap gelombang, tapi "bilik" sendiri. Phone hantar `{hit, gid}`, `{hurt, gid}` dan `{done}`; TV kira markah. App controller minta kebenaran **kamera** kali pertama game ini dibuka. Kalau kamera ditolak atau tiada giroskop, game masih boleh dimain (latar gelap, leret skrin untuk pusing).

### Lumba AR Ruang Tamu (versi ringan)

Skrin `carar` (`controller/.../ctrl/carar.js`) buka kamera belakang dan letak "karpet" maya 1.6 m × 1.6 m atas lantai di tempat phone dihalakan masa undur mula. Giroskop (`deviceorientation`) kekalkan karpet di tempat sama bila phone dipusing; tinggi phone dianggap tetap (1 m), tiada ARCore. Kereta jalan sendiri, pemain cuma tekan & tahan ◀ ▶. Kutip ⭐ (+1 markah), langgar 🚧 buat kereta berpusing sekejap. Semua pemain dapat susunan kon dan bintang sama (seed). Phone hantar `{star}` dan `{p:[x,y,a]}`; TV (`tv/.../games/carar.js`) tunjuk peta mini karpet setiap pemain. 3 pusingan × 45 saat, kon bertambah setiap pusingan.

### Protokol (JSON melalui WebSocket)

Semua perintah selepas pairing membawa v, sid, seq dan round seperti [kontrak v2](docs/phase4-multiplayer.md). Payload phone → TV:

- `{t:'hello', v:2, deviceId, name, emoji, pin?, token?}`: sertai, atau sambung semula dengan markah dikekalkan
- `{t:'pick', game}`: host pilih game
- `{t:'lobby'}`: host tamatkan game
- `{t:'input', ...}`: input game: `choice`, `buzz`, `text`, `ok`, `d` (lukisan)

TV → phone:

- `{t:'welcome', you:{name, emoji, color, isHost}}`
- `{t:'ui', screen, ...}`: skrin `menu | wait | choices | buzzer | draw | text | card | result | ar`
- `{t:'toast', text}`, `{t:'vibrate', ms}`, `{t:'full'}`

### Tambah game baru

Daftarkan ID dan skema input dalam `security.js`. Buat fail `tv/src/main/assets/tv/games/namagame.js`, tambah `<script>` dalam `tv/index.html`, kemudian:

```js
Hub.register({
  id: 'contoh', name: 'Contoh', icon: '🎲', min: 2, max: 8, desc: 'Penerangan ringkas',
  start(h) { this.h = h; h.ui('*', { screen: 'buzzer', label: 'TEKAN' }); h.timer(10, () => h.endGame()); },
  onInput(p, m) { if (m.buzz) this.h.addScore(p, 1); },
  onLeave(p) {},
  stop() {},
});
```

API `Hub`: `online()`, `ui(target, obj)`, `addScore(p, n)`, `timer(sec, onEnd, onTick)`, `after(ms, fn)`, `toast()`, `toastTo(p, text)`, `vibrate(p, ms)`, `endGame()`, `stage` (elemen DOM untuk paparan TV).

Soalan kuiz, perkataan lukisan dan perkataan penipu ada dalam `games/data.js`.

## Ketick Neon

Lihat [komponen interaktif dan tangkapan skrin](docs/phase6-neon.md). Kekalkan symlink Git semasa checkout agar TV, Controller dan studio menggunakan aset yang sama. Buka `/showcase/` pada pelayan ujian browser di atas.
