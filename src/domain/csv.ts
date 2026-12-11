import type {
  AttendanceRecord,
  Assignment,
  ClassRoom,
  LessonSession,
  PklJournal,
  PklSite,
  Subject,
  Submission,
  UserProfile,
} from '../types/lms';

/**
 * Mengamankan nilai CSV dari pemisah koma/kutip dan injeksi rumus spreadsheet.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export function buildAttendanceCsv(params: {
  sessions: LessonSession[];
  attendanceBySession: Record<string, Record<string, AttendanceRecord>>;
  usersByUid: Record<string, UserProfile>;
  classesById: Record<string, ClassRoom>;
  subjectsById: Record<string, Subject>;
}): string {
  const { sessions, attendanceBySession, usersByUid, classesById, subjectsById } = params;
  const headers = [
    'tanggal',
    'nomor_jam_pelajaran',
    'jam_mulai',
    'jam_selesai',
    'kelas',
    'mata_pelajaran',
    'status_sesi',
    'nama_peserta',
    'peran',
    'status_absensi',
    'catatan',
  ];

  const rows: Array<Array<string | number>> = [];
  for (const s of sessions) {
    if (s.status === 'Batal') continue;
    const records = attendanceBySession[s.id] ?? {};
    for (const uid of s.requiredParticipantUids) {
      const user = usersByUid[uid];
      const rec = records[uid];
      rows.push([
        s.date,
        s.periodNo,
        s.startTime,
        s.endTime,
        classesById[s.classId]?.name ?? s.classId,
        subjectsById[s.subjectId]?.name ?? s.subjectId,
        s.status,
        user?.name ?? uid,
        user?.role === 'teacher' ? 'Guru' : 'Siswa',
        rec?.status ?? 'Belum Absen',
        rec?.note ?? '',
      ]);
    }
  }

  return toCsv(headers, rows);
}

export function buildGradesCsv(params: {
  assignments: Assignment[];
  submissions: Submission[];
  usersByUid: Record<string, UserProfile>;
  classesById: Record<string, ClassRoom>;
  subjectsById: Record<string, Subject>;
}): string {
  const { assignments, submissions, usersByUid, classesById, subjectsById } = params;
  const assignmentsById = Object.fromEntries(assignments.map((a) => [a.id, a]));

  const headers = [
    'tugas',
    'kelas',
    'mata_pelajaran',
    'nama_siswa',
    'nis',
    'status',
    'nilai',
    'nilai_maksimum',
    'kode_bukti',
    'waktu_kumpul',
    'umpan_balik',
  ];

  const rows = submissions.map((sub) => {
    const asg = assignmentsById[sub.assignmentId];
    const student = usersByUid[sub.studentUid];
    return [
      asg?.title ?? sub.assignmentId,
      classesById[sub.classId]?.name ?? sub.classId,
      subjectsById[sub.subjectId]?.name ?? sub.subjectId,
      student?.name ?? sub.studentUid,
      student?.nisOrNip ?? '',
      sub.status,
      sub.score ?? '',
      asg?.maxScore ?? 100,
      sub.receiptCode,
      sub.submittedAt,
      sub.feedback ?? '',
    ];
  });

  return toCsv(headers, rows);
}

export function buildJournalsCsv(params: {
  journals: PklJournal[];
  usersByUid: Record<string, UserProfile>;
  classesById: Record<string, ClassRoom>;
  sitesById: Record<string, PklSite>;
}): string {
  const { journals, usersByUid, classesById, sitesById } = params;
  const headers = [
    'tanggal',
    'nama_siswa',
    'kelas',
    'tempat_pkl',
    'pembimbing',
    'jenis_entri',
    'ringkasan_kegiatan',
    'status',
    'komentar_pembimbing',
  ];

  const rows = journals.map((j) => {
    const summary =
      j.entryType === 'Berkegiatan'
        ? j.activities.map((a) => `[${a.startTime}-${a.endTime}] ${a.description}`).join('; ')
        : j.absenceReason ?? j.entryType;
    return [
      j.date,
      usersByUid[j.studentUid]?.name ?? j.studentUid,
      classesById[j.classId]?.name ?? j.classId,
      sitesById[j.siteId]?.name ?? j.siteId,
      usersByUid[j.mentorUid]?.name ?? j.mentorUid,
      j.entryType,
      summary,
      j.status,
      j.mentorComment ?? '',
    ];
  });

  return toCsv(headers, rows);
}
