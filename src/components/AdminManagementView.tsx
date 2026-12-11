import React, { useState } from 'react';
import {
  Building2,
  CalendarPlus,
  History,
  Plus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { formatIsoDateTimeJakarta, getDayNameId, toJakartaDateString } from '../domain/time';
import { useLms } from '../services/lmsStore';
import type { UserRole } from '../types/lms';
import { SectionHeader, StatusText } from './StatusText';

export function AdminManagementView() {
  const {
    mode,
    currentUser,
    dataset,
    getNowMs,
    createUserAccount,
    toggleUserActive,
    createMasterEntity,
    assignTeacherToSubject,
    syncOfficialMasterToFirestore,
    addScheduleTemplate,
    generateSessionsRange,
  } = useLms();

  const [syncingMaster, setSyncingMaster] = useState(false);

  const [tab, setTab] = useState<'users' | 'master' | 'jadwal' | 'pkl' | 'audit'>('users');

  // Form Akun Baru
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState<UserRole>('student');
  const [uIsPengampu, setUIsPengampu] = useState(true);
  const [uIsPembimbing, setUIsPembimbing] = useState(false);
  const [uNisNip, setUNisNip] = useState('');
  const [uClassId, setUClassId] = useState(dataset.classes[0]?.id ?? '');

  // Form Master Jurusan / Kelas / Mapel / Pengampu
  const [depCode, setDepCode] = useState('');
  const [depName, setDepName] = useState('');
  const [clsName, setClsName] = useState('');
  const [clsDepId, setClsDepId] = useState(dataset.departments[0]?.id ?? '');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subDepId, setSubDepId] = useState('');
  const [subjectCategory, setSubjectCategory] = useState<'all' | 'mp' | 'tkj' | 'umum' | 'mapil'>('all');
  const [assignSubId, setAssignSubId] = useState(dataset.subjects[0]?.id ?? '');
  const [assignTeacherUid, setAssignTeacherUid] = useState(
    dataset.users.find((u) => u.role === 'teacher')?.uid ?? ''
  );
  const [assignClassId, setAssignClassId] = useState(dataset.classes[0]?.id ?? '');

  // Form Jadwal Mingguan
  const [tplClassId, setTplClassId] = useState(dataset.classes[0]?.id ?? '');
  const [tplSubjectId, setTplSubjectId] = useState(dataset.subjects[0]?.id ?? '');
  const [tplTeacherUid, setTplTeacherUid] = useState(
    dataset.users.find((u) => u.role === 'teacher')?.uid ?? ''
  );
  const [tplDow, setTplDow] = useState(1);
  const [tplPeriodNo, setTplPeriodNo] = useState(1);
  const [tplStart, setTplStart] = useState('07:30');
  const [tplEnd, setTplEnd] = useState('08:15');
  const [genDate, setGenDate] = useState(toJakartaDateString(getNowMs()));

  // Form Tempat PKL & Penempatan
  const [siteName, setSiteName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [plcStudentUid, setPlcStudentUid] = useState(
    dataset.users.find((u) => u.role === 'student')?.uid ?? ''
  );
  const [plcSiteId, setPlcSiteId] = useState(dataset.pklSites[0]?.id ?? '');
  const [plcUnit, setPlcUnit] = useState('');
  const [plcMentorUid, setPlcMentorUid] = useState(
    dataset.users.find((u) => u.role === 'teacher' && u.isPembimbing)?.uid ?? ''
  );

  if (!currentUser || currentUser.role !== 'admin') return null;

  const activePeriod = dataset.pklPeriods.find((p) => p.active) ?? dataset.pklPeriods[0];
  const classesById = Object.fromEntries(dataset.classes.map((c) => [c.id, c]));
  const departmentsById = Object.fromEntries(dataset.departments.map((d) => [d.id, d]));
  const subjectsById = Object.fromEntries(dataset.subjects.map((s) => [s.id, s]));
  const sitesById = Object.fromEntries(dataset.pklSites.map((s) => [s.id, s]));
  const usersByUid = Object.fromEntries(dataset.users.map((u) => [u.uid, u]));
  const teachers = dataset.users.filter((u) => u.role === 'teacher' && u.active);
  const students = dataset.users.filter((u) => u.role === 'student' && u.active);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createUserAccount({
      name: uName,
      email: uEmail,
      role: uRole,
      isPengampu: uRole === 'teacher' ? uIsPengampu : false,
      isPembimbing: uRole === 'teacher' ? uIsPembimbing : false,
      nisOrNip: uNisNip,
      classId: uRole === 'student' ? uClassId : undefined,
    });
    if (res.ok) {
      setUName('');
      setUEmail('');
      setUNisNip('');
    }
  };

  const handleAddTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriod) return;
    await addScheduleTemplate({
      periodId: activePeriod.id,
      classId: tplClassId,
      subjectId: tplSubjectId,
      teacherUid: tplTeacherUid,
      dayOfWeek: Number(tplDow),
      periodNo: Number(tplPeriodNo),
      startTime: tplStart,
      endTime: tplEnd,
    });
  };

  const handleCreatePlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriod) return;
    const stu = usersByUid[plcStudentUid];
    const res = await createMasterEntity('placement', {
      periodId: activePeriod.id,
      studentUid: plcStudentUid,
      classId: stu?.classId ?? dataset.classes[0]?.id ?? '',
      siteId: plcSiteId,
      unitKerja: plcUnit,
      mentorUid: plcMentorUid,
      startDate: activePeriod.startDate,
      endDate: activePeriod.endDate,
      workingDays: [1, 2, 3, 4, 5, 6],
      holidays: activePeriod.holidays,
    });
    if (res.ok) setPlcUnit('');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Tata Kelola Admin Sekolah"
        subtitle="Kelola akun guru dan siswa, jurusan, kelas, mata pelajaran, jadwal mingguan KBM, tempat PKL, penempatan siswa, serta log audit."
      />

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE8] rounded-lg">
        {(
          [
            { id: 'users', label: `Akun (${dataset.users.length})` },
            { id: 'master', label: 'Master Akademik' },
            { id: 'jadwal', label: `Jadwal & Sesi (${dataset.scheduleTemplates.length})` },
            { id: 'pkl', label: `Tempat & Penempatan PKL (${dataset.pklPlacements.length})` },
            { id: 'audit', label: `Log Audit (${dataset.auditLogs.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors min-h-[38px] whitespace-nowrap ${
              tab === item.id ? 'bg-white text-[#241912] shadow-xs font-semibold' : 'text-[#6B5B4E]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* --- AKUN PENGGUNA --- */}
      {tab === 'users' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateUser} className="lg:col-span-4 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-3.5">
            <h2 className="text-base font-bold text-[#241912] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#1B3A5C]" aria-hidden="true" />
              Buat Akun Baru
            </h2>
            <div>
              <label htmlFor="u-name" className="block text-xs font-medium text-[#57493F] mb-1">
                Nama Lengkap
              </label>
              <input
                id="u-name"
                type="text"
                value={uName}
                onChange={(e) => setUName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                required
              />
            </div>
            <div>
              <label htmlFor="u-email" className="block text-xs font-medium text-[#57493F] mb-1">
                Email Sekolah
              </label>
              <input
                id="u-email"
                type="email"
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="u-role" className="block text-xs font-medium text-[#57493F] mb-1">
                  Peran
                </label>
                <select
                  id="u-role"
                  value={uRole}
                  onChange={(e) => setURole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                >
                  <option value="student">Siswa</option>
                  <option value="teacher">Guru</option>
                  <option value="admin">Admin Sekolah</option>
                </select>
              </div>
              <div>
                <label htmlFor="u-nis" className="block text-xs font-medium text-[#57493F] mb-1">
                  NIS / NIP
                </label>
                <input
                  id="u-nis"
                  type="text"
                  value={uNisNip}
                  onChange={(e) => setUNisNip(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm font-mono min-h-[42px]"
                />
              </div>
            </div>

            {uRole === 'teacher' && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-[#241912]">
                  <input
                    type="checkbox"
                    checked={uIsPengampu}
                    onChange={(e) => setUIsPengampu(e.target.checked)}
                    className="w-4 h-4 accent-[#1B3A5C]"
                  />
                  Guru Pengampu KBM
                </label>
                <label className="flex items-center gap-2 text-xs text-[#241912]">
                  <input
                    type="checkbox"
                    checked={uIsPembimbing}
                    onChange={(e) => setUIsPembimbing(e.target.checked)}
                    className="w-4 h-4 accent-[#1B3A5C]"
                  />
                  Guru Pembimbing PKL
                </label>
              </div>
            )}

            {uRole === 'student' && (
              <div>
                <label htmlFor="u-cls" className="block text-xs font-medium text-[#57493F] mb-1">
                  Kelas
                </label>
                <select
                  id="u-cls"
                  value={uClassId}
                  onChange={(e) => setUClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-sm bg-white min-h-[42px]"
                >
                  {dataset.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
            >
              Tambahkan Akun
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] border-b border-[#E7E1D8] text-[#57493F]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama &amp; Email</th>
                    <th className="px-4 py-3 font-semibold">Peran &amp; Penugasan</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE8]">
                  {dataset.users.map((u) => (
                    <tr key={u.uid} className="hover:bg-[#FAF8F5]/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#241912]">{u.name}</p>
                        <p className="text-[11px] text-[#6B5B4E]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-[#3B2E26]">
                        {u.role === 'admin'
                          ? 'Admin Sekolah'
                          : u.role === 'teacher'
                          ? [u.isPengampu ? 'Pengampu' : null, u.isPembimbing ? 'Pembimbing PKL' : null]
                              .filter(Boolean)
                              .join(' & ') || 'Guru'
                          : `Siswa · ${classesById[u.classId ?? '']?.name ?? '-'}`}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText label={u.active ? 'Aktif' : 'Nonaktif'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.uid !== currentUser.uid ? (
                          <button
                            type="button"
                            onClick={() =>
                              toggleUserActive(
                                u.uid,
                                u.active ? 'Penonaktifan akun oleh Admin' : 'Pengaktifan kembali akun oleh Admin'
                              )
                            }
                            className="px-3 py-1.5 rounded-md border border-[#D8CEC0] text-[#241912] hover:bg-[#F3EFE8] font-medium min-h-[34px]"
                          >
                            {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#8A796B]">Akun Anda</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- MASTER AKADEMIK --- */}
      {tab === 'master' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#57493F]">
              <p className="font-bold text-[#241912]">
                Struktur Resmi SMK Ma&apos;rif 1 Sendang Agung
              </p>
              <p className="mt-0.5">
                2 Jurusan (MP, TKJ) · 7 Kelas (XII MP 1–3, XII TKJ 1–4) · 19 Mata Pelajaran · 17 Guru Pengampu
              </p>
            </div>
            <button
              type="button"
              disabled={syncingMaster}
              onClick={async () => {
                setSyncingMaster(true);
                await syncOfficialMasterToFirestore();
                setSyncingMaster(false);
              }}
              className="px-4 py-2 rounded-lg bg-[#C59B38] text-[#241912] text-xs font-bold hover:bg-[#B08522] hover:text-white disabled:opacity-60 transition-colors min-h-[40px]"
            >
              {syncingMaster
                ? 'Menyimpan...'
                : mode === 'firebase'
                ? 'Simpan Data Master Resmi ke Firestore'
                : 'Terapkan Ulang Data Master Resmi'}
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Jurusan */}
            <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#241912]">Jurusan ({dataset.departments.length})</h2>
              <div className="divide-y divide-[#F3EFE8] text-xs">
                {dataset.departments.map((d) => (
                  <div key={d.id} className="py-2 flex justify-between gap-2">
                    <span className="font-semibold text-[#241912]">{d.name}</span>
                    <span className="font-mono text-[#9A7420]">{d.code}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await createMasterEntity('department', { code: depCode, name: depName });
                  if (r.ok) {
                    setDepCode('');
                    setDepName('');
                  }
                }}
                className="grid sm:grid-cols-3 gap-2 pt-3 border-t border-[#F3EFE8]"
              >
                <input
                  type="text"
                  aria-label="Kode jurusan baru"
                  placeholder="Kode (MP / TKJ)"
                  value={depCode}
                  onChange={(e) => setDepCode(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[38px]"
                  required
                />
                <input
                  type="text"
                  aria-label="Nama jurusan baru"
                  placeholder="Nama program keahlian"
                  value={depName}
                  onChange={(e) => setDepName(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[38px]"
                  required
                />
                <button
                  type="submit"
                  className="py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold min-h-[38px]"
                >
                  Tambah Jurusan
                </button>
              </form>
            </div>

            {/* Kelas */}
            <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#241912]">Kelas ({dataset.classes.length})</h2>
              <div className="grid grid-cols-2 gap-x-6 divide-y divide-[#F3EFE8] text-xs">
                {dataset.classes.map((c) => (
                  <div key={c.id} className="py-2 flex justify-between gap-2">
                    <span className="font-semibold text-[#241912]">{c.name}</span>
                    <span className="text-[#6B5B4E]">{departmentsById[c.departmentId]?.code}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await createMasterEntity('class', { name: clsName, grade: 'XII', departmentId: clsDepId });
                  if (r.ok) setClsName('');
                }}
                className="grid sm:grid-cols-3 gap-2 pt-3 border-t border-[#F3EFE8]"
              >
                <input
                  type="text"
                  aria-label="Nama kelas baru"
                  placeholder="Nama (XII MP 4)"
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[38px]"
                  required
                />
                <select
                  aria-label="Jurusan kelas baru"
                  value={clsDepId}
                  onChange={(e) => setClsDepId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[38px]"
                >
                  {dataset.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold min-h-[38px]"
                >
                  Tambah Kelas
                </button>
              </form>
            </div>
          </div>

          {/* Daftar Lengkap Mata Pelajaran & Guru Pengampu (Full Width, Tanpa Terpotong) */}
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#241912]">
                  Daftar Lengkap Mata Pelajaran &amp; Guru Pengampu ({dataset.subjects.length} Mapel)
                </h2>
                <p className="text-xs text-[#6B5B4E] mt-0.5">
                  Mencakup Kejuruan MP &amp; TKJ, Muatan Umum, Bahasa, Pendidikan Agama, serta 5 Mata Pelajaran Pilihan (MAPIL).
                </p>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE8] rounded-lg text-xs">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'mp', label: 'Kejuruan MP' },
                    { id: 'tkj', label: 'Kejuruan TKJ' },
                    { id: 'umum', label: 'Umum, Bahasa & Agama' },
                    { id: 'mapil', label: 'MAPIL' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSubjectCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors min-h-[34px] ${
                      subjectCategory === cat.id
                        ? 'bg-white text-[#241912] shadow-xs font-semibold'
                        : 'text-[#6B5B4E]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] border-y border-[#E7E1D8] text-[#57493F]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold w-24">Kode</th>
                    <th className="py-2.5 px-3 font-semibold">Mata Pelajaran</th>
                    <th className="py-2.5 px-3 font-semibold">Kelompok</th>
                    <th className="py-2.5 px-3 font-semibold">Guru Pengampu</th>
                    <th className="py-2.5 px-3 font-semibold">Kelas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE8]">
                  {dataset.subjects
                    .filter((s) => {
                      const isMapil = s.name.toUpperCase().startsWith('MAPIL');
                      if (subjectCategory === 'mapil') return isMapil;
                      if (subjectCategory === 'mp') return !isMapil && s.departmentId === 'dep_mp';
                      if (subjectCategory === 'tkj') return !isMapil && s.departmentId === 'dep_tkj';
                      if (subjectCategory === 'umum') return !isMapil && !s.departmentId;
                      return true;
                    })
                    .flatMap((s) => {
                      const isMapil = s.name.toUpperCase().startsWith('MAPIL');
                      const groupLabel = isMapil
                        ? `MAPIL (${s.departmentId ? departmentsById[s.departmentId]?.code ?? '-' : 'Umum'})`
                        : s.departmentId
                        ? `Kejuruan ${departmentsById[s.departmentId]?.code ?? ''}`
                        : 'Umum / Bahasa / Agama';

                      const byTeacher = new Map<string, string[]>();
                      dataset.teachingAssignments
                        .filter((ta) => ta.active && ta.subjectId === s.id)
                        .forEach((ta) => {
                          const list = byTeacher.get(ta.teacherUid) ?? [];
                          const clsNameLabel = classesById[ta.classId]?.name;
                          if (clsNameLabel && !list.includes(clsNameLabel)) list.push(clsNameLabel);
                          byTeacher.set(ta.teacherUid, list);
                        });

                      if (byTeacher.size === 0) {
                        return [
                          {
                            key: `${s.id}_none`,
                            code: s.code,
                            subjectName: s.name,
                            groupLabel,
                            teacherName: 'Belum ditetapkan',
                            classesText: '—',
                          },
                        ];
                      }

                      return Array.from(byTeacher.entries()).map(([teacherUid, clsList]) => ({
                        key: `${s.id}_${teacherUid}`,
                        code: s.code,
                        subjectName: s.name,
                        groupLabel,
                        teacherName: dataset.users.find((u) => u.uid === teacherUid)?.name ?? teacherUid,
                        classesText: clsList.join(', '),
                      }));
                    })
                    .map((row) => (
                      <tr key={row.key} className="hover:bg-[#FAF8F5]">
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#9A7420]">{row.code}</td>
                        <td className="py-2.5 px-3 font-semibold text-[#241912]">{row.subjectName}</td>
                        <td className="py-2.5 px-3 text-[#6B5B4E]">{row.groupLabel}</td>
                        <td className="py-2.5 px-3 font-medium text-[#1B3A5C]">{row.teacherName}</td>
                        <td className="py-2.5 px-3 text-[#57493F]">{row.classesText}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Form Tambah Mata Pelajaran & Tambah Penugasan Pengampu */}
            <div className="grid lg:grid-cols-2 gap-4 pt-4 border-t border-[#F3EFE8]">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await createMasterEntity('subject', {
                    code: subCode,
                    name: subName,
                    departmentId: subDepId || undefined,
                  });
                  if (r.ok) {
                    setSubCode('');
                    setSubName('');
                    setSubDepId('');
                  }
                }}
                className="space-y-2 p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E7E1D8]"
              >
                <p className="text-xs font-bold text-[#241912]">Tambah Mata Pelajaran Baru</p>
                <div className="grid sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    aria-label="Kode mata pelajaran"
                    placeholder="Kode (mis. MTK)"
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[38px]"
                    required
                  />
                  <input
                    type="text"
                    aria-label="Nama mata pelajaran"
                    placeholder="Nama mata pelajaran"
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[38px]"
                    required
                  />
                  <select
                    aria-label="Jurusan mata pelajaran"
                    value={subDepId}
                    onChange={(e) => setSubDepId(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[38px]"
                  >
                    <option value="">Umum / Semua Jurusan</option>
                    {dataset.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        Jurusan {d.code}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold min-h-[38px]"
                >
                  Tambah Mata Pelajaran
                </button>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await assignTeacherToSubject({
                    subjectId: assignSubId,
                    teacherUid: assignTeacherUid,
                    classId: assignClassId,
                  });
                }}
                className="space-y-2 p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E7E1D8]"
              >
                <p className="text-xs font-bold text-[#241912]">Tetapkan Guru Pengampu ke Mapel &amp; Kelas</p>
                <div className="grid sm:grid-cols-3 gap-2">
                  <select
                    aria-label="Pilih mata pelajaran pengampu"
                    value={assignSubId}
                    onChange={(e) => setAssignSubId(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[38px]"
                  >
                    {dataset.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Pilih guru pengampu"
                    value={assignTeacherUid}
                    onChange={(e) => setAssignTeacherUid(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[38px]"
                  >
                    {teachers.map((t) => (
                      <option key={t.uid} value={t.uid}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Pilih kelas pengampu"
                    value={assignClassId}
                    onChange={(e) => setAssignClassId(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[38px]"
                  >
                    {dataset.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#2C1D14] text-white text-xs font-semibold min-h-[38px]"
                >
                  Simpan Penugasan Pengampu
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* --- JADWAL MINGGUAN & GENERATE SESI --- */}
      {tab === 'jadwal' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <form onSubmit={handleAddTemplate} className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-3">
              <h2 className="text-base font-bold text-[#241912] flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-[#1B3A5C]" aria-hidden="true" />
                Tambah Jadwal Mingguan (Anti-Bentrok)
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tpl-cls" className="block text-xs text-[#57493F] mb-1">Kelas</label>
                  <select
                    id="tpl-cls"
                    value={tplClassId}
                    onChange={(e) => setTplClassId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                  >
                    {dataset.classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl-sub" className="block text-xs text-[#57493F] mb-1">Mapel</label>
                  <select
                    id="tpl-sub"
                    value={tplSubjectId}
                    onChange={(e) => setTplSubjectId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                  >
                    {dataset.subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tpl-guru" className="block text-xs text-[#57493F] mb-1">Guru Pengampu</label>
                <select
                  id="tpl-guru"
                  value={tplTeacherUid}
                  onChange={(e) => setTplTeacherUid(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                >
                  {teachers.map((t) => (
                    <option key={t.uid} value={t.uid}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tpl-dow" className="block text-xs text-[#57493F] mb-1">Hari</label>
                  <select
                    id="tpl-dow"
                    value={tplDow}
                    onChange={(e) => setTplDow(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>{getDayNameId(d)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl-pno" className="block text-xs text-[#57493F] mb-1">Jam Pelajaran Ke-</label>
                  <input
                    id="tpl-pno"
                    type="number"
                    min={1}
                    max={12}
                    value={tplPeriodNo}
                    onChange={(e) => setTplPeriodNo(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs font-mono min-h-[40px]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tpl-st" className="block text-xs text-[#57493F] mb-1">Mulai (WIB)</label>
                  <input
                    id="tpl-st"
                    type="time"
                    value={tplStart}
                    onChange={(e) => setTplStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs font-mono min-h-[40px]"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-en" className="block text-xs text-[#57493F] mb-1">Selesai (WIB)</label>
                  <input
                    id="tpl-en"
                    type="time"
                    value={tplEnd}
                    onChange={(e) => setTplEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs font-mono min-h-[40px]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold hover:bg-[#142D4C] min-h-[44px]"
              >
                Simpan Template Jadwal
              </button>
            </form>

            <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#241912]">Bangkitkan Sesi KBM Harian</h3>
              <p className="text-xs text-[#6B5B4E]">
                Membuat sesi deterministik (cegah sesi ganda &amp; lewati hari libur) dengan daftar peserta wajib terkunci.
              </p>
              <div className="flex gap-2">
                <input
                  type="date"
                  aria-label="Tanggal pembuatan sesi"
                  value={genDate}
                  onChange={(e) => setGenDate(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs font-mono min-h-[40px]"
                />
                <button
                  type="button"
                  onClick={() => generateSessionsRange([genDate])}
                  className="px-4 py-2 rounded-lg bg-[#C59B38] text-[#241912] text-xs font-bold hover:bg-[#B08522] hover:text-white min-h-[40px] whitespace-nowrap"
                >
                  Buat Sesi
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#E7E1D8] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#241912]">Template Jadwal Mingguan Aktif</h3>
              {activePeriod ? (
                <span className="text-xs text-[#6B5B4E] font-mono">
                  Buka -{activePeriod.openBeforeMinutes}m · Terlambat +{activePeriod.lateAfterMinutes}m · Tutup +{activePeriod.closeAfterMinutes}m
                </span>
              ) : null}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] border-b border-[#E7E1D8] text-[#57493F]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Hari &amp; Jam</th>
                    <th className="px-4 py-3 font-semibold">Kelas</th>
                    <th className="px-4 py-3 font-semibold">Mata Pelajaran</th>
                    <th className="px-4 py-3 font-semibold">Pengampu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE8]">
                  {dataset.scheduleTemplates.map((tpl) => (
                    <tr key={tpl.id}>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {getDayNameId(tpl.dayOfWeek)} · Jam {tpl.periodNo} ({tpl.startTime}–{tpl.endTime})
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#241912]">{classesById[tpl.classId]?.name}</td>
                      <td className="px-4 py-3">{subjectsById[tpl.subjectId]?.name}</td>
                      <td className="px-4 py-3 text-[#57493F]">{usersByUid[tpl.teacherUid]?.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TEMPAT PKL & PENEMPATAN SISWA --- */}
      {tab === 'pkl' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await createMasterEntity('site', { name: siteName, address: siteAddress });
                if (r.ok) {
                  setSiteName('');
                  setSiteAddress('');
                }
              }}
              className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-3"
            >
              <h2 className="text-sm font-bold text-[#241912] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#C59B38]" aria-hidden="true" />
                Tambah Tempat PKL (DUDI)
              </h2>
              <input
                type="text"
                aria-label="Nama tempat PKL"
                placeholder="Nama perusahaan / instansi DUDI"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                required
              />
              <input
                type="text"
                aria-label="Alamat tempat PKL"
                placeholder="Alamat lengkap lokasi PKL"
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                required
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#1B3A5C] text-white text-xs font-semibold min-h-[40px]"
              >
                Simpan Tempat PKL
              </button>
            </form>

            <form onSubmit={handleCreatePlacement} className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#241912] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#1B3A5C]" aria-hidden="true" />
                Tetapkan Penempatan PKL Siswa
              </h2>
              <select
                aria-label="Pilih siswa untuk penempatan PKL"
                value={plcStudentUid}
                onChange={(e) => setPlcStudentUid(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
              >
                {students.map((s) => (
                  <option key={s.uid} value={s.uid}>
                    {s.name} ({classesById[s.classId ?? '']?.name})
                  </option>
                ))}
              </select>
              <select
                aria-label="Pilih tempat PKL"
                value={plcSiteId}
                onChange={(e) => setPlcSiteId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
              >
                {dataset.pklSites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Unit kerja PKL"
                placeholder="Unit kerja / divisi (mis. Divisi Jaringan)"
                value={plcUnit}
                onChange={(e) => setPlcUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[40px]"
                required
              />
              <select
                aria-label="Pilih guru pembimbing PKL"
                value={plcMentorUid}
                onChange={(e) => setPlcMentorUid(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs bg-white min-h-[40px]"
              >
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>{t.name}</option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#2C1D14] text-white text-xs font-semibold min-h-[42px]"
              >
                Simpan Penempatan PKL
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] border-b border-[#E7E1D8] text-[#57493F]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Siswa</th>
                    <th className="px-4 py-3 font-semibold">Tempat PKL &amp; Unit</th>
                    <th className="px-4 py-3 font-semibold">Pembimbing</th>
                    <th className="px-4 py-3 font-semibold">Masa PKL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE8]">
                  {dataset.pklPlacements.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#241912]">{usersByUid[p.studentUid]?.name}</p>
                        <p className="text-[11px] text-[#6B5B4E]">{classesById[p.classId]?.name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#241912]">{sitesById[p.siteId]?.name}</p>
                        <p className="text-[11px] text-[#6B5B4E]">{p.unitKerja}</p>
                      </td>
                      <td className="px-4 py-3 text-[#3B2E26]">{usersByUid[p.mentorUid]?.name}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[11px] text-[#57493F]">
                        {p.startDate} s.d. {p.endDate}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- LOG AUDIT --- */}
      {tab === 'audit' && (
        <div className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#E7E1D8] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C59B38]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#241912]">Catatan Audit Resmi (Append-Only)</h2>
          </div>
          <div className="divide-y divide-[#F3EFE8]">
            {dataset.auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#241912] flex items-center gap-2">
                    <History className="w-3.5 h-3.5 text-[#1B3A5C]" aria-hidden="true" />
                    {log.action}
                    {log.previousStatus ? (
                      <span className="font-normal text-[#57493F]">
                        ({log.previousStatus} → {log.newStatus})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[#57493F]">Alasan: {log.reason}</p>
                  <p className="text-[11px] text-[#8A796B]">
                    Petugas: {log.actorName} · Entitas: <span className="font-mono">{log.entityId}</span>
                  </p>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[#8A796B] shrink-0">
                  {formatIsoDateTimeJakarta(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
