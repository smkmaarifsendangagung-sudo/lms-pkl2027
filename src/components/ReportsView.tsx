import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { calculateAttendanceSummary } from '../domain/attendance';
import { buildAttendanceCsv, buildGradesCsv, buildJournalsCsv } from '../domain/csv';
import { calculateJournalProgress } from '../domain/journal';
import { formatDateId, toJakartaDateString } from '../domain/time';
import { useLms } from '../services/lmsStore';
import { SCHOOL_LOGO_SRC, SchoolLogo } from './SchoolLogo';
import { EmptyState, SectionHeader, StatusText } from './StatusText';

function downloadCsvFile(filename: string, csvText: string) {
  const blob = new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ReportsView() {
  const { currentUser, dataset, getNowMs, pushToast } = useLms();
  const today = toJakartaDateString(getNowMs());

  const [classFilter, setClassFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [siteFilter, setSiteFilter] = useState('all');
  const [mentorFilter, setMentorFilter] = useState('all');
  const [printStudentUid, setPrintStudentUid] = useState(
    dataset.users.find((u) => u.role === 'student')?.uid ?? ''
  );
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  if (!currentUser) return null;

  const usersByUid = Object.fromEntries(dataset.users.map((u) => [u.uid, u]));
  const classesById = Object.fromEntries(dataset.classes.map((c) => [c.id, c]));
  const subjectsById = Object.fromEntries(dataset.subjects.map((s) => [s.id, s]));
  const sitesById = Object.fromEntries(dataset.pklSites.map((s) => [s.id, s]));
  const periodsById = Object.fromEntries(dataset.pklPeriods.map((p) => [p.id, p]));

  const filteredSessions = useMemo(() => {
    return dataset.lessonSessions.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (subjectFilter !== 'all' && s.subjectId !== subjectFilter) return false;
      if (departmentFilter !== 'all' && classesById[s.classId]?.departmentId !== departmentFilter) {
        return false;
      }
      if (currentUser.role === 'teacher' && s.teacherUid !== currentUser.uid && s.substituteTeacherUid !== currentUser.uid) {
        return false;
      }
      return true;
    });
  }, [dataset.lessonSessions, classFilter, subjectFilter, departmentFilter, classesById, currentUser]);

  const studentAtt = useMemo(
    () =>
      calculateAttendanceSummary({
        sessions: filteredSessions,
        attendanceBySession: dataset.attendance,
        roleFilter: 'student',
      }),
    [filteredSessions, dataset.attendance]
  );

  const teacherAtt = useMemo(
    () =>
      calculateAttendanceSummary({
        sessions: filteredSessions,
        attendanceBySession: dataset.attendance,
        roleFilter: 'teacher',
      }),
    [filteredSessions, dataset.attendance]
  );

  const filteredSubmissions = useMemo(() => {
    return dataset.submissions.filter((sub) => {
      if (classFilter !== 'all' && sub.classId !== classFilter) return false;
      if (subjectFilter !== 'all' && sub.subjectId !== subjectFilter) return false;
      if (departmentFilter !== 'all' && classesById[sub.classId]?.departmentId !== departmentFilter) {
        return false;
      }
      if (currentUser.role === 'teacher' && sub.teacherUid !== currentUser.uid) return false;
      return true;
    });
  }, [dataset.submissions, classFilter, subjectFilter, departmentFilter, classesById, currentUser]);

  const filteredPlacements = useMemo(() => {
    return dataset.pklPlacements.filter((p) => {
      if (classFilter !== 'all' && p.classId !== classFilter) return false;
      if (siteFilter !== 'all' && p.siteId !== siteFilter) return false;
      if (mentorFilter !== 'all' && p.mentorUid !== mentorFilter) return false;
      if (departmentFilter !== 'all' && classesById[p.classId]?.departmentId !== departmentFilter) {
        return false;
      }
      if (currentUser.role === 'teacher' && p.mentorUid !== currentUser.uid) return false;
      return true;
    });
  }, [dataset.pklPlacements, classFilter, siteFilter, mentorFilter, departmentFilter, classesById, currentUser]);

  const filteredJournals = useMemo(() => {
    const allowedPlc = new Set(filteredPlacements.map((p) => p.id));
    return dataset.pklJournals.filter((j) => allowedPlc.has(j.placementId));
  }, [dataset.pklJournals, filteredPlacements]);

  const handleExportAttendance = () => {
    const csv = buildAttendanceCsv({
      sessions: filteredSessions,
      attendanceBySession: dataset.attendance,
      usersByUid,
      classesById,
      subjectsById,
    });
    downloadCsvFile(`rekap-absensi-smk-maarif1-${today}.csv`, csv);
    pushToast('success', 'CSV Absensi Diunduh', 'Menyertakan tanggal dan nomor jam pelajaran.');
  };

  const handleExportGrades = () => {
    const csv = buildGradesCsv({
      assignments: dataset.assignments,
      submissions: filteredSubmissions,
      usersByUid,
      classesById,
      subjectsById,
    });
    downloadCsvFile(`rekap-nilai-smk-maarif1-${today}.csv`, csv);
    pushToast('success', 'CSV Nilai Diunduh', `${filteredSubmissions.length} baris data pengumpulan tugas.`);
  };

  const handleExportJournals = () => {
    const csv = buildJournalsCsv({
      journals: filteredJournals,
      usersByUid,
      classesById,
      sitesById,
    });
    downloadCsvFile(`rekap-jurnal-pkl-smk-maarif1-${today}.csv`, csv);
    pushToast('success', 'CSV Jurnal PKL Diunduh', `${filteredJournals.length} entri jurnal terfilter.`);
  };

  // Data cetak PDF Jurnal per Siswa
  const printablePlacement = dataset.pklPlacements.find((p) => p.studentUid === printStudentUid);
  const printableStudent = usersByUid[printStudentUid];
  const printableJournals = dataset.pklJournals
    .filter((j) => j.studentUid === printStudentUid)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <SectionHeader
          title="Laporan & Ekspor Data Resmi"
          subtitle="Rekap kehadiran guru dan siswa (mengecualikan sesi batal), pengumpulan tugas dan nilai, progres jurnal PKL, ekspor CSV, serta cetak jurnal per siswa ke PDF."
        />

        {/* Bar Filter */}
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label htmlFor="rep-dep" className="block text-[#6B5B4E] mb-1">Jurusan</label>
            <select
              id="rep-dep"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] bg-white min-h-[40px]"
            >
              <option value="all">Semua Jurusan</option>
              {dataset.departments.map((d) => (
                <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-cls" className="block text-[#6B5B4E] mb-1">Kelas</label>
            <select
              id="rep-cls"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] bg-white min-h-[40px]"
            >
              <option value="all">Semua Kelas</option>
              {dataset.classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-sub" className="block text-[#6B5B4E] mb-1">Mata Pelajaran</label>
            <select
              id="rep-sub"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] bg-white min-h-[40px]"
            >
              <option value="all">Semua Mapel</option>
              {dataset.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-site" className="block text-[#6B5B4E] mb-1">Tempat PKL</label>
            <select
              id="rep-site"
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] bg-white min-h-[40px]"
            >
              <option value="all">Semua Tempat PKL</option>
              {dataset.pklSites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-mentor" className="block text-[#6B5B4E] mb-1">Guru Pembimbing</label>
            <select
              id="rep-mentor"
              value={mentorFilter}
              onChange={(e) => setMentorFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] bg-white min-h-[40px]"
            >
              <option value="all">Semua Pembimbing</option>
              {dataset.users
                .filter((u) => u.role === 'teacher' && u.isPembimbing)
                .map((m) => (
                  <option key={m.uid} value={m.uid}>{m.name}</option>
                ))}
            </select>
          </div>
        </div>

        {/* Tombol Ekspor CSV */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportAttendance}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Ekspor CSV Absensi (Tanggal &amp; Jam)
          </button>
          <button
            type="button"
            onClick={handleExportGrades}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C1D14] text-white text-xs font-semibold hover:bg-[#3B261B] min-h-[44px]"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            Ekspor CSV Nilai Tugas
          </button>
          <button
            type="button"
            onClick={handleExportJournals}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1B3A5C] text-[#1B3A5C] text-xs font-semibold hover:bg-[#F3EFE8] min-h-[44px]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Ekspor CSV Jurnal PKL
          </button>
        </div>

        {/* Rekap Kehadiran Guru & Siswa */}
        <div className="grid md:grid-cols-2 gap-6">
          <section className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-[#241912]">Rekap Absensi Siswa</h2>
                <p className="text-xs text-[#6B5B4E] mt-0.5">
                  (Hadir + Terlambat) / Sesi Wajib Difinalisasi · Sesi Batal dikecualikan
                </p>
              </div>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#1B3A5C]">
                {studentAtt.percentage === null ? '—' : `${studentAtt.percentage}%`}
              </span>
            </div>
            {studentAtt.finalizedRequiredCount === 0 ? (
              <p className="text-xs text-[#8A796B]">Belum ada sesi wajib terfinalisasi (pembagi nol).</p>
            ) : null}
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#F3EFE8] text-xs font-mono tabular-nums">
              <div>Hadir: <strong>{studentAtt.counts.Hadir}</strong></div>
              <div>Terlambat: <strong>{studentAtt.counts.Terlambat}</strong></div>
              <div>Izin: <strong>{studentAtt.counts.Izin}</strong></div>
              <div>Sakit: <strong>{studentAtt.counts.Sakit}</strong></div>
              <div className="text-[#B91C1C]">Alpa: <strong>{studentAtt.counts.Alpa}</strong></div>
              <div className="text-[#6B5B4E]">Belum: <strong>{studentAtt.counts['Belum Absen']}</strong></div>
            </div>
          </section>

          <section className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-[#241912]">Rekap Absensi Guru</h2>
                <p className="text-xs text-[#6B5B4E] mt-0.5">
                  (Hadir + Terlambat) / Sesi Mengajar Difinalisasi
                </p>
              </div>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#2C1D14]">
                {teacherAtt.percentage === null ? '—' : `${teacherAtt.percentage}%`}
              </span>
            </div>
            {teacherAtt.finalizedRequiredCount === 0 ? (
              <p className="text-xs text-[#8A796B]">Belum ada sesi mengajar terfinalisasi (pembagi nol).</p>
            ) : null}
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#F3EFE8] text-xs font-mono tabular-nums">
              <div>Hadir: <strong>{teacherAtt.counts.Hadir}</strong></div>
              <div>Terlambat: <strong>{teacherAtt.counts.Terlambat}</strong></div>
              <div>Izin: <strong>{teacherAtt.counts.Izin}</strong></div>
              <div>Sakit: <strong>{teacherAtt.counts.Sakit}</strong></div>
              <div className="text-[#B91C1C]">Alpa: <strong>{teacherAtt.counts.Alpa}</strong></div>
              <div className="text-[#6B5B4E]">Belum: <strong>{teacherAtt.counts['Belum Absen']}</strong></div>
            </div>
          </section>
        </div>

        {/* Tabel Progres Jurnal Per Siswa */}
        <section className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#E7E1D8] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#241912]">Progres Jurnal PKL per Siswa</h2>
              <p className="text-xs text-[#6B5B4E]">
                Hari kerja disetujui / hari kerja penempatan yang sudah berlalu
              </p>
            </div>
          </div>
          {filteredPlacements.length === 0 ? (
            <div className="p-6">
              <EmptyState title="Tidak ada data penempatan" description="Sesuaikan filter untuk melihat progres jurnal." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] border-b border-[#E7E1D8] text-[#57493F]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Siswa &amp; Kelas</th>
                    <th className="px-4 py-3 font-semibold">Tempat PKL</th>
                    <th className="px-4 py-3 font-semibold text-right">Hari Berlalu</th>
                    <th className="px-4 py-3 font-semibold text-right">Disetujui</th>
                    <th className="px-4 py-3 font-semibold text-right">Menunggu</th>
                    <th className="px-4 py-3 font-semibold text-right">Revisi</th>
                    <th className="px-4 py-3 font-semibold text-right">Progres</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE8] tabular-nums">
                  {filteredPlacements.map((p) => {
                    const pJournals = dataset.pklJournals.filter((j) => j.placementId === p.id);
                    const prog = calculateJournalProgress({ placement: p, journals: pJournals, todayJakarta: today });
                    return (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#241912]">{usersByUid[p.studentUid]?.name}</p>
                          <p className="text-[11px] text-[#6B5B4E]">{classesById[p.classId]?.name}</p>
                        </td>
                        <td className="px-4 py-3 text-[#3B2E26]">{sitesById[p.siteId]?.name}</td>
                        <td className="px-4 py-3 text-right font-mono">{prog.elapsedWorkingDays}</td>
                        <td className="px-4 py-3 text-right font-mono text-[#15803D] font-semibold">
                          {prog.counts.Disetujui}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[#1B3A5C]">{prog.counts.Dikirim}</td>
                        <td className="px-4 py-3 text-right font-mono text-[#B45309]">{prog.counts['Perlu Revisi']}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#241912]">
                          {prog.percentage === null ? '—' : `${prog.percentage}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Kontrol Cetak PDF Jurnal per Siswa */}
        <section className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#241912]">Halaman Jurnal PKL Siap Cetak (PDF)</h2>
              <p className="text-xs text-[#6B5B4E]">
                Memuat kop resmi SMK Ma&apos;rif 1 Sendang Agung, identitas siswa, lokasi PKL, periode, catatan harian, dan status pemeriksaan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pilih siswa untuk cetak jurnal PDF"
                value={printStudentUid}
                onChange={(e) => setPrintStudentUid(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[42px]"
              >
                {dataset.users
                  .filter((u) => u.role === 'student')
                  .map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.name} — {classesById[s.classId ?? '']?.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => setShowPrintPreview((v) => !v)}
                className="px-4 py-2 rounded-lg border border-[#1B3A5C] text-[#1B3A5C] text-xs font-semibold hover:bg-[#F3EFE8] min-h-[42px]"
              >
                {showPrintPreview ? 'Sembunyikan Pratinjau' : 'Tampilkan Pratinjau PDF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrintPreview(true);
                  setTimeout(() => window.print(), 150);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C59B38] text-[#241912] text-xs font-bold hover:bg-[#B08522] hover:text-white min-h-[42px]"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                Cetak / Simpan PDF
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Dokumen Jurnal Resmi Siap Cetak ke PDF */}
      {showPrintPreview && printableStudent && printablePlacement && (
        <section className="print-only-full relative overflow-hidden bg-white border border-[#E7E1D8] rounded-xl p-8 space-y-6">
          {/* Watermark Logo Institusi Halus di Latar Dokumen PDF */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
          >
            <img
              src={SCHOOL_LOGO_SRC}
              alt=""
              loading="eager"
              decoding="sync"
              className="w-72 h-72 sm:w-96 sm:h-96 object-contain opacity-[0.045] rounded-3xl print-color-exact"
            />
          </div>

          <div className="relative z-10 flex items-center gap-5 pb-5 border-b-2 border-[#2C1D14]">
            <SchoolLogo
              size="xl"
              variant="print"
              alt="Logo Resmi SMK Ma'rif 1 Sendang Agung"
            />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold tracking-wide text-[#9A7420]">
                YAYASAN PENDIDIKAN MA&apos;ARIF NU LAMPUNG TENGAH
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#241912]">
                SMK MA&apos;ARIF 1 SENDANG AGUNG
              </h2>
              <p className="text-xs font-medium text-[#1B3A5C]">
                LAPORAN JURNAL KEGIATAN PRAKTIK KERJA LAPANGAN (PKL)
              </p>
              <p className="text-[11px] text-[#57493F]">
                Terakreditasi · Program Keahlian Manajemen Perkantoran (MP) &amp; Teknik Komputer Jaringan (TKJ)
              </p>
            </div>
          </div>

          <div className="relative z-10 grid sm:grid-cols-2 gap-4 text-xs border-b border-[#E7E1D8] pb-5">
            <div className="space-y-1">
              <p><span className="text-[#6B5B4E]">Nama Siswa:</span> <strong>{printableStudent.name}</strong></p>
              <p><span className="text-[#6B5B4E]">NIS / Kelas:</span> {printableStudent.nisOrNip ?? '-'} / {classesById[printablePlacement.classId]?.name}</p>
              <p><span className="text-[#6B5B4E]">Periode PKL:</span> {periodsById[printablePlacement.periodId]?.name}</p>
            </div>
            <div className="space-y-1">
              <p><span className="text-[#6B5B4E]">Tempat PKL (DUDI):</span> <strong>{sitesById[printablePlacement.siteId]?.name}</strong></p>
              <p><span className="text-[#6B5B4E]">Unit Kerja:</span> {printablePlacement.unitKerja}</p>
              <p><span className="text-[#6B5B4E]">Masa Penempatan:</span> {formatDateId(printablePlacement.startDate)} s.d. {formatDateId(printablePlacement.endDate)}</p>
              <p><span className="text-[#6B5B4E]">Guru Pembimbing:</span> {usersByUid[printablePlacement.mentorUid]?.name}</p>
            </div>
          </div>

          <div className="relative z-10 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAF8F5] border-y border-[#D8CEC0]">
                  <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-3 font-semibold">Jenis &amp; Jam</th>
                  <th className="py-2.5 px-3 font-semibold">Uraian Kegiatan &amp; Kompetensi</th>
                  <th className="py-2.5 px-3 font-semibold">Status Pemeriksaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E1D8]">
                {printableJournals.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#6B5B4E]">
                      Belum ada catatan jurnal untuk siswa ini.
                    </td>
                  </tr>
                ) : (
                  printableJournals.map((j) => (
                    <tr key={j.id} className="align-top">
                      <td className="py-3 px-3 font-mono whitespace-nowrap">{formatDateId(j.date)}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-semibold">{j.entryType}</p>
                        {j.activities.map((a, idx) => (
                          <p key={idx} className="font-mono text-[11px] text-[#6B5B4E]">
                            {a.startTime}–{a.endTime}
                          </p>
                        ))}
                      </td>
                      <td className="py-3 px-3 space-y-1.5">
                        {j.entryType === 'Berkegiatan' ? (
                          j.activities.map((a, idx) => (
                            <div key={idx}>
                              <p className="font-medium text-[#241912]">{a.description}</p>
                              <p className="text-[11px] text-[#57493F]">Hasil: {a.competencyResult}</p>
                            </div>
                          ))
                        ) : (
                          <p>{j.absenceReason}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText label={j.status} />
                        {j.mentorComment ? (
                          <p className="text-[11px] text-[#6B5B4E] mt-1">{j.mentorComment}</p>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-8 pt-10 text-xs text-center">
            <div>
              <p className="text-[#6B5B4E]">Mengetahui, Pembimbing DUDI</p>
              <div className="h-16" />
              <p className="font-bold text-[#241912]">
                {sitesById[printablePlacement.siteId]?.contactName ?? 'Pembimbing Lapangan'}
              </p>
              <p className="text-[#6B5B4E]">{sitesById[printablePlacement.siteId]?.name}</p>
            </div>
            <div>
              <p className="text-[#6B5B4E]">Sendang Agung, {formatDateId(today)}</p>
              <p className="text-[#6B5B4E]">Guru Pembimbing PKL</p>
              <div className="h-12" />
              <p className="font-bold text-[#241912]">{usersByUid[printablePlacement.mentorUid]?.name}</p>
              <p className="text-[#6B5B4E]">SMK Ma&apos;rif 1 Sendang Agung</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
