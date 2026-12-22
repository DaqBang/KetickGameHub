# Sandaran dan rollback

Branch backup/v0.2.0-baseline mesti kekal pada 14f98afac15e74752154fffef5166be5e4557a48. Jangan push atau force-push kepadanya. Sejarah lama mengandungi signing key yang terdedah. Jangan guna semula atau edarkan. Jalankan sandaran penuh hanya pada storan disulitkan milik pemilik dengan akses terhad.

```sh
set -eu
git ls-remote origin refs/heads/backup/v0.2.0-baseline
test "$(git ls-remote origin refs/heads/backup/v0.2.0-baseline | cut -f1)" = 14f98afac15e74752154fffef5166be5e4557a48
test "$(git rev-parse --is-shallow-repository)" = false
git fetch origin main backup/v0.2.0-baseline
git fetch origin refs/heads/main:refs/remotes/origin/main refs/heads/backup/v0.2.0-baseline:refs/remotes/origin/backup/v0.2.0-baseline
dest=$(mktemp -d "${SECURE_BACKUP_DIR:?}/ketick.XXXXXXXX")
git bundle create "$dest/recovery.bundle" refs/remotes/origin/main refs/remotes/origin/backup/v0.2.0-baseline
git bundle verify "$dest/recovery.bundle"
sha256sum "$dest/recovery.bundle" > "$dest/SHA256SUMS"
sha256sum -c "$dest/SHA256SUMS"
git init --bare "$dest/check.git"
git -C "$dest/check.git" fetch "$dest/recovery.bundle" 'refs/remotes/origin/*:refs/heads/*'
git -C "$dest/check.git" fsck --full
test "$(git -C "$dest/check.git" rev-parse backup/v0.2.0-baseline)" = 14f98afac15e74752154fffef5166be5e4557a48
test "$(git -C "$dest/check.git" rev-parse main)" = "$(git rev-parse origin/main)"
```

Gunakan laluan mutlak untuk SECURE_BACKUP_DIR. Simpan checksum secara berasingan dan rekod hasil drill. Simpan pasangan APK lulus CI, SHA commit dan fingerprint sijil bersama rekod versi sebelum artifact luput. Tiada sandaran offline atau drill sebenar didakwa di sini.

## Pemulihan

1. Sebelum merge, kekalkan main pada build lulus. Titik rujukan Fasa 4 ialah [5da67c0](https://github.com/DaqBang/KetickGameHub/actions/runs/51074339114).
2. Selepas merge bermasalah, cipta branch rollback dari origin/main terkini. Semak parents commit. Untuk merge biasa dengan main sebagai parent pertama gunakan `git revert -m 1 <merge-sha>`. Untuk squash gunakan `git revert <squash-sha>`. Jangan reset main. Selesaikan konflik, naikkan versionCode jika perlu dan buka PR untuk semakan pemilik.
3. Jalankan semua ujian pada ref pemulihan, lint dan kedua-dua build. Semak sijil dengan `apksigner verify --print-certs`. Gunakan pasangan TV dan Controller daripada run sama. Jangan uninstall atau downgrade tanpa pelan data dan kelulusan pemilik. Sijil debug antara run boleh berbeza. Jika perlu, bina semula kod stabil dengan key yang sah dan versionCode lebih tinggi.
4. Tamatkan sesi di lobi sebelum pertukaran versi. Uji pairing, enam game dan reconnect. Simpan SHA, run ID, checksum dan keputusan. Validasi peranti dijadualkan oleh pemilik sebelum komersial.
