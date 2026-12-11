import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canGradeSubmission,
  canReadJournal,
  canReadSubmission,
  canReviewJournal,
  getAllowedNavTabs,
  isSafeHttpUrl,
} from './rbac';
import { buildAttendanceCsv, buildGradesCsv, buildJournalsCsv } from './csv';
import type {
  Assignment,
  AttendanceRecord,
  ClassRoom,
  LessonSession,
  PklJournal,
  PklSite,
  Subject,
  Submission,
  UserProfile,
} from '../types/lms';

const siswaA: UserProfile = {
  uid: 'siswa_a',
  name: 'Rina Marlina',
  email: 'rina@smkmaarif1sa.sch.id',
  role: 'student',
  classId: 'cls_1',
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const siswaB: UserProfile = {
  ...siswaA,
  uid: 'siswa_b',
  name: 'Dedi Kurniawan',
  email: 'dedi@smkmaarif1sa.sch.id',
};

const guruDual: UserProfile = {
  uid: 'guru_1',
  name: 'Budi Santoso, S.Kom.',
  email: 'budi@smkmaarif1sa.sch.id',
  role: 'teacher',
  isPengampu: true,
  isPembimbing: true,
  active: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const guruLain: UserProfile = {
  ...guruDual,
  uid: 'guru_2',
  name: 'Siti Rahmawati, S.Pd.',
  email: 'siti@smkmaarif1sa.sch.id',
};

const submissionA: Submission = {
  id: 'asg_1_siswa_a',
  assignmentId: 'asg_1',
  classId: 'cls_1',
  subjectId: 'sub_1',
  teacherUid: 'guru_1',
  studentUid: 'siswa_a',
  answerText: 'Laporan topologi jaringan',
  receiptCode: 'BKT-2026-001',
  status: 'Sudah Dinilai',
  score: 92,
  feedback: 'Sangat rapi',
  submittedAt: '2026-12-10T08:00:00.000Z',
  gradedAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

const assignment1: Assignment = {
  id: 'asg_1',
  periodId: 'per_1',
  classId: 'cls_1',
  subjectId: 'sub_1',
  teacherUid: 'guru_1',
  title: 'Desain Topologi VLAN',
  instructions: 'Buat topologi jaringan kantor.',
  dueAt: '2026-12-12T16:59:00.000Z',
  maxScore: 100,
  allowLate: true,
  status: 'Terbit',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const journalA: PklJournal = {
  id: 'plc_a_2026-12-10',
  placementId: 'plc_a',
  periodId: 'per_1',
  studentUid: 'siswa_a',
  classId: 'cls_1',
  siteId: 'site_1',
  mentorUid: 'guru_1',
  date: '2026-12-10',
  entryType: 'Berkegiatan',
  activities: [
    {
      id: 'a1',
      startTime: '08:00',
      endTime: '12:00',
      description: 'Instalasi Mikrotik',
      competencyResult: 'Router terkonfigurasi NAT',
    },
  ],
  status: 'Disetujui',
  history: [],
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T12:00:00.000Z',
};

test('isolasi akses: akun lain tidak dapat membuka nilai/tugas atau jurnal pribadi', () => {
  assert.equal(canReadSubmission(siswaA, submissionA), true);
  assert.equal(canReadSubmission(siswaB, submissionA), false);
  assert.equal(canReadSubmission(guruDual, submissionA), true);
  assert.equal(canReadSubmission(guruLain, submissionA), false);

  assert.equal(canGradeSubmission(guruDual, assignment1), true);
  assert.equal(canGradeSubmission(guruLain, assignment1), false);
  assert.equal(canGradeSubmission(siswaA, assignment1), false);

  assert.equal(canReadJournal(siswaA, journalA), true);
  assert.equal(canReadJournal(siswaB, journalA), false);
  assert.equal(canReadJournal(guruDual, journalA), true);
  assert.equal(canReadJournal(guruLain, journalA), false);
  assert.equal(canReviewJournal(guruLain, journalA), false);

  // Guru peran ganda memiliki menu KBM dan Pembimbing
  const dualTabs = getAllowedNavTabs(guruDual);
  assert.ok(dualTabs.includes('absensi'));
  assert.ok(dualTabs.includes('kbm'));
  assert.ok(dualTabs.includes('pembimbing'));

  // Validasi URL aman (blokir javascript:)
  assert.equal(isSafeHttpUrl('https://smkmaarif1sa.sch.id/modul.pdf'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
});

test('ekspor CSV absensi, nilai, dan jurnal cocok dengan data sumber & menyertakan tanggal serta nomor jam pelajaran', () => {
  const session: LessonSession = {
    id: '2026-12-10_cls_1_j2',
    periodId: 'per_1',
    date: '2026-12-10',
    classId: 'cls_1',
    subjectId: 'sub_1',
    periodNo: 2,
    teacherUid: 'guru_1',
    startTime: '08:15',
    endTime: '09:00',
    openAt: '2026-12-10T01:05:00.000Z',
    lateAt: '2026-12-10T01:30:00.000Z',
    closeAt: '2026-12-10T02:00:00.000Z',
    status: 'Difinalisasi',
    requiredParticipantUids: ['guru_1', 'siswa_a'],
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T02:05:00.000Z',
  };

  const att: Record<string, Record<string, AttendanceRecord>> = {
    [session.id]: {
      guru_1: {
        uid: 'guru_1',
        sessionId: session.id,
        participantRole: 'teacher',
        status: 'Hadir',
        recordedByUid: 'guru_1',
        recordedAt: '2026-12-10T01:15:00.000Z',
        updatedAt: '2026-12-10T01:15:00.000Z',
      },
      siswa_a: {
        uid: 'siswa_a',
        sessionId: session.id,
        participantRole: 'student',
        status: 'Terlambat',
        recordedByUid: 'siswa_a',
        recordedAt: '2026-12-10T01:35:00.000Z',
        updatedAt: '2026-12-10T01:35:00.000Z',
      },
    },
  };

  const usersByUid = { guru_1: guruDual, siswa_a: siswaA };
  const classesById: Record<string, ClassRoom> = {
    cls_1: {
      id: 'cls_1',
      name: 'XI TKJ 1',
      grade: 'XI',
      departmentId: 'dep_tkj',
      active: true,
      createdAt: '',
      updatedAt: '',
    },
  };
  const subjectsById: Record<string, Subject> = {
    sub_1: {
      id: 'sub_1',
      code: 'ASJ',
      name: 'Administrasi Sistem Jaringan',
      active: true,
      createdAt: '',
      updatedAt: '',
    },
  };
  const sitesById: Record<string, PklSite> = {
    site_1: {
      id: 'site_1',
      name: 'PT Lampung Fiber Mandiri',
      address: 'Bandar Jaya',
      active: true,
      createdAt: '',
      updatedAt: '',
    },
  };

  const attCsv = buildAttendanceCsv({
    sessions: [session],
    attendanceBySession: att,
    usersByUid,
    classesById,
    subjectsById,
  });
  const attLines = attCsv.split('\r\n');
  assert.ok(attLines[0].includes('tanggal,nomor_jam_pelajaran'));
  assert.equal(attLines.length, 3); // header + 2 peserta
  assert.ok(attLines[2].includes('2026-12-10,2,08:15,09:00,XI TKJ 1'));
  assert.ok(attLines[2].includes('Rina Marlina,Siswa,Terlambat'));

  const gradesCsv = buildGradesCsv({
    assignments: [assignment1],
    submissions: [submissionA],
    usersByUid,
    classesById,
    subjectsById,
  });
  assert.ok(gradesCsv.includes('Desain Topologi VLAN'));
  assert.ok(gradesCsv.includes('BKT-2026-001'));
  assert.ok(gradesCsv.includes(',92,100,'));

  const journalsCsv = buildJournalsCsv({
    journals: [journalA],
    usersByUid,
    classesById,
    sitesById,
  });
  assert.ok(journalsCsv.includes('PT Lampung Fiber Mandiri'));
  assert.ok(journalsCsv.includes('Instalasi Mikrotik'));
  assert.ok(journalsCsv.includes('Disetujui'));
});
