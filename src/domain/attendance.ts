import type {
  AttendanceRecord,
  AttendanceStatus,
  AuditLog,
  DisplayAttendanceStatus,
  Enrollment,
  LessonSession,
  PklPeriod,
  ScheduleTemplate,
  UserProfile,
} from '../types/lms';
import { addMinutesIso, getJakartaDayOfWeek, parseJakartaDateTimeIso } from './time';

export interface AttendanceWindowEvaluation {
  canAttend: boolean;
  phase: 'Belum Dibuka' | 'Buka' | 'Terlambat' | 'Ditutup' | 'Difinalisasi' | 'Batal';
  suggestedStatus: 'Hadir' | 'Terlambat' | null;
  reason?: string;
}

export interface AttendanceSummary {
  finalizedRequiredCount: number;
  presentAndLateCount: number;
  percentage: number | null; // null bila pembagi nol
  counts: Record<DisplayAttendanceStatus, number>;
}

/**
 * ID sesi deterministik per kombinasi tanggal, kelas, dan nomor jam pelajaran.
 * Dua jam berturut-turut untuk mata pelajaran yang sama menghasilkan dua ID berbeda.
 */
export function makeSessionId(date: string, classId: string, periodNo: number): string {
  return `${date}_${classId}_j${periodNo}`;
}

/**
 * Mendeteksi bentrok jadwal pada kelas atau guru di hari & nomor jam pelajaran yang sama.
 */
export function detectScheduleConflict(
  existingTemplates: ScheduleTemplate[],
  candidate: Pick<ScheduleTemplate, 'id' | 'periodId' | 'classId' | 'teacherUid' | 'dayOfWeek' | 'periodNo'>
): string | null {
  for (const tpl of existingTemplates) {
    if (!tpl.active) continue;
    if (tpl.id === candidate.id) continue;
    if (tpl.periodId !== candidate.periodId) continue;
    if (tpl.dayOfWeek !== candidate.dayOfWeek || tpl.periodNo !== candidate.periodNo) continue;

    if (tpl.classId === candidate.classId) {
      return `Bentrok jadwal: kelas sudah memiliki pelajaran pada jam ke-${candidate.periodNo}.`;
    }
    if (tpl.teacherUid === candidate.teacherUid) {
      return `Bentrok jadwal: guru pengampu sudah terjadwal di kelas lain pada jam ke-${candidate.periodNo}.`;
    }
  }
  return null;
}

/**
 * Menghasilkan sesi pelajaran harian dari template jadwal mingguan untuk tanggal tertentu.
 * Mencegah sesi ganda dan melewati hari libur periode.
 */
export function generateSessionsForDates(params: {
  period: PklPeriod;
  templates: ScheduleTemplate[];
  enrollments: Enrollment[];
  existingSessions: LessonSession[];
  dates: string[];
  nowIso: string;
}): LessonSession[] {
  const { period, templates, enrollments, existingSessions, dates, nowIso } = params;
  const holidaySet = new Set(period.holidays);
  const existingIds = new Set(existingSessions.map((s) => s.id));
  const created: LessonSession[] = [];

  for (const date of dates) {
    if (date < period.startDate || date > period.endDate) continue;
    if (holidaySet.has(date)) continue;

    const dow = getJakartaDayOfWeek(date);
    const matchingTemplates = templates.filter(
      (t) => t.active && t.periodId === period.id && t.dayOfWeek === dow
    );

    for (const tpl of matchingTemplates) {
      const sessionId = makeSessionId(date, tpl.classId, tpl.periodNo);
      if (existingIds.has(sessionId)) continue;

      const startIso = parseJakartaDateTimeIso(date, tpl.startTime);
      const openAt = addMinutesIso(startIso, -period.openBeforeMinutes);
      const lateAt = addMinutesIso(startIso, period.lateAfterMinutes);
      const closeAt = addMinutesIso(startIso, period.closeAfterMinutes);

      const classStudentUids = enrollments
        .filter((e) => e.active && e.periodId === period.id && e.classId === tpl.classId)
        .map((e) => e.studentUid);

      const requiredParticipantUids = Array.from(new Set([tpl.teacherUid, ...classStudentUids]));

      created.push({
        id: sessionId,
        periodId: period.id,
        date,
        classId: tpl.classId,
        subjectId: tpl.subjectId,
        periodNo: tpl.periodNo,
        teacherUid: tpl.teacherUid,
        startTime: tpl.startTime,
        endTime: tpl.endTime,
        openAt,
        lateAt,
        closeAt,
        status: 'Terjadwal',
        requiredParticipantUids,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      existingIds.add(sessionId);
    }
  }

  return created;
}

export function evaluateAttendanceWindow(
  session: LessonSession,
  nowMs: number
): AttendanceWindowEvaluation {
  if (session.status === 'Batal') {
    return {
      canAttend: false,
      phase: 'Batal',
      suggestedStatus: null,
      reason: 'Sesi pelajaran dibatalkan.',
    };
  }
  if (session.status === 'Difinalisasi') {
    return {
      canAttend: false,
      phase: 'Difinalisasi',
      suggestedStatus: null,
      reason: 'Sesi pelajaran sudah difinalisasi.',
    };
  }

  const openMs = Date.parse(session.openAt);
  const lateMs = Date.parse(session.lateAt);
  const closeMs = Date.parse(session.closeAt);

  if (nowMs < openMs) {
    return {
      canAttend: false,
      phase: 'Belum Dibuka',
      suggestedStatus: null,
      reason: 'Jendela absensi belum dibuka.',
    };
  }
  if (nowMs > closeMs) {
    return {
      canAttend: false,
      phase: 'Ditutup',
      suggestedStatus: null,
      reason: 'Jendela absensi sudah ditutup.',
    };
  }
  if (nowMs > lateMs) {
    return {
      canAttend: true,
      phase: 'Terlambat',
      suggestedStatus: 'Terlambat',
    };
  }
  return {
    canAttend: true,
    phase: 'Buka',
    suggestedStatus: 'Hadir',
  };
}

export function isEffectiveSessionTeacher(session: LessonSession, uid: string): boolean {
  return session.teacherUid === uid || session.substituteTeacherUid === uid;
}

/**
 * Mencatat absensi mandiri guru atau siswa dengan idempotensi penuh.
 * Siswa tetap dapat absen meski guru belum absen.
 */
export function recordSelfAttendance(params: {
  session: LessonSession;
  existingRecord?: AttendanceRecord;
  uid: string;
  participantRole: 'teacher' | 'student';
  nowMs: number;
}): { ok: true; record: AttendanceRecord; alreadyRecorded: boolean } | { ok: false; error: string } {
  const { session, existingRecord, uid, participantRole, nowMs } = params;

  const isParticipant =
    session.requiredParticipantUids.includes(uid) ||
    (participantRole === 'teacher' && isEffectiveSessionTeacher(session, uid));

  if (!isParticipant) {
    return { ok: false, error: 'Anda bukan peserta wajib atau pengampu pada sesi ini.' };
  }

  // Permintaan ulang mengembalikan catatan yang sudah ada (idempoten)
  if (existingRecord) {
    return { ok: true, record: existingRecord, alreadyRecorded: true };
  }

  const evalResult = evaluateAttendanceWindow(session, nowMs);
  if (!evalResult.canAttend || !evalResult.suggestedStatus) {
    return { ok: false, error: evalResult.reason ?? 'Absensi tidak dapat dilakukan saat ini.' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const record: AttendanceRecord = {
    uid,
    sessionId: session.id,
    participantRole,
    status: evalResult.suggestedStatus,
    recordedByUid: uid,
    recordedAt: nowIso,
    updatedAt: nowIso,
  };

  return { ok: true, record, alreadyRecorded: false };
}

/**
 * Guru pengampu mencatat Izin atau Sakit bagi siswa pada sesi yang diampu sebelum finalisasi.
 */
export function recordTeacherExcusedAttendance(params: {
  session: LessonSession;
  existingRecord?: AttendanceRecord;
  teacherUid: string;
  studentUid: string;
  status: 'Izin' | 'Sakit';
  note: string;
  nowMs: number;
}): { ok: true; record: AttendanceRecord } | { ok: false; error: string } {
  const { session, existingRecord, teacherUid, studentUid, status, note, nowMs } = params;

  if (!isEffectiveSessionTeacher(session, teacherUid)) {
    return { ok: false, error: 'Hanya guru pengampu atau guru pengganti sesi ini yang berwenang.' };
  }
  if (session.status === 'Batal') {
    return { ok: false, error: 'Sesi sudah dibatalkan.' };
  }
  if (session.status === 'Difinalisasi') {
    return {
      ok: false,
      error: 'Sesi sudah difinalisasi. Koreksi absensi pasca-finalisasi hanya dapat dilakukan oleh Admin sekolah.',
    };
  }
  if (!session.requiredParticipantUids.includes(studentUid) || isEffectiveSessionTeacher(session, studentUid)) {
    return { ok: false, error: 'Siswa bukan peserta wajib pada sesi ini.' };
  }
  const cleanNote = note.trim();
  if (cleanNote.length < 3) {
    return { ok: false, error: 'Keterangan singkat izin/sakit wajib diisi (minimal 3 karakter).' };
  }

  const nowIso = new Date(nowMs).toISOString();
  return {
    ok: true,
    record: {
      uid: studentUid,
      sessionId: session.id,
      participantRole: 'student',
      status,
      note: cleanNote,
      recordedByUid: teacherUid,
      recordedAt: existingRecord?.recordedAt ?? nowIso,
      updatedAt: nowIso,
    },
  };
}

/**
 * Finalisasi sesi setelah jendela tutup: menetapkan Alpa bagi peserta wajib tanpa catatan.
 * Aman dijalankan ulang (idempoten). Sesi Batal dilewati.
 */
export function finalizeSessionAttendance(params: {
  session: LessonSession;
  existingRecords: Record<string, AttendanceRecord>;
  nowMs: number;
  actorUid: string;
  force?: boolean;
}): {
  ok: true;
  updatedSession: LessonSession;
  createdAlpaRecords: AttendanceRecord[];
  skipped: boolean;
} | { ok: false; error: string } {
  const { session, existingRecords, nowMs, actorUid, force = false } = params;

  if (session.status === 'Batal') {
    return { ok: true, updatedSession: session, createdAlpaRecords: [], skipped: true };
  }

  const closeMs = Date.parse(session.closeAt);
  if (!force && nowMs <= closeMs) {
    return { ok: false, error: 'Jendela absensi sesi belum ditutup.' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const effectiveParticipants = Array.from(
    new Set([
      ...session.requiredParticipantUids,
      session.substituteTeacherUid ?? session.teacherUid,
    ])
  );

  const createdAlpaRecords: AttendanceRecord[] = [];
  for (const uid of effectiveParticipants) {
    if (existingRecords[uid]) continue;
    const isTeacher = isEffectiveSessionTeacher(session, uid);
    createdAlpaRecords.push({
      uid,
      sessionId: session.id,
      participantRole: isTeacher ? 'teacher' : 'student',
      status: 'Alpa',
      note: 'Otomatis ditetapkan Alpa saat finalisasi sesi',
      recordedByUid: actorUid,
      recordedAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const updatedSession: LessonSession = {
    ...session,
    status: 'Difinalisasi',
    finalizedAt: session.finalizedAt ?? nowIso,
    updatedAt: nowIso,
  };

  return { ok: true, updatedSession, createdAlpaRecords, skipped: false };
}

/**
 * Koreksi absensi pasca-finalisasi khusus Admin dengan catatan audit lengkap.
 */
export function correctAttendancePostFinalization(params: {
  session: LessonSession;
  existingRecord?: AttendanceRecord;
  adminUser: UserProfile;
  targetUid: string;
  participantRole: 'teacher' | 'student';
  newStatus: AttendanceStatus;
  reason: string;
  nowMs: number;
}): { ok: true; record: AttendanceRecord; auditLog: AuditLog } | { ok: false; error: string } {
  const { session, existingRecord, adminUser, targetUid, participantRole, newStatus, reason, nowMs } = params;

  if (adminUser.role !== 'admin' || !adminUser.active) {
    return { ok: false, error: 'Koreksi pasca-finalisasi hanya diperbolehkan untuk Admin sekolah aktif.' };
  }
  if (session.status === 'Batal') {
    return { ok: false, error: 'Sesi batal tidak dapat dikoreksi.' };
  }
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    return { ok: false, error: 'Alasan koreksi wajib diisi (minimal 3 karakter).' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const previousStatus = existingRecord?.status ?? 'Belum Absen';

  const record: AttendanceRecord = {
    uid: targetUid,
    sessionId: session.id,
    participantRole,
    status: newStatus,
    note: cleanReason,
    recordedByUid: adminUser.uid,
    recordedAt: existingRecord?.recordedAt ?? nowIso,
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: `aud_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    entityType: 'attendance',
    entityId: `${session.id}/${targetUid}`,
    action: 'Koreksi Absensi Pasca-Finalisasi',
    previousStatus,
    newStatus,
    reason: cleanReason,
    actorUid: adminUser.uid,
    actorName: adminUser.name,
    createdAt: nowIso,
  };

  return { ok: true, record, auditLog };
}

/**
 * Menghitung rekap kehadiran:
 * Persentase = (Hadir + Terlambat) / jumlah sesi wajib yang sudah difinalisasi.
 * Sesi Batal selalu dikecualikan. Jika pembagi nol, percentage bernilai null.
 */
export function calculateAttendanceSummary(params: {
  sessions: LessonSession[];
  attendanceBySession: Record<string, Record<string, AttendanceRecord>>;
  filterUids?: string[];
  roleFilter?: 'teacher' | 'student';
}): AttendanceSummary {
  const { sessions, attendanceBySession, filterUids, roleFilter } = params;
  const uidSet = filterUids ? new Set(filterUids) : null;

  const counts: Record<DisplayAttendanceStatus, number> = {
    Hadir: 0,
    Terlambat: 0,
    Izin: 0,
    Sakit: 0,
    Alpa: 0,
    'Belum Absen': 0,
  };

  let finalizedRequiredCount = 0;
  let presentAndLateCount = 0;

  for (const session of sessions) {
    if (session.status === 'Batal') continue;

    const sessionRecords = attendanceBySession[session.id] ?? {};
    for (const uid of session.requiredParticipantUids) {
      if (uidSet && !uidSet.has(uid)) continue;

      const isTeacher = isEffectiveSessionTeacher(session, uid);
      if (roleFilter === 'teacher' && !isTeacher) continue;
      if (roleFilter === 'student' && isTeacher) continue;

      const rec = sessionRecords[uid];
      const status: DisplayAttendanceStatus = rec ? rec.status : 'Belum Absen';
      counts[status] += 1;

      if (session.status === 'Difinalisasi') {
        finalizedRequiredCount += 1;
        if (status === 'Hadir' || status === 'Terlambat') {
          presentAndLateCount += 1;
        }
      }
    }
  }

  const percentage =
    finalizedRequiredCount === 0
      ? null
      : Math.round((presentAndLateCount / finalizedRequiredCount) * 1000) / 10;

  return {
    finalizedRequiredCount,
    presentAndLateCount,
    percentage,
    counts,
  };
}
