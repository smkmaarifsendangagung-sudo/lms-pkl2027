import React, { useMemo, useState } from 'react';
import {
  Ban,
  ClipboardCheck,
  Edit3,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  evaluateAttendanceWindow,
  isEffectiveSessionTeacher,
} from '../domain/attendance';
import { formatDateId, formatIsoDateTimeJakarta, toJakartaDateString } from '../domain/time';
import { useLms } from '../services/lmsStore';
import type { AttendanceStatus, LessonSession } from '../types/lms';
import { EmptyState, SectionHeader, StatusText } from './StatusText';

export function AttendanceView() {
  const {
    currentUser,
    dataset,
    getNowMs,
    submitSelfAttendance,
    submitTeacherExcused,
    runSessionFinalization,
    submitAdminCorrection,
    cancelOrSubstituteSession,
  } = useLms();

  const nowMs = getNowMs();
  const today = toJakartaDateString(nowMs);

  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Form guru catat Izin/Sakit
  const [excuseStudentUid, setExcuseStudentUid] = useState('');
  const [excuseStatus, setExcuseStatus] = useState<'Izin' | 'Sakit'>('Izin');
  const [excuseNote, setExcuseNote] = useState('');

  // Form Admin koreksi pasca-finalisasi
  const [corrTargetUid, setCorrTargetUid] = useState('');
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('Hadir');
  const [corrReason, setCorrReason] = useState('');

  // Form Admin batal / guru pengganti
  const [cancelReason, setCancelReason] = useState('');
  const [subTeacherUid, setSubTeacherUid] = useState('');

  if (!currentUser) return null;

  const classesById = Object.fromEntries(dataset.classes.map((c) => [c.id, c]));
  const subjectsById = Object.fromEntries(dataset.subjects.map((s) => [s.id, s]));
  const usersByUid = Object.fromEntries(dataset.users.map((u) => [u.uid, u]));
  const teachers = dataset.users.filter((u) => u.role === 'teacher' && u.active);

  const visibleSessions = useMemo(() => {
    return dataset.lessonSessions
      .filter((s) => {
        if (dateFilter === 'today' && s.date !== today) return false;
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (currentUser.role === 'admin') return true;
        if (currentUser.role === 'teacher') return isEffectiveSessionTeacher(s, currentUser.uid);
        return s.requiredParticipantUids.includes(currentUser.uid);
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.periodNo - b.periodNo;
      });
  }, [dataset.lessonSessions, dateFilter, today, classFilter, currentUser]);

  const selectedSession: LessonSession | null =
    visibleSessions.find((s) => s.id === selectedSessionId) ?? visibleSessions[0] ?? null;

  const handleAttend = async (sessionId: string) => {
    setBusyId(sessionId);
    await submitSelfAttendance(sessionId);
    setBusyId(null);
  };

  const handleExcuseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !excuseStudentUid) return;
    const res = await submitTeacherExcused({
      sessionId: selectedSession.id,
      studentUid: excuseStudentUid,
      status: excuseStatus,
      note: excuseNote,
    });
    if (res.ok) {
      setExcuseNote('');
      setExcuseStudentUid('');
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !corrTargetUid) return;
    const targetUser = usersByUid[corrTargetUid];
    const res = await submitAdminCorrection({
      sessionId: selectedSession.id,
      targetUid: corrTargetUid,
      participantRole: targetUser?.role === 'teacher' ? 'teacher' : 'student',
      newStatus: corrStatus,
      reason: corrReason,
    });
    if (res.ok) {
      setCorrReason('');
      setCorrTargetUid('');
    }
  };

  const handleFinalizeSession = async (sessionId: string) => {
    setBusyId(sessionId);
    await runSessionFinalization([sessionId], false);
    setBusyId(null);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Jadwal & Absensi Per Jam Pelajaran"
        subtitle="Setiap jam pelajaran (termasuk dua jam berurutan mata pelajaran sama) tercatat sebagai sesi dan absensi terpisah dalam zona Asia/Jakarta (WIB)."
        action={
          currentUser.role === 'admin' ? (
            <button
              type="button"
              onClick={() => runSessionFinalization()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px] whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Finalisasi Ulang Semua Sesi Tertutup
            </button>
          ) : null
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#F3EFE8] rounded-lg">
          <button
            type="button"
            onClick={() => setDateFilter('all')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors min-h-[36px] ${
              dateFilter === 'all' ? 'bg-white text-[#241912] shadow-xs font-semibold' : 'text-[#6B5B4E]'
            }`}
          >
            Semua Tanggal
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('today')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors min-h-[36px] ${
              dateFilter === 'today' ? 'bg-white text-[#241912] shadow-xs font-semibold' : 'text-[#6B5B4E]'
            }`}
          >
            Hari Ini ({formatDateId(today)})
          </button>
        </div>

        {currentUser.role !== 'student' ? (
          <div className="flex items-center gap-2">
            <label htmlFor="att-class-filter" className="text-xs text-[#6B5B4E]">
              Kelas:
            </label>
            <select
              id="att-class-filter"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs text-[#241912] min-h-[40px]"
            >
              <option value="all">Semua Kelas</option>
              {dataset.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {visibleSessions.length === 0 ? (
        <EmptyState
          title="Belum ada sesi pelajaran"
          description="Tidak ditemukan sesi KBM yang sesuai dengan filter tanggal atau kelas saat ini."
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Daftar Kartu Sesi */}
          <div className="lg:col-span-7 space-y-3">
            {visibleSessions.map((s) => {
              const evalWin = evaluateAttendanceWindow(s, nowMs);
              const myRec = dataset.attendance[s.id]?.[currentUser.uid];
              const isSelected = selectedSession?.id === s.id;
              const recordsCount = Object.keys(dataset.attendance[s.id] ?? {}).length;
              const effectiveTeacher = usersByUid[s.substituteTeacherUid ?? s.teacherUid];

              return (
                <div
                  key={s.id}
                  className={`bg-white rounded-xl p-5 border transition-colors ${
                    isSelected ? 'border-[#1B3A5C] ring-1 ring-[#1B3A5C]/20' : 'border-[#E7E1D8]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B5B4E]">
                        <span className="font-mono font-semibold text-[#9A7420]">
                          Jam ke-{s.periodNo}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateId(s.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {s.startTime}–{s.endTime} WIB
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{classesById[s.classId]?.name}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#241912]">
                        {subjectsById[s.subjectId]?.name ?? s.subjectId}
                      </h3>
                      <p className="text-xs text-[#6B5B4E]">
                        Pengampu: {effectiveTeacher?.name ?? s.teacherUid}
                        {s.substituteTeacherUid ? ' (Guru Pengganti)' : ''}
                      </p>
                      {s.status === 'Batal' && s.cancelReason ? (
                        <p className="text-xs text-[#B91C1C]">Alasan batal: {s.cancelReason}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                      <StatusText label={s.status === 'Batal' || s.status === 'Difinalisasi' ? s.status : evalWin.phase} />
                      <span className="text-[11px] text-[#8A796B] font-mono tabular-nums">
                        Tercatat {recordsCount}/{s.requiredParticipantUids.length}
                      </span>
                    </div>
                  </div>

                  {/* Baris Aksi Kartu Sesi */}
                  <div className="mt-4 pt-3.5 border-t border-[#F3EFE8] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {currentUser.role !== 'admin' && (
                        <>
                          {myRec ? (
                            <span className="text-xs text-[#57493F] inline-flex items-center gap-1.5">
                              Status Anda: <StatusText label={myRec.status} />
                            </span>
                          ) : evalWin.canAttend ? (
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={() => handleAttend(s.id)}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C59B38] text-[#241912] text-xs font-bold hover:bg-[#B08522] hover:text-white disabled:opacity-60 min-h-[44px]"
                            >
                              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                              {busyId === s.id
                                ? 'Menyimpan...'
                                : `Absen Sekarang (${evalWin.suggestedStatus})`}
                            </button>
                          ) : (
                            <span className="text-xs text-[#8A796B]">
                              Status Anda: <strong>Belum Absen</strong> ({evalWin.reason})
                            </span>
                          )}
                        </>
                      )}

                      {currentUser.role === 'admin' &&
                        s.status !== 'Batal' &&
                        s.status !== 'Difinalisasi' &&
                        nowMs > Date.parse(s.closeAt) && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => handleFinalizeSession(s.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[40px]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            Finalisasi Sesi Ini
                          </button>
                        )}
                    </div>

                    {currentUser.role !== 'student' ? (
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(s.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#1B3A5C] hover:bg-[#F3EFE8] min-h-[40px]"
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Detail Peserta
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Panel Detail Peserta & Operasi Guru / Admin */}
          {currentUser.role !== 'student' && selectedSession ? (
            <aside className="lg:col-span-5 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-6">
              <div className="space-y-1 pb-4 border-b border-[#F3EFE8]">
                <p className="text-xs font-mono text-[#9A7420]">
                  {formatDateId(selectedSession.date)} · Jam ke-{selectedSession.periodNo} ({selectedSession.startTime}–{selectedSession.endTime} WIB)
                </p>
                <h2 className="text-lg font-bold text-[#241912]">
                  {subjectsById[selectedSession.subjectId]?.name} — {classesById[selectedSession.classId]?.name}
                </h2>
                <p className="text-xs text-[#6B5B4E]">
                  Buka: {formatIsoDateTimeJakarta(selectedSession.openAt)} · Tutup:{' '}
                  {formatIsoDateTimeJakarta(selectedSession.closeAt)}
                </p>
              </div>

              {/* Daftar Peserta Wajib */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-[#241912]">
                  Daftar Peserta Wajib ({selectedSession.requiredParticipantUids.length})
                </h3>
                <div className="divide-y divide-[#F3EFE8] border border-[#F3EFE8] rounded-lg">
                  {selectedSession.requiredParticipantUids.map((uid) => {
                    const user = usersByUid[uid];
                    const rec = dataset.attendance[selectedSession.id]?.[uid];
                    const isTeacher = isEffectiveSessionTeacher(selectedSession, uid);
                    return (
                      <div key={uid} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#241912] truncate">
                            {user?.name ?? uid}
                          </p>
                          <p className="text-[11px] text-[#8A796B]">
                            {isTeacher ? 'Guru Pengampu' : 'Siswa'}
                            {rec?.note ? ` · ${rec.note}` : ''}
                          </p>
                        </div>
                        <StatusText label={rec?.status ?? 'Belum Absen'} />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Guru Pengampu: Catat Izin / Sakit Siswa (sebelum finalisasi) */}
              {currentUser.role === 'teacher' &&
                selectedSession.status !== 'Difinalisasi' &&
                selectedSession.status !== 'Batal' && (
                  <form onSubmit={handleExcuseSubmit} className="pt-4 border-t border-[#E7E1D8] space-y-3">
                    <h3 className="text-sm font-semibold text-[#241912] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#1B3A5C]" aria-hidden="true" />
                      Catat Izin / Sakit Siswa
                    </h3>
                    <div>
                      <label htmlFor="excuse-student" className="block text-xs font-medium text-[#57493F] mb-1">
                        Pilih Siswa
                      </label>
                      <select
                        id="excuse-student"
                        value={excuseStudentUid}
                        onChange={(e) => setExcuseStudentUid(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                        required
                      >
                        <option value="">-- Pilih siswa kelas ini --</option>
                        {selectedSession.requiredParticipantUids
                          .filter((uid) => !isEffectiveSessionTeacher(selectedSession, uid))
                          .map((uid) => (
                            <option key={uid} value={uid}>
                              {usersByUid[uid]?.name ?? uid}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Izin', 'Sakit'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setExcuseStatus(st)}
                          className={`py-2 rounded-lg text-xs font-semibold border min-h-[40px] ${
                            excuseStatus === st
                              ? 'bg-[#1B3A5C] text-white border-[#1B3A5C]'
                              : 'bg-white text-[#57493F] border-[#D8CEC0]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <div>
                      <label htmlFor="excuse-note" className="block text-xs font-medium text-[#57493F] mb-1">
                        Keterangan Singkat
                      </label>
                      <input
                        id="excuse-note"
                        type="text"
                        value={excuseNote}
                        onChange={(e) => setExcuseNote(e.target.value)}
                        placeholder="Contoh: Surat izin orang tua / sakit demam"
                        className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
                    >
                      Simpan Status {excuseStatus}
                    </button>
                  </form>
                )}

              {/* Admin: Koreksi Pasca-Finalisasi & Pembatalan / Guru Pengganti */}
              {currentUser.role === 'admin' && selectedSession.status !== 'Batal' && (
                <div className="space-y-5 pt-4 border-t border-[#E7E1D8]">
                  <form onSubmit={handleCorrectionSubmit} className="space-y-3">
                    <h3 className="text-sm font-semibold text-[#241912] flex items-center gap-1.5">
                      <Edit3 className="w-4 h-4 text-[#1B3A5C]" aria-hidden="true" />
                      Koreksi Absensi Resmi (Tercatat di Audit Log)
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="corr-target" className="block text-xs text-[#57493F] mb-1">
                          Peserta
                        </label>
                        <select
                          id="corr-target"
                          value={corrTargetUid}
                          onChange={(e) => setCorrTargetUid(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                          required
                        >
                          <option value="">-- Pilih --</option>
                          {selectedSession.requiredParticipantUids.map((uid) => (
                            <option key={uid} value={uid}>
                              {usersByUid[uid]?.name ?? uid}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="corr-status" className="block text-xs text-[#57493F] mb-1">
                          Status Baru
                        </label>
                        <select
                          id="corr-status"
                          value={corrStatus}
                          onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
                          className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                        >
                          {(['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa'] as AttendanceStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="corr-reason" className="block text-xs text-[#57493F] mb-1">
                        Alasan Koreksi (Wajib)
                      </label>
                      <input
                        id="corr-reason"
                        type="text"
                        value={corrReason}
                        onChange={(e) => setCorrReason(e.target.value)}
                        placeholder="Misal: Kendala jaringan dengan bukti kehadiran dari DUDI"
                        className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-[#2C1D14] text-white text-xs font-semibold hover:bg-[#3B261B] min-h-[44px]"
                    >
                      Simpan Koreksi &amp; Catat Audit
                    </button>
                  </form>

                  {/* Guru Pengganti & Pembatalan Sesi */}
                  <div className="pt-4 border-t border-[#F3EFE8] space-y-3">
                    <h4 className="text-xs font-semibold text-[#57493F]">Pengelolaan Sesi</h4>
                    <div className="flex gap-2">
                      <select
                        aria-label="Pilih guru pengganti"
                        value={subTeacherUid}
                        onChange={(e) => setSubTeacherUid(e.target.value)}
                        className="flex-1 px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                      >
                        <option value="">-- Guru Pengganti --</option>
                        {teachers.map((t) => (
                          <option key={t.uid} value={t.uid}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!subTeacherUid) return;
                          cancelOrSubstituteSession({
                            sessionId: selectedSession.id,
                            action: 'substitute',
                            substituteTeacherUid: subTeacherUid,
                          });
                          setSubTeacherUid('');
                        }}
                        className="px-3 py-2 rounded-lg border border-[#1B3A5C] text-[#1B3A5C] text-xs font-semibold hover:bg-[#1B3A5C] hover:text-white min-h-[40px] whitespace-nowrap"
                      >
                        Tetapkan
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label="Alasan pembatalan sesi"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Alasan pembatalan sesi..."
                        className="flex-1 px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await cancelOrSubstituteSession({
                            sessionId: selectedSession.id,
                            action: 'cancel',
                            reason: cancelReason,
                          });
                          if (r.ok) setCancelReason('');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#B91C1C] text-[#B91C1C] text-xs font-semibold hover:bg-[#B91C1C] hover:text-white min-h-[40px] whitespace-nowrap"
                      >
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                        Batalkan
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          ) : null}
        </div>
      )}
    </div>
  );
}
