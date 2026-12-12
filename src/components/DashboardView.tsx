import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  NotebookPen,
  RefreshCw,
} from 'lucide-react';
import {
  calculateAttendanceSummary,
  evaluateAttendanceWindow,
  isEffectiveSessionTeacher,
} from '../domain/attendance';
import { calculateJournalProgress } from '../domain/journal';
import type { NavTabId } from '../domain/rbac';
import { formatDateId, formatIsoDateTimeJakarta, toJakartaDateString } from '../domain/time';
import { useLms } from '../services/lmsStore';
import { SchoolLogo } from './SchoolLogo';
import { EmptyState, StatusText } from './StatusText';

export function DashboardView({
  onNavigate,
  onOpenJournalToday,
}: {
  onNavigate: (tab: NavTabId) => void;
  onOpenJournalToday: () => void;
}) {
  const { currentUser, dataset, getNowMs, submitSelfAttendance, runSessionFinalization } = useLms();
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);

  if (!currentUser) return null;

  const nowMs = getNowMs();
  const today = toJakartaDateString(nowMs);
  const classesById = Object.fromEntries(dataset.classes.map((c) => [c.id, c]));
  const subjectsById = Object.fromEntries(dataset.subjects.map((s) => [s.id, s]));
  const sitesById = Object.fromEntries(dataset.pklSites.map((s) => [s.id, s]));
  const usersByUid = Object.fromEntries(dataset.users.map((u) => [u.uid, u]));

  const handleQuickAttend = async (sessionId: string) => {
    setBusySessionId(sessionId);
    await submitSelfAttendance(sessionId);
    setBusySessionId(null);
  };

  // --- DASHBOARD SISWA (Prioritas Ponsel: Sesi KBM Aktif, Tenggat Terdekat, Isi Jurnal Hari Ini) ---
  if (currentUser.role === 'student') {
    const mySessionsToday = dataset.lessonSessions
      .filter((s) => s.date === today && s.requiredParticipantUids.includes(currentUser.uid))
      .sort((a, b) => a.periodNo - b.periodNo);

    const activeSessions = mySessionsToday.filter((s) => evaluateAttendanceWindow(s, nowMs).canAttend);
    const primarySession = activeSessions[0] ?? mySessionsToday[0] ?? null;

    const myPlacement = dataset.pklPlacements.find(
      (p) => p.studentUid === currentUser.uid && p.active
    );
    const myJournals = dataset.pklJournals.filter((j) => j.studentUid === currentUser.uid);
    const todayJournal = myPlacement
      ? myJournals.find((j) => j.placementId === myPlacement.id && j.date === today)
      : undefined;
    const revisionCount = myJournals.filter((j) => j.status === 'Perlu Revisi').length;

    const journalProgress = myPlacement
      ? calculateJournalProgress({ placement: myPlacement, journals: myJournals, todayJakarta: today })
      : null;

    const myAttendanceSummary = calculateAttendanceSummary({
      sessions: dataset.lessonSessions,
      attendanceBySession: dataset.attendance,
      filterUids: [currentUser.uid],
      roleFilter: 'student',
    });

    const myAssignments = dataset.assignments
      .filter((a) => a.status === 'Terbit' && a.classId === currentUser.classId)
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));

    const mySubmissionsByAsg = Object.fromEntries(
      dataset.submissions
        .filter((s) => s.studentUid === currentUser.uid)
        .map((s) => [s.assignmentId, s])
    );

    const myAnnouncements = dataset.announcements
      .filter((an) => an.classId === currentUser.classId)
      .slice(0, 2);

    return (
      <div className="space-y-8">
        {/* Ringkasan Identitas Singkat */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E7E1D8]">
          <div className="flex items-center gap-3.5 min-w-0">
            <SchoolLogo size="md" alt="Logo SMK Ma'rif 1 Sendang Agung" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#9A7420] truncate">
                {classesById[currentUser.classId ?? '']?.name ?? 'Siswa PKL'} · {formatDateId(today, true)}
              </p>
              <h1 className="text-xl sm:text-3xl font-bold text-[#241912] mt-0.5 leading-tight">
                Selamat belajar, {currentUser.name}
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenJournalToday}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#C59B38] text-[#241912] text-sm font-bold hover:bg-[#B08522] hover:text-white transition-colors min-h-[48px] whitespace-nowrap shrink-0"
          >
            <NotebookPen className="w-4 h-4" aria-hidden="true" />
            Isi Jurnal Hari Ini
          </button>
        </div>

        {/* Prioritas 1 & 2: Sesi KBM Aktif + Aksi Jurnal Harian */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-7 bg-[#2C1D14] text-[#FAF8F5] rounded-xl p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#E5C675]">
                  Sesi KBM Aktif Hari Ini
                </span>
                <span className="text-xs font-mono tabular-nums text-[#D8CEC0]">
                  {mySessionsToday.length} sesi terjadwal
                </span>
              </div>

              {primarySession ? (
                (() => {
                  const evalWin = evaluateAttendanceWindow(primarySession, nowMs);
                  const existingRec = dataset.attendance[primarySession.id]?.[currentUser.uid];
                  const subj = subjectsById[primarySession.subjectId];
                  const teacher = usersByUid[primarySession.substituteTeacherUid ?? primarySession.teacherUid];

                  return (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-[#D8CEC0] font-mono tabular-nums">
                          Jam ke-{primarySession.periodNo} · {primarySession.startTime}–{primarySession.endTime} WIB
                        </p>
                        <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                          {subj?.name ?? primarySession.subjectId}
                        </h2>
                        <p className="text-sm text-[#D8CEC0] mt-1">
                          Pengampu: {teacher?.name ?? primarySession.teacherUid}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        {existingRec ? (
                          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 text-[#E5C675] text-sm font-semibold min-h-[44px]">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>Absensi tercatat: {existingRec.status}</span>
                          </div>
                        ) : evalWin.canAttend ? (
                          <button
                            type="button"
                            disabled={busySessionId === primarySession.id}
                            onClick={() => handleQuickAttend(primarySession.id)}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#C59B38] text-[#241912] text-sm font-bold hover:bg-[#D4AF37] disabled:opacity-60 transition-colors min-h-[48px]"
                          >
                            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                            {busySessionId === primarySession.id
                              ? 'Menyimpan ke Server...'
                              : `Absen Sekarang (${evalWin.suggestedStatus})`}
                          </button>
                        ) : (
                          <span className="text-sm text-[#E5C675]">{evalWin.reason}</span>
                        )}

                        <button
                          type="button"
                          onClick={() => onNavigate('absensi')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/20 text-sm text-white hover:bg-white/10 transition-colors min-h-[44px]"
                        >
                          Lihat Semua Jam Pelajaran
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <p className="text-sm text-[#D8CEC0]">
                  Tidak ada sesi KBM terjadwal untuk kelas Anda hari ini.
                </p>
              )}
            </div>

            {mySessionsToday.length > 1 ? (
              <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#D8CEC0]">
                {mySessionsToday.slice(0, 3).map((s) => {
                  const rec = dataset.attendance[s.id]?.[currentUser.uid];
                  return (
                    <span key={s.id} className="font-mono tabular-nums">
                      Jam {s.periodNo} ({s.startTime}):{' '}
                      <strong className="text-white">{rec?.status ?? 'Belum Absen'}</strong>
                    </span>
                  );
                })}
              </div>
            ) : null}
          </section>

          <section className="lg:col-span-5 bg-white border border-[#E7E1D8] rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1B3A5C]">Jurnal PKL Harian</span>
                <StatusText label={todayJournal?.status ?? 'Belum Diisi'} />
              </div>
              <h2 className="text-lg font-bold text-[#241912]">
                {myPlacement ? sitesById[myPlacement.siteId]?.name : 'Penempatan PKL Belum Diatur'}
              </h2>
              {myPlacement ? (
                <p className="text-xs text-[#6B5B4E]">
                  {myPlacement.unitKerja} · Pembimbing: {usersByUid[myPlacement.mentorUid]?.name}
                </p>
              ) : null}

              {revisionCount > 0 ? (
                <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                  Ada <strong>{revisionCount} jurnal</strong> yang diminta revisi oleh guru pembimbing. Segera perbaiki dan kirim ulang.
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#F3EFE8]">
              <div>
                <p className="text-xs text-[#6B5B4E]">Kehadiran KBM</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1B3A5C] mt-0.5">
                  {myAttendanceSummary.percentage === null ? '—' : `${myAttendanceSummary.percentage}%`}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5B4E]">Progres Jurnal</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#2C1D14] mt-0.5">
                  {journalProgress?.percentage === null || !journalProgress
                    ? '—'
                    : `${journalProgress.percentage}%`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenJournalToday}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] transition-colors min-h-[44px]"
            >
              <NotebookPen className="w-4 h-4" aria-hidden="true" />
              {todayJournal ? 'Buka Jurnal Hari Ini' : 'Isi Jurnal Hari Ini'}
            </button>
          </section>
        </div>

        {/* Prioritas 3: Tenggat Tugas Terdekat & Pengumuman Kelas */}
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#241912]">Tenggat Tugas Terdekat</h2>
              <button
                type="button"
                onClick={() => onNavigate('kbm')}
                className="text-xs font-semibold text-[#1B3A5C] hover:underline whitespace-nowrap"
              >
                Buka Materi &amp; Tugas
              </button>
            </div>

            {myAssignments.length === 0 ? (
              <p className="text-sm text-[#6B5B4E]">Belum ada tugas yang diterbitkan untuk kelas Anda.</p>
            ) : (
              <div className="divide-y divide-[#F3EFE8]">
                {myAssignments.slice(0, 4).map((asg) => {
                  const sub = mySubmissionsByAsg[asg.id];
                  const statusLabel = sub ? sub.status : 'Belum Dikumpulkan';
                  return (
                    <div key={asg.id} className="py-3.5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#241912]">{asg.title}</p>
                        <p className="text-xs text-[#6B5B4E] mt-1">
                          {subjectsById[asg.subjectId]?.name} · Tenggat{' '}
                          <span className="font-mono tabular-nums">{formatIsoDateTimeJakarta(asg.dueAt)}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <StatusText label={statusLabel} />
                        {sub?.score !== undefined ? (
                          <p className="text-xs font-mono font-semibold text-[#15803D]">
                            Nilai: {sub.score}/{asg.maxScore}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#241912]">Pengumuman Kelas</h2>
              <button
                type="button"
                onClick={() => onNavigate('kbm')}
                className="text-xs font-semibold text-[#1B3A5C] hover:underline"
              >
                Lihat semua
              </button>
            </div>
            {myAnnouncements.length === 0 ? (
              <p className="text-sm text-[#6B5B4E]">Belum ada pengumuman terbaru.</p>
            ) : (
              <div className="space-y-4">
                {myAnnouncements.map((an) => (
                  <article key={an.id} className="pb-4 border-b border-[#F3EFE8] last:border-0 last:pb-0">
                    <p className="text-sm font-semibold text-[#241912]">{an.title}</p>
                    <p className="text-xs text-[#6B5B4E] mt-1 leading-relaxed">{an.content}</p>
                    <p className="text-[11px] text-[#8A796B] mt-2">
                      {usersByUid[an.authorUid]?.name} · {formatIsoDateTimeJakarta(an.createdAt)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // --- DASHBOARD GURU (Pengampu / Pembimbing / Peran Ganda) ---
  if (currentUser.role === 'teacher') {
    const teachingToday = dataset.lessonSessions
      .filter((s) => s.date === today && isEffectiveSessionTeacher(s, currentUser.uid))
      .sort((a, b) => a.periodNo - b.periodNo);

    const pendingGrading = dataset.submissions.filter(
      (s) => s.teacherUid === currentUser.uid && s.status !== 'Sudah Dinilai'
    );
    const pendingJournals = dataset.pklJournals.filter(
      (j) => j.mentorUid === currentUser.uid && j.status === 'Dikirim'
    );
    const mentoredPlacements = dataset.pklPlacements.filter(
      (p) => p.mentorUid === currentUser.uid && p.active
    );

    const roleCaption = [
      currentUser.isPengampu ? 'Guru Pengampu KBM' : null,
      currentUser.isPembimbing ? 'Guru Pembimbing PKL' : null,
    ]
      .filter(Boolean)
      .join(' · ');

    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E7E1D8]">
          <div className="flex items-center gap-3.5 min-w-0">
            <SchoolLogo size="md" alt="Logo SMK Ma'rif 1 Sendang Agung" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#9A7420] truncate">
                {roleCaption || 'Guru'} · {formatDateId(today, true)}
              </p>
              <h1 className="text-xl sm:text-3xl font-bold text-[#241912] mt-0.5 leading-tight">
                {currentUser.name}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {currentUser.isPengampu ? (
              <button
                type="button"
                onClick={() => onNavigate('kbm')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] min-h-[44px]"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                Kelola Materi &amp; Tugas
              </button>
            ) : null}
            {currentUser.isPembimbing ? (
              <button
                type="button"
                onClick={() => onNavigate('pembimbing')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C59B38] text-[#241912] text-sm font-bold hover:bg-[#B08522] hover:text-white min-h-[44px]"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                Inbox Jurnal ({pendingJournals.length})
              </button>
            ) : null}
          </div>
        </div>

        {/* KPI Guru */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
            <p className="text-xs text-[#6B5B4E]">Jadwal Mengajar Hari Ini</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#241912] mt-1">
              {teachingToday.length} Sesi
            </p>
          </div>
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
            <p className="text-xs text-[#6B5B4E]">Tugas Menunggu Dinilai</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#1B3A5C] mt-1">
              {pendingGrading.length}
            </p>
          </div>
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
            <p className="text-xs text-[#6B5B4E]">Siswa Bimbingan PKL</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#2C1D14] mt-1">
              {mentoredPlacements.length}
            </p>
          </div>
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
            <p className="text-xs text-[#6B5B4E]">Jurnal Menunggu Tinjauan</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#9A7420] mt-1">
              {pendingJournals.length}
            </p>
          </div>
        </div>

        {/* Jadwal Mengajar Hari Ini */}
        {currentUser.isPengampu ? (
          <section className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#241912]">Jadwal Mengajar &amp; Absensi Guru Hari Ini</h2>
              <button
                type="button"
                onClick={() => onNavigate('absensi')}
                className="text-xs font-semibold text-[#1B3A5C] hover:underline"
              >
                Kelola Kehadiran Siswa
              </button>
            </div>
            {teachingToday.length === 0 ? (
              <EmptyState
                title="Tidak ada jam mengajar hari ini"
                description="Jadwal sesi KBM Anda hari ini kosong atau jatuh pada hari libur."
              />
            ) : (
              <div className="divide-y divide-[#F3EFE8]">
                {teachingToday.map((s) => {
                  const evalWin = evaluateAttendanceWindow(s, nowMs);
                  const rec = dataset.attendance[s.id]?.[currentUser.uid];
                  return (
                    <div key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono tabular-nums text-[#9A7420]">
                          Jam ke-{s.periodNo} · {s.startTime}–{s.endTime} WIB · {classesById[s.classId]?.name}
                        </p>
                        <p className="text-base font-semibold text-[#241912] mt-0.5">
                          {subjectsById[s.subjectId]?.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {rec ? (
                          <StatusText label={rec.status} />
                        ) : evalWin.canAttend ? (
                          <button
                            type="button"
                            disabled={busySessionId === s.id}
                            onClick={() => handleQuickAttend(s.id)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C59B38] text-[#241912] text-xs font-bold hover:bg-[#B08522] hover:text-white min-h-[44px]"
                          >
                            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                            {busySessionId === s.id ? 'Menyimpan...' : 'Absen Sekarang'}
                          </button>
                        ) : (
                          <StatusText label={evalWin.phase} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>
    );
  }

  // --- DASHBOARD ADMIN SEKOLAH ---
  const studentAtt = calculateAttendanceSummary({
    sessions: dataset.lessonSessions,
    attendanceBySession: dataset.attendance,
    roleFilter: 'student',
  });
  const teacherAtt = calculateAttendanceSummary({
    sessions: dataset.lessonSessions,
    attendanceBySession: dataset.attendance,
    roleFilter: 'teacher',
  });
  const pendingFinalize = dataset.lessonSessions.filter(
    (s) => s.status !== 'Difinalisasi' && s.status !== 'Batal' && nowMs > Date.parse(s.closeAt)
  );

  const handleFinalizeAll = async () => {
    setFinalizing(true);
    await runSessionFinalization();
    setFinalizing(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E7E1D8]">
        <div className="flex items-center gap-3.5 min-w-0">
          <SchoolLogo size="md" alt="Logo SMK Ma'rif 1 Sendang Agung" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9A7420] truncate">
              Administrator Sekolah · {formatDateId(today, true)}
            </p>
            <h1 className="text-xl sm:text-3xl font-bold text-[#241912] mt-0.5 leading-tight">
              Ringkasan Tata Kelola LMS &amp; PKL
            </h1>
          </div>
        </div>
        <button
          type="button"
          disabled={finalizing}
          onClick={handleFinalizeAll}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] disabled:opacity-60 min-h-[44px]"
        >
          <RefreshCw className={`w-4 h-4 ${finalizing ? 'animate-spin' : ''}`} aria-hidden="true" />
          {finalizing ? 'Memfinalisasi...' : `Finalisasi Ulang (${pendingFinalize.length} Siap)`}
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
          <p className="text-xs text-[#6B5B4E]">Kehadiran Siswa (Final)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1B3A5C] mt-1">
            {studentAtt.percentage === null ? '—' : `${studentAtt.percentage}%`}
          </p>
          <p className="text-[11px] text-[#8A796B] mt-1 font-mono tabular-nums">
            {studentAtt.presentAndLateCount}/{studentAtt.finalizedRequiredCount} sesi wajib
          </p>
        </div>
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
          <p className="text-xs text-[#6B5B4E]">Kehadiran Guru (Final)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#2C1D14] mt-1">
            {teacherAtt.percentage === null ? '—' : `${teacherAtt.percentage}%`}
          </p>
          <p className="text-[11px] text-[#8A796B] mt-1 font-mono tabular-nums">
            {teacherAtt.presentAndLateCount}/{teacherAtt.finalizedRequiredCount} sesi wajib
          </p>
        </div>
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
          <p className="text-xs text-[#6B5B4E]">Sesi Menunggu Finalisasi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#B45309] mt-1">
            {pendingFinalize.length}
          </p>
          <p className="text-[11px] text-[#8A796B] mt-1">Jendela tutup telah terlewati</p>
        </div>
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
          <p className="text-xs text-[#6B5B4E]">Penempatan PKL Aktif</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#15803D] mt-1">
            {dataset.pklPlacements.filter((p) => p.active).length}
          </p>
          <p className="text-[11px] text-[#8A796B] mt-1">
            Di {dataset.pklSites.length} lokasi DUDI mitra
          </p>
        </div>
      </div>

      {/* Akses Cepat Admin & Log Audit Terbaru */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-3">
          <h2 className="text-lg font-bold text-[#241912]">Tindakan Cepat Admin</h2>
          <div className="space-y-2">
            {[
              { label: 'Kelola Akun, Master Data & Penempatan PKL', tab: 'admin' as NavTabId },
              { label: 'Pantau Jadwal, Finalisasi & Koreksi Absensi', tab: 'absensi' as NavTabId },
              { label: 'Tinjau Jurnal PKL & Buka Kembali Persetujuan', tab: 'pembimbing' as NavTabId },
              { label: 'Rekap Laporan, Ekspor CSV & Cetak PDF Jurnal', tab: 'laporan' as NavTabId },
            ].map((item) => (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-[#FAF8F5] hover:bg-[#F3EFE8] text-left text-sm font-medium text-[#241912] transition-colors min-h-[44px]"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 text-[#1B3A5C] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#241912]">Riwayat Audit &amp; Koreksi Resmi</h2>
            <span className="text-xs text-[#6B5B4E] font-mono tabular-nums">
              {dataset.auditLogs.length} catatan
            </span>
          </div>
          {dataset.auditLogs.length === 0 ? (
            <p className="text-sm text-[#6B5B4E]">Belum ada catatan koreksi pasca-finalisasi.</p>
          ) : (
            <div className="divide-y divide-[#F3EFE8]">
              {dataset.auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#241912]">{log.action}</span>
                    <span className="text-xs font-mono tabular-nums text-[#8A796B]">
                      {formatIsoDateTimeJakarta(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#57493F] mt-1">
                    {log.previousStatus ? `${log.previousStatus} → ${log.newStatus} · ` : ''}
                    Alasan: {log.reason}
                  </p>
                  <p className="text-[11px] text-[#8A796B] mt-0.5">
                    Petugas: {log.actorName} · ID: <span className="font-mono">{log.entityId}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
