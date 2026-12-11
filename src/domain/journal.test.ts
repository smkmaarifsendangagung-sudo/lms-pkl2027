import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateJournalProgress,
  makeJournalId,
  reopenApprovedJournalByAdmin,
  reviewJournalByMentor,
  saveOrSubmitStudentJournal,
} from './journal';
import type { PklPlacement, UserProfile } from '../types/lms';

const placement: PklPlacement = {
  id: 'plc_siswa1',
  periodId: 'per_2026_g1',
  studentUid: 'siswa_1',
  classId: 'cls_xii_tkj_1',
  siteId: 'site_1',
  unitKerja: 'Divisi Jaringan & Server',
  mentorUid: 'guru_pembimbing_1',
  startDate: '2026-12-07', // Senin
  endDate: '2026-12-31',
  workingDays: [1, 2, 3, 4, 5], // Senin-Jumat
  holidays: ['2026-12-09'], // Rabu libur
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const student: UserProfile = {
  uid: 'siswa_1',
  name: 'Ahmad Fauzi',
  email: 'ahmad@smkmaarif1sa.sch.id',
  role: 'student',
  classId: 'cls_xii_tkj_1',
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const mentor: UserProfile = {
  uid: 'guru_pembimbing_1',
  name: 'Budi Santoso, S.Kom.',
  email: 'budi@smkmaarif1sa.sch.id',
  role: 'teacher',
  isPembimbing: true,
  isPengampu: true,
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const admin: UserProfile = {
  uid: 'admin_1',
  name: 'Admin Sekolah',
  email: 'admin@smkmaarif1sa.sch.id',
  role: 'admin',
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

test('alur lengkap jurnal: Draf -> Dikirim (terkunci) -> Perlu Revisi (wajib komentar) -> Dikirim -> Disetujui -> Admin buka kembali', () => {
  // 1. Tolak tanggal melewati hari ini
  const futureRes = saveOrSubmitStudentJournal({
    placement,
    student,
    date: '2026-12-12',
    todayJakarta: '2026-12-11',
    entryType: 'Berkegiatan',
    activities: [],
    targetStatus: 'Draf',
    nowIso: '2026-12-11T09:00:00.000Z',
  });
  assert.equal(futureRes.ok, false);

  // 2. Simpan Draf (ID deterministik)
  const draftRes = saveOrSubmitStudentJournal({
    placement,
    student,
    date: '2026-12-11',
    todayJakarta: '2026-12-11',
    entryType: 'Berkegiatan',
    activities: [
      {
        id: 'act_1',
        startTime: '08:00',
        endTime: '11:30',
        description: 'Crimping kabel UTP dan konfigurasi VLAN pada switch lantai 2',
        competencyResult: 'Mampu mengonfigurasi VLAN trunk dan access port',
        obstacle: 'Label port panel sebagian pudar',
        followUpPlan: 'Melakukan pelabelan ulang bersama teknisi',
      },
    ],
    targetStatus: 'Draf',
    nowIso: '2026-12-11T09:00:00.000Z',
  });
  assert.equal(draftRes.ok, true);
  if (!draftRes.ok) return;
  assert.equal(draftRes.journal.id, makeJournalId(placement.id, '2026-12-11'));
  assert.equal(draftRes.journal.status, 'Draf');

  // 3. Kirim ke Pembimbing
  const submitRes = saveOrSubmitStudentJournal({
    existing: draftRes.journal,
    placement,
    student,
    date: '2026-12-11',
    todayJakarta: '2026-12-11',
    entryType: 'Berkegiatan',
    activities: draftRes.journal.activities,
    targetStatus: 'Dikirim',
    nowIso: '2026-12-11T10:00:00.000Z',
  });
  assert.equal(submitRes.ok, true);
  if (!submitRes.ok) return;
  assert.equal(submitRes.journal.status, 'Dikirim');

  // 4. Siswa tidak dapat mengedit saat status Dikirim
  const lockedEdit = saveOrSubmitStudentJournal({
    existing: submitRes.journal,
    placement,
    student,
    date: '2026-12-11',
    todayJakarta: '2026-12-11',
    entryType: 'Berkegiatan',
    activities: draftRes.journal.activities,
    targetStatus: 'Draf',
    nowIso: '2026-12-11T10:05:00.000Z',
  });
  assert.equal(lockedEdit.ok, false);

  // 5. Pembimbing minta revisi tanpa komentar -> ditolak
  const revNoComment = reviewJournalByMentor({
    journal: submitRes.journal,
    mentor,
    decision: 'Perlu Revisi',
    comment: ' ',
    nowIso: '2026-12-11T11:00:00.000Z',
  });
  assert.equal(revNoComment.ok, false);

  // 6. Pembimbing minta revisi dengan komentar -> Perlu Revisi
  const revOk = reviewJournalByMentor({
    journal: submitRes.journal,
    mentor,
    decision: 'Perlu Revisi',
    comment: 'Mohon tambahkan jumlah port VLAN yang dikonfigurasi.',
    nowIso: '2026-12-11T11:05:00.000Z',
  });
  assert.equal(revOk.ok, true);
  if (!revOk.ok) return;
  assert.equal(revOk.journal.status, 'Perlu Revisi');

  // 7. Siswa perbaiki dan kirim ulang -> Dikirim
  const resubmit = saveOrSubmitStudentJournal({
    existing: revOk.journal,
    placement,
    student,
    date: '2026-12-11',
    todayJakarta: '2026-12-11',
    entryType: 'Berkegiatan',
    activities: [
      {
        ...draftRes.journal.activities[0],
        description: 'Crimping kabel UTP dan konfigurasi 12 port VLAN pada switch lantai 2',
      },
    ],
    targetStatus: 'Dikirim',
    nowIso: '2026-12-11T12:00:00.000Z',
  });
  assert.equal(resubmit.ok, true);
  if (!resubmit.ok) return;

  // 8. Pembimbing menyetujui -> Disetujui
  const approved = reviewJournalByMentor({
    journal: resubmit.journal,
    mentor,
    decision: 'Disetujui',
    comment: 'Sudah lengkap dan sesuai kompetensi TKJ.',
    nowIso: '2026-12-11T13:00:00.000Z',
  });
  assert.equal(approved.ok, true);
  if (!approved.ok) return;
  assert.equal(approved.journal.status, 'Disetujui');

  // 9. Admin membuka kembali jurnal Disetujui dengan alasan -> menghasilkan audit log
  const reopened = reopenApprovedJournalByAdmin({
    journal: approved.journal,
    admin,
    reason: 'Siswa perlu melampirkan foto dokumentasi revisi',
    nowIso: '2026-12-11T14:00:00.000Z',
  });
  assert.equal(reopened.ok, true);
  if (!reopened.ok) return;
  assert.equal(reopened.journal.status, 'Perlu Revisi');
  assert.equal(reopened.auditLog.previousStatus, 'Disetujui');
  assert.equal(reopened.auditLog.newStatus, 'Perlu Revisi');
});

test('perhitungan progres jurnal menghitung hari kerja berlalu kecuali libur & menangani pembagi nol', () => {
  // 2026-12-07 (Sen), 08 (Sel), 09 (Rab - LIBUR), 10 (Kam), 11 (Jum) -> 4 hari kerja berlalu
  const j1 = saveOrSubmitStudentJournal({
    placement,
    student,
    date: '2026-12-07',
    todayJakarta: '2026-12-11',
    entryType: 'Izin',
    activities: [],
    absenceReason: 'Mengurus surat dispensasi sekolah',
    targetStatus: 'Dikirim',
    nowIso: '2026-12-07T09:00:00.000Z',
  });
  assert.equal(j1.ok, true);
  if (!j1.ok) return;
  const approved1 = reviewJournalByMentor({
    journal: j1.journal,
    mentor,
    decision: 'Disetujui',
    comment: 'Diterima',
    nowIso: '2026-12-07T15:00:00.000Z',
  });
  assert.equal(approved1.ok, true);
  if (!approved1.ok) return;

  const progress = calculateJournalProgress({
    placement,
    journals: [approved1.journal],
    todayJakarta: '2026-12-11',
  });
  assert.equal(progress.elapsedWorkingDays, 4);
  assert.equal(progress.approvedWorkingDays, 1);
  assert.equal(progress.percentage, 25);
  assert.equal(progress.counts['Belum Diisi'], 3);

  // Sebelum masa penempatan mulai -> pembagi nol -> percentage null
  const beforeStart = calculateJournalProgress({
    placement,
    journals: [],
    todayJakarta: '2026-12-01',
  });
  assert.equal(beforeStart.elapsedWorkingDays, 0);
  assert.equal(beforeStart.percentage, null);
});
