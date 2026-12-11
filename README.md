# LMS PKL — SMK Ma'rif 1 Sendang Agung

Aplikasi web Learning Management System (LMS) KBM daring dan pemantauan Praktik Kerja Lapangan (PKL) tiga bulan untuk **SMK Ma'rif 1 Sendang Agung**. Dibangun dengan React + TypeScript, Express (Node.js) siap Cloud Run, Firebase Authentication, Cloud Firestore, dan Cloud Storage for Firebase — tanpa ketergantungan pada Gemini API.

---

## 1. Fitur Utama & Peran

- **Admin Sekolah**: Pengelolaan akun guru/siswa (buat & nonaktifkan), jurusan, kelas, mata pelajaran, periode PKL 3 bulan, jadwal mingguan anti-bentrok, pembuatan sesi harian deterministik, tempat PKL & penempatan siswa, tombol **Finalisasi Ulang**, koreksi absensi pasca-finalisasi dengan audit log, pembukaan kembali jurnal berstatus `Disetujui`, serta ekspor laporan.
- **Guru Pengampu KBM**: Jadwal mengajar, absensi mandiri per jam pelajaran, pemantauan kehadiran kelas, pencatatan `Izin`/`Sakit` siswa sebelum finalisasi, penerbitan materi (draf/terbit), tugas, pengumuman kelas, serta penilaian dan umpan balik siswa.
- **Guru Pembimbing PKL**: Daftar siswa bimbingan, progres jurnal harian, serta **Inbox Pembimbing** untuk menyetujui atau meminta revisi jurnal (wajib komentar). Satu akun guru dapat memegang kedua penugasan sekaligus.
- **Siswa** *(prioritas ponsel)*: Sesi KBM aktif dengan tombol **Absen Sekarang** (terpisah untuk setiap jam termasuk dua jam berurutan), membuka materi dan mengumpulkan tugas disertai kode bukti, serta **Isi Jurnal Hari Ini** lengkap dengan kalender hari kerja dan riwayat status.

---

## 2. Koleksi Cloud Firestore

Seluruh koleksi didefinisikan di `firebase-blueprint.json`, diamankan oleh `firestore.rules`, dan diindeks pada `firestore.indexes.json`:

1. `users/{uid}`
2. `departments/{departmentId}`
3. `classes/{classId}`
4. `subjects/{subjectId}`
5. `pklPeriods/{periodId}`
6. `enrollments/{enrollmentId}`
7. `teachingAssignments/{assignmentId}`
8. `scheduleTemplates/{templateId}`
9. `lessonSessions/{sessionId}` (ID deterministik: `{YYYY-MM-DD}_{classId}_j{periodNo}`)
   - Subkoleksi: `lessonSessions/{sessionId}/attendance/{uid}`
10. `materials/{materialId}`
11. `assignments/{assignmentId}`
12. `submissions/{submissionId}` (ID deterministik: `{assignmentId}_{studentUid}`)
13. `announcements/{announcementId}`
14. `pklSites/{siteId}`
15. `pklPlacements/{placementId}`
16. `pklJournals/{journalId}` (ID deterministik: `{placementId}_{YYYY-MM-DD}`)
17. `auditLogs/{logId}`

---

## 3. Penyiapan Firebase Console (Wajib oleh Pemilik Proyek)

### A. Mengaktifkan Email/Password di Firebase Console
1. Buka **Firebase Console** untuk proyek yang tercantum pada `firebase-applet-config.json`.
2. Masuk ke **Authentication → Sign-in method**.
3. Klik **Email/Password**, aktifkan sakelar **Enable**, lalu klik **Save**.

### B. Membuat Akun Admin Pertama
1. Pada **Authentication → Users**, klik **Add user** dan masukkan email Admin utama (`ppdbsmkmaarifsendangagung@gmail.com`) beserta kata sandi awal yang kuat.
2. Saat Admin pertama masuk (atau via tombol Masuk dengan Google terverifikasi), aplikasi otomatis mem-bootstrap dokumen profil Admin di `/users/{uid}` (sesuai aturan bootstrap pada `firestore.rules`).

### C. Memasang Security Rules & Indeks
`firestore.rules` telah diterapkan ke proyek ini melalui AI Studio. Untuk memasang `storage.rules` dan indeks komposit `firestore.indexes.json` via Firebase CLI:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```

### D. Menggunakan Firebase Emulator Suite (Data Uji Lokal)
Salin `.env.example` menjadi `.env`, atur `VITE_USE_FIREBASE_EMULATOR="true"`, lalu jalankan:

```bash
firebase emulators:start
```

---

## 4. Publikasi ke Google Cloud Run & Cloud Scheduler

### A. Catatan Proyek Starter Tier vs Proyek Google Cloud Milik Sendiri
- Pada proyek **Starter Tier** bawaan AI Studio, SDK klien Firebase (`firebase/auth`, `firebase/firestore`, `firebase/storage`) beserta `firestore.rules` dan verifikasi ID Token server (`verifyIdToken`) berjalan penuh tanpa memerlukan izin IAM tambahan.
- Bila Anda membutuhkan operasi **Firebase Admin SDK** sisi server untuk menulis Firestore atau mengelola akun Firebase Auth secara langsung, tingkatkan (*Upgrade*) proyek ke proyek Google Cloud milik Anda sendiri, lalu berikan peran minimal pada service account Cloud Run:
  - `roles/datastore.user` (untuk baca/tulis Firestore)
  - `roles/firebaseauth.admin` (untuk membuat/menonaktifkan akun Auth)

### B. Publikasi ke Cloud Run
1. Jalankan `npm run build` untuk menghasilkan berkas produksi di `dist/`.
2. Atur variabel lingkungan pada layanan Cloud Run:
   - `NODE_ENV=production`
   - `PORT=8080`
   - `SCHEDULER_SECRET=<token-acak-minimal-32-karakter>`
3. Jalankan server melalui perintah `npm run start` (`node server.ts`).

### C. Pengaturan Cloud Scheduler untuk Finalisasi Absensi Otomatis
Buat pekerjaan **Cloud Scheduler** yang berjalan setiap 15 menit pada hari sekolah (zona `Asia/Jakarta`):
- **Target**: HTTP `POST https://<URL-CLOUD-RUN-ANDA>/api/scheduler/finalize-sessions`
- **Header**:
  - `Content-Type: application/json`
  - `X-Scheduler-Secret: <nilai SCHEDULER_SECRET yang sama dengan Cloud Run>`
- Endpoint bersifat **idempoten** (aman dijalankan berulang) dan menetapkan status `Alpa` bagi peserta wajib yang belum memiliki catatan setelah jendela tutup sesi terlewati. Jika diperlukan, Admin juga dapat menekan tombol **Finalisasi Ulang** pada antarmuka aplikasi.

---

## 5. Pengujian Lokal

```bash
# Pengujian unit logika absensi, jurnal PKL, RBAC, dan ekspor CSV
npm test

# Validasi aturan keamanan Firestore
npm run lint:rules

# Pemeriksaan TypeScript dan build produksi
npm run lint
npm run build
```
