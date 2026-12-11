import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendanceSummary,
  correctAttendancePostFinalization,
  detectScheduleConflict,
  evaluateAttendanceWindow,
  finalizeSessionAttendance,
  generateSessionsForDates,
  makeSessionId,
  recordSelfAttendance,
  recordTeacherExcusedAttendance,
} from './attendance';
import { parseJakartaDateTimeIso } from './time';
import type {
  AttendanceRecord,
  Enrollment,
  LessonSession,
  PklPeriod,
  ScheduleTemplate,
  UserProfile,
} from '../types/lms';

const period: PklPeriod = {
  id: 'per_2026_g1',
  name: 'PKL Gelombang 1 — 2026',
  startDate: '2026-10-01',
  endDate: '2026-12-31',
  lessonDurationMinutes: 45,
  openBeforeMinutes: 10,
  lateAfterMinutes: 15,
  closeAfterMinutes: 45,
  holidays: ['2026-12-25'],
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const templates: ScheduleTemplate[] = [
  {
    id: 'tpl_1',
    periodId: period.id,
    classId: 'cls_xii_tkj_1',
    subjectId: 'sub_asj',
    teacherUid: 'guru_1',
    dayOfWeek: 5, // Jumat
    periodNo: 1,
    startTime: '07:30',
    endTime: '08:15',
    active: true,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 'tpl_2',
    periodId: period.id,
    classId: 'cls_xii_tkj_1',
    subjectId: 'sub_asj', // Mata pelajaran sama, jam berurutan!
    teacherUid: 'guru_1',
    dayOfWeek: 5, // Jumat
    periodNo: 2,
    startTime: '08:15',
    endTime: '09:00',
    active: true,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
];

const enrollments: Enrollment[] = [
  {
    id: 'enr_1',
    studentUid: 'siswa_1',
    classId: 'cls_xii_tkj_1',
    periodId: period.id,
    active: true,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 'enr_2',
    studentUid: 'siswa_2',
    classId: 'cls_xii_tkj_1',
    periodId: period.id,
    active: true,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
];

const adminUser: UserProfile = {
  uid: 'admin_1',
  name: 'Admin SMK Ma\'rif 1',
  email: 'admin@smkmaarif1sa.sch.id',
  role: 'admin',
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

test('dua jam berurutan mapel sama menghasilkan dua sesi & mencegah sesi ganda serta hari libur', () => {
  // 2026-12-11 adalah hari Jumat (dayOfWeek = 5), 2026-12-25 hari libur (Jumat)
  const sessions = generateSessionsForDates({
    period,
    templates,
    enrollments,
    existingSessions: [],
    dates: ['2026-12-11', '2026-12-25'],
    nowIso: '2026-12-11T00:00:00.000Z',
  });

  assert.equal(sessions.length, 2);
  assert.equal(sessions[0].id, makeSessionId('2026-12-11', 'cls_xii_tkj_1', 1));
  assert.equal(sessions[1].id, makeSessionId('2026-12-11', 'cls_xii_tkj_1', 2));
  assert.deepEqual(sessions[0].requiredParticipantUids, ['guru_1', 'siswa_1', 'siswa_2']);

  // Jalankan ulang tidak menghasilkan sesi ganda
  const secondRun = generateSessionsForDates({
    period,
    templates,
    enrollments,
    existingSessions: sessions,
    dates: ['2026-12-11'],
    nowIso: '2026-12-11T00:00:00.000Z',
  });
  assert.equal(secondRun.length, 0);
});

test('deteksi bentrok jadwal pada kelas atau guru di jam pelajaran yang sama', () => {
  const conflictClass = detectScheduleConflict(templates, {
    id: 'tpl_new',
    periodId: period.id,
    classId: 'cls_xii_tkj_1',
    teacherUid: 'guru_lain',
    dayOfWeek: 5,
    periodNo: 1,
  });
  assert.ok(conflictClass?.includes('kelas sudah memiliki pelajaran'));

  const conflictTeacher = detectScheduleConflict(templates, {
    id: 'tpl_new_2',
    periodId: period.id,
    classId: 'cls_xii_mp_1',
    teacherUid: 'guru_1',
    dayOfWeek: 5,
    periodNo: 2,
  });
  assert.ok(conflictTeacher?.includes('guru pengampu sudah terjadwal'));
});

test('absensi siswa saat guru belum absen, idempotensi pengiriman ganda, dan dua jam berurutan terpisah', () => {
  const sessions = generateSessionsForDates({
    period,
    templates,
    enrollments,
    existingSessions: [],
    dates: ['2026-12-11'],
    nowIso: '2026-12-11T00:00:00.000Z',
  });
  const [jam1, jam2] = sessions;

  // Siswa absen Jam 1 pukul 07:35 WIB (tepat waktu -> Hadir) sementara guru belum absen
  const t0735 = Date.parse(parseJakartaDateTimeIso('2026-12-11', '07:35'));
  const res1 = recordSelfAttendance({
    session: jam1,
    uid: 'siswa_1',
    participantRole: 'student',
    nowMs: t0735,
  });
  assert.equal(res1.ok, true);
  if (!res1.ok) return;
  assert.equal(res1.record.status, 'Hadir');
  assert.equal(res1.alreadyRecorded, false);

  // Kirim ulang pada jam terlambat (07:50 WIB) -> mengembalikan catatan lama (Hadir), tidak menimpa
  const t0750 = Date.parse(parseJakartaDateTimeIso('2026-12-11', '07:50'));
  const resDup = recordSelfAttendance({
    session: jam1,
    existingRecord: res1.record,
    uid: 'siswa_1',
    participantRole: 'student',
    nowMs: t0750,
  });
  assert.equal(resDup.ok, true);
  if (!resDup.ok) return;
  assert.equal(resDup.alreadyRecorded, true);
  assert.equal(resDup.record.status, 'Hadir');

  // Guru absen pada Jam 1 pukul 07:50 WIB (> 07:45 lateAt -> Terlambat)
  const guruJam1 = recordSelfAttendance({
    session: jam1,
    uid: 'guru_1',
    participantRole: 'teacher',
    nowMs: t0750,
  });
  assert.equal(guruJam1.ok, true);
  if (!guruJam1.ok) return;
  assert.equal(guruJam1.record.status, 'Terlambat');

  // Pada Jam 2 (mulai 08:15 WIB), siswa_1 absen terpisah pukul 08:18 WIB -> Hadir
  const t0818 = Date.parse(parseJakartaDateTimeIso('2026-12-11', '08:18'));
  const siswaJam2 = recordSelfAttendance({
    session: jam2,
    uid: 'siswa_1',
    participantRole: 'student',
    nowMs: t0818,
  });
  assert.equal(siswaJam2.ok, true);
  if (!siswaJam2.ok) return;
  assert.equal(siswaJam2.record.sessionId, jam2.id);
  assert.equal(siswaJam2.record.status, 'Hadir');
});

test('penolakan di luar jendela absensi (sebelum buka & sesudah tutup) serta bukan peserta wajib', () => {
  const [jam1] = generateSessionsForDates({
    period,
    templates,
    enrollments,
    existingSessions: [],
    dates: ['2026-12-11'],
    nowIso: '2026-12-11T00:00:00.000Z',
  });

  // Sebelum buka (07:00 WIB, padahal openAt 07:20 WIB)
  const tEarly = Date.parse(parseJakartaDateTimeIso('2026-12-11', '07:00'));
  assert.equal(evaluateAttendanceWindow(jam1, tEarly).phase, 'Belum Dibuka');
  const earlyAttempt = recordSelfAttendance({
    session: jam1,
    uid: 'siswa_1',
    participantRole: 'student',
    nowMs: tEarly,
  });
  assert.equal(earlyAttempt.ok, false);

  // Sesudah tutup (08:20 WIB, padahal closeAt 08:15 WIB)
  const tLate = Date.parse(parseJakartaDateTimeIso('2026-12-11', '08:20'));
  assert.equal(evaluateAttendanceWindow(jam1, tLate).phase, 'Ditutup');
  const lateAttempt = recordSelfAttendance({
    session: jam1,
    uid: 'siswa_1',
    participantRole: 'student',
    nowMs: tLate,
  });
  assert.equal(lateAttempt.ok, false);

  // Siswa kelas lain ditolak meski jendela sedang buka
  const tOpen = Date.parse(parseJakartaDateTimeIso('2026-12-11', '07:35'));
  const outsider = recordSelfAttendance({
    session: jam1,
    uid: 'siswa_kelas_lain',
    participantRole: 'student',
    nowMs: tOpen,
  });
  assert.equal(outsider.ok, false);
});

test('guru catat Izin/Sakit, finalisasi Alpa idempoten, koreksi Admin pasca-finalisasi, dan rumus laporan', () => {
  const [jam1, jam2] = generateSessionsForDates({
    period,
    templates,
    enrollments,
    existingSessions: [],
    dates: ['2026-12-11'],
    nowIso: '2026-12-11T00:00:00.000Z',
  });

  const t0735 = Date.parse(parseJakartaDateTimeIso('2026-12-11', '07:35'));
  const recordsJam1: Record<string, AttendanceRecord> = {};

  // siswa_1 Hadir, siswa_2 dicatat Sakit oleh guru_1, guru_1 belum absen (nanti jadi Alpa saat finalisasi)
  const r1 = recordSelfAttendance({ session: jam1, uid: 'siswa_1', participantRole: 'student', nowMs: t0735 });
  assert.equal(r1.ok, true);
  if (r1.ok) recordsJam1[r1.record.uid] = r1.record;

  const r2 = recordTeacherExcusedAttendance({
    session: jam1,
    teacherUid: 'guru_1',
    studentUid: 'siswa_2',
    status: 'Sakit',
    note: 'Surat keterangan dokter puskesmas',
    nowMs: t0735,
  });
  assert.equal(r2.ok, true);
  if (r2.ok) recordsJam1[r2.record.uid] = r2.record;

  // Finalisasi setelah tutup (08:30 WIB)
  const t0830 = Date.parse(parseJakartaDateTimeIso('2026-12-11', '08:30'));
  const fin = finalizeSessionAttendance({
    session: jam1,
    existingRecords: recordsJam1,
    nowMs: t0830,
    actorUid: 'scheduler',
  });
  assert.equal(fin.ok, true);
  if (!fin.ok) return;
  assert.equal(fin.updatedSession.status, 'Difinalisasi');
  assert.equal(fin.createdAlpaRecords.length, 1);
  assert.equal(fin.createdAlpaRecords[0].uid, 'guru_1');
  assert.equal(fin.createdAlpaRecords[0].status, 'Alpa');

  for (const rec of fin.createdAlpaRecords) recordsJam1[rec.uid] = rec;

  // Finalisasi ulang aman (idempoten -> 0 Alpa baru)
  const finAgain = finalizeSessionAttendance({
    session: fin.updatedSession,
    existingRecords: recordsJam1,
    nowMs: t0830 + 60_000,
    actorUid: adminUser.uid,
  });
  assert.equal(finAgain.ok, true);
  if (finAgain.ok) assert.equal(finAgain.createdAlpaRecords.length, 0);

  // Guru tidak bisa lagi mengubah status setelah finalisasi
  const blockedTeacherEdit = recordTeacherExcusedAttendance({
    session: fin.updatedSession,
    teacherUid: 'guru_1',
    studentUid: 'siswa_2',
    status: 'Izin',
    note: 'Coba ubah pasca finalisasi',
    nowMs: t0830 + 120_000,
  });
  assert.equal(blockedTeacherEdit.ok, false);

  // Admin mengoreksi guru_1 dari Alpa -> Hadir dengan alasan tercatat di auditLog
  const corr = correctAttendancePostFinalization({
    session: fin.updatedSession,
    existingRecord: recordsJam1.guru_1,
    adminUser,
    targetUid: 'guru_1',
    participantRole: 'teacher',
    newStatus: 'Hadir',
    reason: 'Kendala jaringan saat jam pertama, bukti hadir di ruang praktik',
    nowMs: t0830 + 180_000,
  });
  assert.equal(corr.ok, true);
  if (!corr.ok) return;
  recordsJam1.guru_1 = corr.record;
  assert.equal(corr.auditLog.previousStatus, 'Alpa');
  assert.equal(corr.auditLog.newStatus, 'Hadir');
  assert.equal(corr.auditLog.actorUid, adminUser.uid);

  // Sesi jam2 dibatalkan -> harus dikecualikan dari laporan
  const cancelledJam2: LessonSession = { ...jam2, status: 'Batal', cancelReason: 'Rapat koordinasi PKL' };

  const summaryStudents = calculateAttendanceSummary({
    sessions: [fin.updatedSession, cancelledJam2],
    attendanceBySession: { [fin.updatedSession.id]: recordsJam1 },
    roleFilter: 'student',
  });
  assert.equal(summaryStudents.finalizedRequiredCount, 2); // siswa_1 (Hadir) & siswa_2 (Sakit)
  assert.equal(summaryStudents.presentAndLateCount, 1);
  assert.equal(summaryStudents.percentage, 50);

  // Jika hanya ada sesi batal, pembagi nol -> percentage null
  const emptySummary = calculateAttendanceSummary({
    sessions: [cancelledJam2],
    attendanceBySession: {},
    roleFilter: 'student',
  });
  assert.equal(emptySummary.finalizedRequiredCount, 0);
  assert.equal(emptySummary.percentage, null);
});
