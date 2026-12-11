# Security Specification — LMS PKL SMK Ma'rif 1 Sendang Agung

## 1. Data Invariants
1. **Isolasi PII Pengguna**: Dokumen `/users/{uid}` hanya dapat dibaca oleh pemilik `uid` sendiri atau Admin aktif terverifikasi. Pengguna tidak dapat mengubah `role`, `isPengampu`, `isPembimbing`, atau `active` pada profilnya sendiri.
2. **Integritas Sesi & Absensi**: Satu sesi pelajaran memiliki ID deterministik `{date}_{classId}_{periodNo}`. Dokumen absensi `/lessonSessions/{sessionId}/attendance/{uid}` hanya dapat dibuat/dibaca oleh peserta wajib sesi (`uid in parent.requiredParticipantUids`), guru pengampu/pengganti sesi tersebut, atau Admin. Setelah sesi berstatus `Difinalisasi` atau `Batal`, perubahan absensi hanya diizinkan untuk Admin.
3. **Kerahasiaan Nilai & Pengumpulan Tugas**: Dokumen `/submissions/{submissionId}` hanya dapat dibaca oleh siswa pemilik (`studentUid == request.auth.uid`), guru pengampu tugas (`teacherUid == request.auth.uid`), atau Admin. Siswa tidak boleh mengisi atau mengubah field `score`, `feedback`, atau `gradedAt`.
4. **Alur & Penguncian Jurnal PKL**: Dokumen `/pklJournals/{journalId}` hanya dapat diakses oleh siswa pemilik (`studentUid`), guru pembimbing penempatan (`mentorUid`), atau Admin. Siswa hanya boleh mengubah jurnal saat status `Draf` atau `Perlu Revisi`. Status `Dikirim` terkunci dari edit siswa; status `Disetujui` adalah status terminal yang terkunci bagi siswa dan pembimbing (hanya Admin dapat membuka kembali disertai catatan audit).
5. **Integritas Audit Log**: `/auditLogs/{logId}` bersifat append-only untuk Admin dan tidak pernah dapat diubah atau dihapus.

## 2. The "Dirty Dozen" Adversarial Payloads (Harus PERMISSION_DENIED)
1. **Privilege Escalation**: Siswa mengirim `update` pada `/users/{studentUid}` dengan `{ role: "admin", active: true }`.
2. **Email Spoofing**: Pengguna dengan `email: "ppdbsmkmaarifsendangagung@gmail.com"` namun `email_verified: false` mencoba menulis `/departments/tkj`.
3. **Shadow Field Injection**: Siswa mengirim `create` pada `/submissions/sub_1` dengan field ilegal `isVerified: true` atau `score: 100`.
4. **Cross-Student Grade Snooping**: Siswa A mencoba `get` atau `list` pada `/submissions` milik Siswa B (`studentUid != request.auth.uid`).
5. **Cross-Student Journal Snooping**: Siswa A mencoba `get` pada `/pklJournals/{placementB}_{date}` milik Siswa B.
6. **Unassigned Mentor Approval**: Guru B mencoba mengubah status `/pklJournals/{journalA}` milik siswa bimbingan Guru A.
7. **Journal State Shortcutting**: Siswa mencoba mengubah status jurnal langsung dari `Draf` ke `Disetujui`.
8. **Locked Journal Tampering**: Siswa mencoba mengedit `activities` pada jurnal yang sudah berstatus `Dikirim` atau `Disetujui`.
9. **Post-Finalization Attendance Tampering**: Siswa atau guru mencoba mengubah `/lessonSessions/{sessionId}/attendance/{uid}` setelah status sesi induk `Difinalisasi`.
10. **Non-Participant Attendance Spoofing**: Siswa kelas lain mencoba mencatat absensi pada sesi kelas yang bukan kelasnya (`!(uid in parent.requiredParticipantUids)`).
11. **Resource / ID Poisoning**: Penyerang mengirim ID dokumen sepanjang 500 karakter atau string `body` sepanjang 200KB.
12. **Audit Log Deletion / Forgery**: Non-admin mencoba membuat, mengubah, atau menghapus `/auditLogs/{logId}`.
