# EduKoto — Sistem Manajemen Sekolah Terpadu Kecamatan IV Koto

Aplikasi lintas-perangkat (**Mobile, Tablet & Desktop**) berbasis **React Native, Expo SDK 58, Expo Router (TypeScript), NativeWind, Lucide Icons, Expo Camera, Expo Video, dan Prisma ORM + PostgreSQL Neon** untuk seluruh sekolah di Kecamatan IV Koto, Kabupaten Agam, Sumatera Barat.

## 5 Sekolah Terintegrasi (Multi-Tenant)
1. **SDN 08 Koto Gadang** (SD)
2. **SDN 13 Guguk Randah — Guguak Tabek Sarojo** (SD)
3. **MAS Terpadu Guguak Randah** (MA)
4. **SMPN 1 IV Koto** (SMP)
5. **SMAN 1 IV Koto** (SMA)

## 6 Modul Utama
1. **Absensi Wajah AI Real-Time (`/attendance`)**: Mode Gerbang Pagi (batas 07.30 WIB) & Mode Pulang Kelas/Gerbang, deteksi kedipan (*liveness simulation*), suara sambutan bahasa Indonesia, dan registrasi wajah siswa baru.
2. **Ruang Kelas Digital / E-Learning (`/elearning`)**: Modul belajar, video pembelajaran, tugas, **foto langsung buku tugas dengan kamera HP**, dan penilaian guru.
3. **Jurnal Kegiatan & Laporan Harian (`/daily-log`)**: Linimasa terpadu absen AI, aktivitas kelas, dan catatan sikap wali kelas.
4. **Kanal Anti-Bullying Safe-School (`/bullying`)**: Lapor perundungan dengan **Mode Anonim Penuh**, kode pelacakan rahasia (uji coba: `SAFE-IVK-2027`), dan Dashboard Guru BK.
5. **Pusat Panduan & Video Demo (`/panduan-video`)**: Pemutar video tutorial terintegrasi (`expo-av`) 4 bab, panduan langkah bergambar, dan FAQ.
6. **Asisten AI "EduBot IV Koto" (`/edubot`) & Panel Admin (`/admin`)**: Tutor belajar bertahap + konseling (mendukung `GEMINI_API_KEY` dengan fallback lokal), kustomisasi **Logo Sekolah/Nagari** dari galeri/laptop, manajemen siswa/guru, dan ekspor CSV.

## Cara Menjalankan Lokal
```bash
npm install
npm run typecheck
npx expo start
```

## Menghubungkan ke PostgreSQL Neon
1. Isi `DATABASE_URL` dan `DIRECT_URL` di `.env` dengan connection string Neon Anda.
2. Jalankan migrasi & seed 5 sekolah:
```bash
npm run db:generate
npm run db:push
npm run db:seed
```

## Deploy API & Web ke Vercel
- Atur `DATABASE_URL`, `DIRECT_URL`, dan opsional `GEMINI_API_KEY` di Project Environment Variables Vercel.
- Build command: `npm run vercel-build` (sudah dikonfigurasi di `vercel.json`).

## Build Android `.apk` & Expo OTA Updates
```bash
npx eas build -p android --profile preview
npx eas update --branch preview --message "Pembaruan fitur EduKoto"
```
