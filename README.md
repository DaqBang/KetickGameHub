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
| 🏎️ Lumba Stereng | 1–8 | Phone jadi stereng: senget untuk belok, tekan skrin untuk minyak. 3 litar × 3 pusingan |

## Build (GitHub Actions)

1. Push repo ini ke GitHub (branch `main`).
2. Buka tab **Actions** → **Build APKs**. Ia berjalan sendiri pada setiap push, atau tekan *Run workflow*.
3. Muat turun artifact `gamehub-apks`. Di dalamnya ada `GameHub-TV.apk` dan `GameHub-Controller.apk`.

APK ditandatangani dengan `keystore/gamehub.keystore` (kata laluan `android`). Keystore ini tetap, jadi versi baru boleh dipasang terus atas versi lama tanpa uninstall. Keystore ini hanya untuk kegunaan sendiri. Jangan guna untuk app yang diterbitkan di Play Store.

## Pasang

```bash
adb connect <IP-TV>:5555
adb install -r GameHub-TV.apk          # ke TV
adb install -r GameHub-Controller.apk  # ke setiap phone (atau pasang terus dari fail)
```

## Cara main

1. Buka **GameHub TV** di TV.
2. Buka **GameHub Controller** di phone, isi nama, pilih emoji, tekan nama TV.
3. Phone pertama yang masuk menjadi **host** 👑 dan memilih game. Remote TV juga boleh memilih game (D-pad + OK).
4. Butang **Back** pada remote membawa semua pemain kembali ke lobi. Dalam lobi, Back menutup app.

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

### Lumba Stereng

Skrin `wheel` (`controller/.../ctrl/wheel.js`) baca sudut graviti dalam satah skrin (`devicemotion`), relatif kepada cara phone dipegang masa undur mula. Pegang phone melintang macam stereng, senget kiri/kanan untuk belok, tekan & tahan skrin untuk minyak. Phone hantar `{s, g}` (stereng -1..1, minyak 0/1) kira-kira 20 kali sesaat. Fizik, pusingan dan kedudukan semua dikira di TV (`tv/.../games/race.js`). Kalau pemain kurang dari 4, kereta bot isi grid. Markah ikut tempat: 10, 7, 5, 4, 3, 2, 1, 1. Tiada sensor (contoh: uji dalam browser)? Minyak auto, tekan separuh kiri/kanan skrin untuk belok.

### Protokol (JSON melalui WebSocket)

Phone → TV:

- `{t:'hello', deviceId, name, emoji}`: sertai, atau sambung semula dengan markah dikekalkan
- `{t:'pick', game}`: host pilih game
- `{t:'lobby'}`: host tamatkan game
- `{t:'input', ...}`: input game: `choice`, `buzz`, `text`, `ok`, `d` (lukisan)

TV → phone:

- `{t:'welcome', you:{name, emoji, color, isHost}}`
- `{t:'ui', screen, ...}`: skrin `menu | wait | choices | buzzer | draw | text | card | result | ar`
- `{t:'toast', text}`, `{t:'vibrate', ms}`, `{t:'full'}`

### Tambah game baru

Buat fail `tv/src/main/assets/tv/games/namagame.js`, tambah `<script>` dalam `tv/index.html`, kemudian:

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
