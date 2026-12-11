# Pindah dari XAMPP ke SQLite (sekali sahaja)

Mulai sekarang, sudo.me tak perlukan XAMPP lagi. Semua data disimpan dalam **satu fail sahaja**:
`data\hub.db`, dalam folder projek. Tiada program database untuk dibuka, dijalankan atau diberi password.

Data lama dari XAMPP **dipindahkan secara automatik** semasa update. Ikut langkah di bawah sekali sahaja.

---

## Sebelum mula

- Pastikan **MySQL dalam XAMPP sedang berjalan** (macam biasa). Data lama dibaca dari situ.
- Jangan uninstall XAMPP lagi. Tunggu sampai semua data dah disemak.

## Langkah-langkah

### 1. Ambil update
Buka folder projek dalam VS Code → buka Terminal (**Terminal → New Terminal**) → taip:
```
git pull
```

### 2. Jalankan update
Dalam folder `scripts\windows`, **double-click `update-hub.cmd`**.

Ia akan buat semua ini sendiri:
1. Simpan **backup** data XAMPP dulu (boleh nampak dalam **Settings → Export & backups**).
2. Salin semua data ke `data\hub.db`, dan semak setiap jadual sampai dengan lengkap.
3. Matikan baris `DATABASE_URL` dalam fail `.env`, supaya pindahan tak berlaku dua kali.
4. Build dan hidupkan semula sudo.me.

Bila siap, ia akan tulis: **"Done: all ... rows are in data/hub.db. Sign in with your usual password."**

### 3. Log masuk
Buka sudo.me macam biasa → masukkan **password biasa** (password lama).

### 4. Semak data
Tengok semua ada: kewangan, bil, matlamat, rekod (dan fail yang dimuat naik), kesihatan,
planner, profil, muzik dan tetapan.

### 5. Uninstall XAMPP (bila dah yakin)
Guna sudo.me macam biasa **beberapa hari dulu**. Kalau semuanya okay, baru boleh stop dan
uninstall XAMPP. Sebelum itu, XAMPP masih simpan salinan data lama sebagai simpanan tambahan.

---

## Kalau ada masalah

**"Can't reach XAMPP's MySQL"**
MySQL dalam XAMPP tak berjalan. Tiada apa-apa yang berubah lagi. Buka **XAMPP Control Panel**
→ klik **Start** sebelah MySQL → double-click `update-hub.cmd` sekali lagi.

**"data/hub.db already has your account"**
Data dah ada dalam fail baru, jadi ia tak salin apa-apa (supaya tak tertindih). Kalau rasa ini
salah, cara manual ada dalam README, bahagian "Moving from XAMPP" ("By hand instead").

**Ada data yang hilang atau nampak pelik**
Jangan uninstall XAMPP. Ambil screenshot dan beritahu. Data lama dalam XAMPP masih selamat,
dan backup dari langkah 2 juga ada dalam folder `backups`.

**Nak minta tolong Claude**
Beritahu Claude dalam projek ini, contohnya: *"Tolong saya pindah dari XAMPP"*. Claude akan
baca fail ini dan bantu langkah demi langkah.

---

## Backup selepas ini

- sudo.me masih buat backup **automatik setiap hari** dalam folder `backups`.
- Salinan lengkap = folder `data` (`hub.db`) **+** folder `storage` **+** fail `.env`.
- Salin folder `backups` ke USB atau Google Drive sekali-sekala.
