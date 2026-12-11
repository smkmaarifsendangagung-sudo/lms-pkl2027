import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Megaphone,
  Plus,
  Send,
} from 'lucide-react';
import { formatIsoDateTimeJakarta } from '../domain/time';
import { useLms } from '../services/lmsStore';
import type { PublishStatus } from '../types/lms';
import { EmptyState, SectionHeader, StatusText } from './StatusText';

export function KbmView() {
  const {
    currentUser,
    dataset,
    saveMaterial,
    saveAssignment,
    submitStudentAssignment,
    gradeStudentSubmission,
    createAnnouncement,
  } = useLms();

  const [tab, setTab] = useState<'materi' | 'tugas' | 'pengumuman'>('tugas');

  // Form Guru: Materi Baru
  const [showMatForm, setShowMatForm] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matClassId, setMatClassId] = useState(dataset.classes[0]?.id ?? '');
  const [matSubjectId, setMatSubjectId] = useState(dataset.subjects[0]?.id ?? '');
  const [matBody, setMatBody] = useState('');
  const [matLink, setMatLink] = useState('');
  const [matStatus, setMatStatus] = useState<PublishStatus>('Terbit');

  // Form Guru: Tugas Baru
  const [showAsgForm, setShowAsgForm] = useState(false);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgClassId, setAsgClassId] = useState(dataset.classes[0]?.id ?? '');
  const [asgSubjectId, setAsgSubjectId] = useState(dataset.subjects[0]?.id ?? '');
  const [asgInstr, setAsgInstr] = useState('');
  const [asgDue, setAsgDue] = useState(() => {
    const dt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    return dt.toISOString().slice(0, 16);
  });
  const [asgMaxScore, setAsgMaxScore] = useState(100);
  const [asgAllowLate, setAsgAllowLate] = useState(true);

  // Form Siswa: Pengumpulan Tugas (pertahankan input saat gagal simpan)
  const [activeSubmitAsgId, setActiveSubmitAsgId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [answerLink, setAnswerLink] = useState('');
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Form Guru: Penilaian Submission
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState('90');
  const [gradeFeedback, setGradeFeedback] = useState('');

  // Form Pengumuman
  const [annClassId, setAnnClassId] = useState(dataset.classes[0]?.id ?? '');
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');

  if (!currentUser) return null;

  const isStaff = currentUser.role === 'admin' || (currentUser.role === 'teacher' && currentUser.isPengampu);
  const classesById = Object.fromEntries(dataset.classes.map((c) => [c.id, c]));
  const subjectsById = Object.fromEntries(dataset.subjects.map((s) => [s.id, s]));
  const usersByUid = Object.fromEntries(dataset.users.map((u) => [u.uid, u]));
  const activePeriodId = dataset.pklPeriods.find((p) => p.active)?.id ?? 'per_2026_g1';

  const visibleMaterials = dataset.materials.filter((m) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return m.teacherUid === currentUser.uid;
    return m.classId === currentUser.classId && m.status === 'Terbit';
  });

  const visibleAssignments = dataset.assignments.filter((a) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return a.teacherUid === currentUser.uid;
    return a.classId === currentUser.classId && a.status === 'Terbit';
  });

  // Strict privacy isolation: siswa hanya melihat submission miliknya sendiri
  const visibleSubmissions = dataset.submissions.filter((s) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return s.teacherUid === currentUser.uid;
    return s.studentUid === currentUser.uid;
  });

  const visibleAnnouncements = dataset.announcements.filter((an) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return an.authorUid === currentUser.uid;
    return an.classId === currentUser.classId;
  });

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveMaterial({
      periodId: activePeriodId,
      classId: matClassId,
      subjectId: matSubjectId,
      title: matTitle,
      body: matBody,
      linkUrl: matLink.trim() || undefined,
      status: matStatus,
    });
    if (res.ok) {
      setMatTitle('');
      setMatBody('');
      setMatLink('');
      setShowMatForm(false);
    }
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveAssignment({
      periodId: activePeriodId,
      classId: asgClassId,
      subjectId: asgSubjectId,
      title: asgTitle,
      instructions: asgInstr,
      dueAt: new Date(asgDue).toISOString(),
      maxScore: Number(asgMaxScore),
      allowLate: asgAllowLate,
      status: 'Terbit',
    });
    if (res.ok) {
      setAsgTitle('');
      setAsgInstr('');
      setShowAsgForm(false);
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent, assignmentId: string) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    const res = await submitStudentAssignment({
      assignmentId,
      answerText,
      linkUrl: answerLink,
      file: answerFile,
    });
    setSubmitting(false);
    if (!res.ok) {
      // Pertahankan input formulir saat gagal!
      setSubmitError(res.message);
      return;
    }
    setAnswerText('');
    setAnswerLink('');
    setAnswerFile(null);
    setActiveSubmitAsgId(null);
  };

  const handleGradeSubmit = async (e: React.FormEvent, submissionId: string) => {
    e.preventDefault();
    const res = await gradeStudentSubmission({
      submissionId,
      score: Number(gradeScore),
      feedback: gradeFeedback,
    });
    if (res.ok) {
      setGradingId(null);
      setGradeFeedback('');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createAnnouncement({
      classId: annClassId,
      title: annTitle,
      content: annContent,
    });
    if (res.ok) {
      setAnnTitle('');
      setAnnContent('');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Materi, Tugas, Nilai & Pengumuman"
        subtitle="Akses modul pembelajaran, pengumpulan tugas dengan bukti pengiriman, penilaian guru pengampu, serta pengumuman kelas."
        action={
          isStaff ? (
            <div className="flex items-center gap-2">
              {tab === 'materi' ? (
                <button
                  type="button"
                  onClick={() => setShowMatForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Buat Materi
                </button>
              ) : null}
              {tab === 'tugas' ? (
                <button
                  type="button"
                  onClick={() => setShowAsgForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Buat Tugas
                </button>
              ) : null}
            </div>
          ) : null
        }
      />

      {/* Segmented Navigation */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#F3EFE8] rounded-lg">
        {(
          [
            { id: 'tugas', label: `Tugas & Nilai (${visibleAssignments.length})` },
            { id: 'materi', label: `Materi (${visibleMaterials.length})` },
            { id: 'pengumuman', label: `Pengumuman (${visibleAnnouncements.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[38px] ${
              tab === item.id ? 'bg-white text-[#241912] shadow-xs font-semibold' : 'text-[#6B5B4E]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* --- TAB TUGAS & NILAI --- */}
      {tab === 'tugas' && (
        <div className="space-y-5">
          {showAsgForm && isStaff && (
            <form onSubmit={handleSaveAssignment} className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#241912]">Terbitkan Tugas Baru</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="asg-class" className="block text-xs font-medium text-[#57493F] mb-1">
                    Kelas
                  </label>
                  <select
                    id="asg-class"
                    value={asgClassId}
                    onChange={(e) => setAsgClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                  >
                    {dataset.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="asg-subject" className="block text-xs font-medium text-[#57493F] mb-1">
                    Mata Pelajaran
                  </label>
                  <select
                    id="asg-subject"
                    value={asgSubjectId}
                    onChange={(e) => setAsgSubjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                  >
                    {dataset.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="asg-title" className="block text-xs font-medium text-[#57493F] mb-1">
                  Judul Tugas
                </label>
                <input
                  id="asg-title"
                  type="text"
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                  required
                />
              </div>
              <div>
                <label htmlFor="asg-instr" className="block text-xs font-medium text-[#57493F] mb-1">
                  Instruksi Pengerjaan
                </label>
                <textarea
                  id="asg-instr"
                  rows={3}
                  value={asgInstr}
                  onChange={(e) => setAsgInstr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm"
                  required
                />
              </div>
              <div className="grid sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label htmlFor="asg-due" className="block text-xs font-medium text-[#57493F] mb-1">
                    Tenggat Pengumpulan
                  </label>
                  <input
                    id="asg-due"
                    type="datetime-local"
                    value={asgDue}
                    onChange={(e) => setAsgDue(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="asg-max" className="block text-xs font-medium text-[#57493F] mb-1">
                    Nilai Maksimum
                  </label>
                  <input
                    id="asg-max"
                    type="number"
                    min={1}
                    max={1000}
                    value={asgMaxScore}
                    onChange={(e) => setAsgMaxScore(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm font-mono min-h-[42px]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#241912] min-h-[42px]">
                  <input
                    type="checkbox"
                    checked={asgAllowLate}
                    onChange={(e) => setAsgAllowLate(e.target.checked)}
                    className="w-4 h-4 accent-[#1B3A5C]"
                  />
                  Izinkan pengumpulan terlambat
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAsgForm(false)}
                  className="px-4 py-2 rounded-lg border border-[#D8CEC0] text-xs font-medium min-h-[42px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[42px]"
                >
                  Terbitkan Tugas
                </button>
              </div>
            </form>
          )}

          {visibleAssignments.length === 0 ? (
            <EmptyState
              title="Belum ada tugas"
              description="Tugas kelas yang diterbitkan guru pengampu akan tampil di sini."
            />
          ) : (
            <div className="space-y-4">
              {visibleAssignments.map((asg) => {
                const asgSubs = visibleSubmissions.filter((s) => s.assignmentId === asg.id);
                const mySub =
                  currentUser.role === 'student'
                    ? asgSubs.find((s) => s.studentUid === currentUser.uid)
                    : undefined;

                return (
                  <article key={asg.id} className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs text-[#6B5B4E]">
                          {classesById[asg.classId]?.name} · {subjectsById[asg.subjectId]?.name} · Maks{' '}
                          <span className="font-mono">{asg.maxScore}</span> poin
                        </p>
                        <h3 className="text-lg font-bold text-[#241912]">{asg.title}</h3>
                        <p className="text-xs text-[#9A7420] font-mono tabular-nums">
                          Tenggat: {formatIsoDateTimeJakarta(asg.dueAt)} ·{' '}
                          {asg.allowLate ? 'Menerima terlambat' : 'Tutup tepat tenggat'}
                        </p>
                      </div>
                      <StatusText label={currentUser.role === 'student' ? (mySub?.status ?? 'Belum Dikumpulkan') : asg.status} />
                    </div>

                    <p className="text-sm text-[#3B2E26] leading-relaxed">{asg.instructions}</p>

                    {/* Alur Siswa: Bukti Kumpul / Nilai / Formulir Kirim */}
                    {currentUser.role === 'student' && (
                      <div className="pt-4 border-t border-[#F3EFE8] space-y-3">
                        {mySub ? (
                          <div className="p-4 rounded-lg bg-[#FAF8F5] border border-[#E7E1D8] space-y-2 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                Bukti Pengumpulan: <span className="font-mono">{mySub.receiptCode}</span>
                              </span>
                              <span className="text-xs font-mono text-[#6B5B4E]">
                                {formatIsoDateTimeJakarta(mySub.submittedAt)}
                              </span>
                            </div>
                            {mySub.answerText ? (
                              <p className="text-xs text-[#3B2E26]">{mySub.answerText}</p>
                            ) : null}
                            {mySub.attachmentName ? (
                              <p className="text-xs text-[#1B3A5C]">Berkas: {mySub.attachmentName}</p>
                            ) : null}
                            {mySub.status === 'Sudah Dinilai' ? (
                              <div className="pt-2.5 mt-2 border-t border-[#E7E1D8] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="inline-flex items-center gap-2">
                                  <Award className="w-4 h-4 text-[#C59B38]" aria-hidden="true" />
                                  <span className="font-bold font-mono text-[#241912]">
                                    Nilai: {mySub.score} / {asg.maxScore}
                                  </span>
                                </div>
                                {mySub.feedback ? (
                                  <p className="text-xs text-[#57493F]">
                                    Umpan balik guru: &ldquo;{mySub.feedback}&rdquo;
                                  </p>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        ) : activeSubmitAsgId === asg.id ? (
                          <form onSubmit={(e) => handleStudentSubmit(e, asg.id)} className="space-y-3 bg-[#FAF8F5] p-4 rounded-lg border border-[#E7E1D8]">
                            {submitError ? (
                              <div role="alert" className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                                {submitError}
                              </div>
                            ) : null}
                            <div>
                              <label htmlFor={`ans-${asg.id}`} className="block text-xs font-medium text-[#241912] mb-1">
                                Jawaban Teks
                              </label>
                              <textarea
                                id={`ans-${asg.id}`}
                                rows={3}
                                value={answerText}
                                onChange={(e) => setAnswerText(e.target.value)}
                                placeholder="Tuliskan jawaban atau ringkasan pengerjaan Anda..."
                                className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-sm"
                              />
                            </div>
                            <div className="grid sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor={`lnk-${asg.id}`} className="block text-xs font-medium text-[#241912] mb-1">
                                  Tautan Dokumen (Opsional)
                                </label>
                                <input
                                  id={`lnk-${asg.id}`}
                                  type="url"
                                  value={answerLink}
                                  onChange={(e) => setAnswerLink(e.target.value)}
                                  placeholder="https://..."
                                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[42px]"
                                />
                              </div>
                              <div>
                                <label htmlFor={`file-${asg.id}`} className="block text-xs font-medium text-[#241912] mb-1">
                                  Unggah Berkas (PDF/DOCX/JPG/PNG, maks 10MB)
                                </label>
                                <input
                                  id={`file-${asg.id}`}
                                  type="file"
                                  accept=".pdf,.docx,.pptx,.jpg,.jpeg,.png,.webp"
                                  onChange={(e) => setAnswerFile(e.target.files?.[0] ?? null)}
                                  className="w-full text-xs text-[#57493F] py-1.5"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveSubmitAsgId(null)}
                                className="px-4 py-2 rounded-lg border border-[#D8CEC0] text-xs font-medium min-h-[42px]"
                              >
                                Batal
                              </button>
                              <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] disabled:opacity-60 min-h-[42px]"
                              >
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                {submitting ? 'Mengirim...' : 'Kumpulkan Tugas'}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSubmitAsgId(asg.id);
                              setSubmitError('');
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
                          >
                            <FileUp className="w-4 h-4" aria-hidden="true" />
                            Kumpulkan Tugas Ini
                          </button>
                        )}
                      </div>
                    )}

                    {/* Alur Guru Pengampu / Admin: Daftar Pengumpulan & Penilaian */}
                    {isStaff && (
                      <div className="pt-4 border-t border-[#F3EFE8] space-y-3">
                        <p className="text-xs font-semibold text-[#57493F]">
                          Pengumpulan Siswa ({asgSubs.length})
                        </p>
                        {asgSubs.length === 0 ? (
                          <p className="text-xs text-[#8A796B]">Belum ada siswa yang mengumpulkan tugas ini.</p>
                        ) : (
                          <div className="divide-y divide-[#F3EFE8] border border-[#F3EFE8] rounded-lg">
                            {asgSubs.map((sub) => (
                              <div key={sub.id} className="p-3.5 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-semibold text-[#241912]">
                                      {usersByUid[sub.studentUid]?.name ?? sub.studentUid}
                                    </p>
                                    <p className="text-[11px] font-mono text-[#8A796B]">
                                      Bukti {sub.receiptCode} · {formatIsoDateTimeJakarta(sub.submittedAt)}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <StatusText label={sub.status} />
                                    {sub.score !== undefined ? (
                                      <span className="text-xs font-mono font-bold text-[#15803D]">
                                        {sub.score}/{asg.maxScore}
                                      </span>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGradingId(gradingId === sub.id ? null : sub.id);
                                        setGradeScore(String(sub.score ?? 85));
                                        setGradeFeedback(sub.feedback ?? '');
                                      }}
                                      className="px-3 py-1.5 rounded-md border border-[#1B3A5C] text-[#1B3A5C] text-xs font-semibold hover:bg-[#1B3A5C] hover:text-white min-h-[36px]"
                                    >
                                      {sub.status === 'Sudah Dinilai' ? 'Ubah Nilai' : 'Beri Nilai'}
                                    </button>
                                  </div>
                                </div>
                                {sub.answerText ? (
                                  <p className="text-xs text-[#3B2E26] bg-[#FAF8F5] p-2.5 rounded-md">
                                    {sub.answerText}
                                  </p>
                                ) : null}
                                {gradingId === sub.id && (
                                  <form
                                    onSubmit={(e) => handleGradeSubmit(e, sub.id)}
                                    className="grid sm:grid-cols-12 gap-2.5 pt-2"
                                  >
                                    <div className="sm:col-span-3">
                                      <label htmlFor={`score-${sub.id}`} className="sr-only">
                                        Nilai
                                      </label>
                                      <input
                                        id={`score-${sub.id}`}
                                        type="number"
                                        min={0}
                                        max={asg.maxScore}
                                        value={gradeScore}
                                        onChange={(e) => setGradeScore(e.target.value)}
                                        className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs font-mono min-h-[40px]"
                                        required
                                      />
                                    </div>
                                    <div className="sm:col-span-6">
                                      <label htmlFor={`fb-${sub.id}`} className="sr-only">
                                        Umpan Balik
                                      </label>
                                      <input
                                        id={`fb-${sub.id}`}
                                        type="text"
                                        value={gradeFeedback}
                                        onChange={(e) => setGradeFeedback(e.target.value)}
                                        placeholder="Umpan balik untuk siswa..."
                                        className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                                      />
                                    </div>
                                    <div className="sm:col-span-3">
                                      <button
                                        type="submit"
                                        className="w-full py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] min-h-[40px]"
                                      >
                                        Simpan Nilai
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* --- TAB MATERI --- */}
      {tab === 'materi' && (
        <div className="space-y-5">
          {showMatForm && isStaff && (
            <form onSubmit={handleSaveMaterial} className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#241912]">Tambah Materi Pembelajaran</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="mat-class" className="block text-xs font-medium text-[#57493F] mb-1">
                    Kelas
                  </label>
                  <select
                    id="mat-class"
                    value={matClassId}
                    onChange={(e) => setMatClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                  >
                    {dataset.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mat-subject" className="block text-xs font-medium text-[#57493F] mb-1">
                    Mata Pelajaran
                  </label>
                  <select
                    id="mat-subject"
                    value={matSubjectId}
                    onChange={(e) => setMatSubjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                  >
                    {dataset.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mat-status" className="block text-xs font-medium text-[#57493F] mb-1">
                    Status Publikasi
                  </label>
                  <select
                    id="mat-status"
                    value={matStatus}
                    onChange={(e) => setMatStatus(e.target.value as PublishStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                  >
                    <option value="Terbit">Terbitkan Sekarang</option>
                    <option value="Draf">Simpan sebagai Draf</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="mat-title" className="block text-xs font-medium text-[#57493F] mb-1">
                  Judul Materi
                </label>
                <input
                  id="mat-title"
                  type="text"
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                  required
                />
              </div>
              <div>
                <label htmlFor="mat-body" className="block text-xs font-medium text-[#57493F] mb-1">
                  Ringkasan / Isi Materi
                </label>
                <textarea
                  id="mat-body"
                  rows={4}
                  value={matBody}
                  onChange={(e) => setMatBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm"
                  required
                />
              </div>
              <div>
                <label htmlFor="mat-link" className="block text-xs font-medium text-[#57493F] mb-1">
                  Tautan Referensi (Opsional)
                </label>
                <input
                  id="mat-link"
                  type="url"
                  value={matLink}
                  onChange={(e) => setMatLink(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMatForm(false)}
                  className="px-4 py-2 rounded-lg border border-[#D8CEC0] text-xs font-medium min-h-[42px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[42px]"
                >
                  Simpan Materi
                </button>
              </div>
            </form>
          )}

          {visibleMaterials.length === 0 ? (
            <EmptyState
              title="Belum ada materi tersedia"
              description="Materi pembelajaran yang diterbitkan untuk kelas Anda akan tampil di sini."
            />
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {visibleMaterials.map((m) => (
                <article key={m.id} className="bg-white border border-[#E7E1D8] rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#6B5B4E]">
                        {classesById[m.classId]?.name} · {subjectsById[m.subjectId]?.name}
                      </span>
                      <StatusText label={m.status} />
                    </div>
                    <h3 className="text-base font-bold text-[#241912]">{m.title}</h3>
                    <p className="text-sm text-[#3B2E26] leading-relaxed">{m.body}</p>
                  </div>
                  <div className="pt-3 border-t border-[#F3EFE8] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#8A796B]">{usersByUid[m.teacherUid]?.name}</span>
                    <div className="flex items-center gap-3">
                      {m.attachmentName ? (
                        <span className="inline-flex items-center gap-1 text-[#2C1D14] font-medium">
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          {m.attachmentName}
                        </span>
                      ) : null}
                      {m.linkUrl ? (
                        <a
                          href={m.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1B3A5C] font-semibold hover:underline"
                        >
                          Buka Tautan
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                      {isStaff && m.status === 'Draf' ? (
                        <button
                          type="button"
                          onClick={() =>
                            saveMaterial({
                              id: m.id,
                              periodId: m.periodId,
                              classId: m.classId,
                              subjectId: m.subjectId,
                              title: m.title,
                              body: m.body,
                              linkUrl: m.linkUrl,
                              attachmentName: m.attachmentName,
                              attachmentUrl: m.attachmentUrl,
                              status: 'Terbit',
                            })
                          }
                          className="px-3 py-1 rounded-md bg-[#1B3A5C] text-white font-semibold"
                        >
                          Terbitkan
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --- TAB PENGUMUMAN --- */}
      {tab === 'pengumuman' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {isStaff && (
            <form onSubmit={handleCreateAnnouncement} className="lg:col-span-5 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#241912] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#C59B38]" aria-hidden="true" />
                Terbitkan Pengumuman Kelas
              </h2>
              <div>
                <label htmlFor="ann-class" className="block text-xs font-medium text-[#57493F] mb-1">
                  Kelas Tujuan
                </label>
                <select
                  id="ann-class"
                  value={annClassId}
                  onChange={(e) => setAnnClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                >
                  {dataset.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ann-title" className="block text-xs font-medium text-[#57493F] mb-1">
                  Judul Pengumuman
                </label>
                <input
                  id="ann-title"
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                  required
                />
              </div>
              <div>
                <label htmlFor="ann-content" className="block text-xs font-medium text-[#57493F] mb-1">
                  Isi Pengumuman
                </label>
                <textarea
                  id="ann-content"
                  rows={4}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
              >
                Publikasikan Pengumuman
              </button>
            </form>
          )}

          <div className={isStaff ? 'lg:col-span-7 space-y-3' : 'lg:col-span-12 space-y-3'}>
            {visibleAnnouncements.length === 0 ? (
              <EmptyState
                title="Belum ada pengumuman kelas"
                description="Informasi penting dari guru pengampu akan tampil di sini."
              />
            ) : (
              visibleAnnouncements.map((an) => (
                <article key={an.id} className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B5B4E]">
                    <span>{classesById[an.classId]?.name}</span>
                    <span className="font-mono tabular-nums">{formatIsoDateTimeJakarta(an.createdAt)}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#241912]">{an.title}</h3>
                  <p className="text-sm text-[#3B2E26] leading-relaxed">{an.content}</p>
                  <p className="text-xs text-[#8A796B] pt-1">Oleh {usersByUid[an.authorUid]?.name}</p>
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
