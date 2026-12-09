# Panduan Deploy ke cPanel (DomaiNesia)

Panduan ini disiapkan untuk deploy lewat **upload zip di File Manager** dan membangun aplikasi di **Terminal cPanel**.

---

## 1. Persiapan di Laptop

1. Pastikan semua perubahan sudah di-commit, lalu buat arsip `.zip` hanya dari file yang tercatat di Git (tidak membawa `node_modules`, `.next`, `.env`, maupun berkas `uploads/` lokal):

   ```powershell
   git archive --format=zip --output=sio-karir.zip HEAD
   ```

2. Buat satu string acak baru untuk `SESSION_SECRET` produksi (jangan pakai yang dari `.env` lokal):

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

---

## 2. Buat Database PostgreSQL di cPanel

1. Buka **PostgreSQL Database Wizard** di cPanel.
2. Buat database baru, buat user database beserta password yang kuat, lalu berikan **All Privileges**.
3. Catat `DATABASE_URL`-nya dengan format:
   `postgresql://USER_DB:PASSWORD_DB@localhost:5432/NAMA_DB`
   *(Jika password mengandung karakter khusus seperti `@`, `#`, `%`, `&`, encode dulu dengan URL encoding.)*

---

## 3. Siapkan Folder & Upload Kode

1. Buka **File Manager** di cPanel.
2. Buat folder aplikasi **di luar `public_html`**, misalnya `/home/USERNAME/sio-karir`.
   > Penting: jangan taruh di dalam `public_html` agar folder `uploads/` (berkas KTP, CV, ijazah) tidak bisa diakses langsung lewat URL.
3. Upload `sio-karir.zip` ke folder tersebut, lalu klik **Extract**. Setelah selesai, hapus file `.zip`-nya.

---

## 4. Setup Node.js App di cPanel

1. Buka menu **Setup Node.js App** → **Create Application**.
2. Isi pengaturan berikut:
   - **Node.js version:** pilih **24** (atau minimal 20.9; jangan 19 ke bawah).
   - **Application mode:** `Production`
   - **Application root:** `sio-karir` (sesuai nama folder di langkah 3)
   - **Application URL:** domain atau subdomain yang dipakai
   - **Application startup file:** `server.js`
3. Klik **Create**.
4. Pada bagian **Environment Variables**, tambahkan satu per satu:
   - `DATABASE_URL` = URL PostgreSQL dari langkah 2
   - `SESSION_SECRET` = string acak dari langkah 1
   - `RESEND_API_KEY` = API key Resend
   - `EMAIL_FROM` = `SIO Karir <noreply@domain-anda.com>`
   - `NODE_ENV` = `production`
   - `TRUSTED_PROXY_COUNT` = `1` *(isi `2` jika memakai Cloudflare di depan cPanel)*
5. Klik **Save**. Di bagian atas halaman akan muncul perintah aktivasi virtual environment, salin perintah tersebut.

---

## 5. Install, Migrasi, dan Build di Terminal cPanel

1. Buka menu **Terminal** di cPanel, lalu jalankan perintah aktivasi yang disalin tadi, misalnya:

   ```bash
   source /home/USERNAME/nodevenv/sio-karir/24/bin/activate && cd /home/USERNAME/sio-karir
   ```

2. Buat file `.env` sementara agar `prisma` dan skrip HR bisa membaca `DATABASE_URL`:

   ```bash
   echo 'DATABASE_URL="postgresql://USER_DB:PASSWORD_DB@localhost:5432/NAMA_DB"' > .env
   ```

3. Install dependensi, generate Prisma Client, jalankan migrasi, lalu build produksi:

   ```bash
   npm ci --include=dev
   npx prisma generate
   npx prisma migrate deploy
   npm run build
   ```

4. Buat 2 akun HR produksi (password diketik langsung secara tersembunyi):

   ```bash
   npm run hr -- buat --nama "Nama HR 1" --email hr1@email.com --nik 3200000000000001
   npm run hr -- buat --nama "Nama HR 2" --email hr2@email.com --nik 3200000000000002
   ```

   *(Jika email HR perusahaan belum ada, pakai email pribadi pengembang dulu; nanti tinggal diubah dengan `npm run hr -- ganti-email --email lama@email.com --ke baru@email.com`.)*

5. Hapus `.env` sementara jika tidak dipakai di terminal (variabel untuk aplikasi tetap diambil dari form cPanel):

   ```bash
   rm .env
   ```

6. Kembali ke **Setup Node.js App** → klik **Restart**.

---

## 6. HTTPS & Email Resend

1. Buka menu **SSL/TLS Status** di cPanel dan pastikan **AutoSSL** aktif untuk domain/subdomain aplikasi. Cookie sesi memakai flag `secure`, jadi login **tidak akan berfungsi** tanpa HTTPS.
2. Di menu **Domains**, aktifkan **Force HTTPS Redirect**.
3. Di dashboard **Resend**, tambahkan dan verifikasi domain pengirim lewat DNS record (SPF & DKIM) di **Zone Editor** cPanel. Tanpa verifikasi domain, email OTP hanya bisa terkirim ke email pemilik akun Resend.

---

## 7. Saat Update Aplikasi Nanti

1. Di laptop: `git archive --format=zip --output=sio-karir-update.zip HEAD`
2. Upload dan extract menimpa folder aplikasi (**pastikan folder `uploads/` tidak terhapus**).
3. Di Terminal cPanel (setelah `source ...activate` dan masuk folder aplikasi):
   ```bash
   npm ci --include=dev
   npx prisma generate
   npx prisma migrate deploy
   npm run build
   ```
4. Klik **Restart** di **Setup Node.js App**.
