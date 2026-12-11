import type {
  ClassRoom,
  Department,
  LmsDataset,
  Subject,
  TeachingAssignment,
  UserProfile,
} from '../types/lms';
import { makeSessionId } from '../domain/attendance';
import { makeJournalId } from '../domain/journal';
import {
  addMinutesIso,
  getJakartaDayOfWeek,
  shiftDateString,
  toJakartaDateString,
} from '../domain/time';

export const OFFICIAL_DEPARTMENTS_BLUEPRINT: Array<{ id: string; code: string; name: string }> = [
  { id: 'dep_mp', code: 'MP', name: 'Manajemen Perkantoran' },
  { id: 'dep_tkj', code: 'TKJ', name: 'Teknik Komputer Jaringan' },
];

export const OFFICIAL_CLASSES_BLUEPRINT: Array<{
  id: string;
  name: string;
  grade: string;
  departmentId: string;
  homeroomTeacherUid?: string;
}> = [
  { id: 'cls_xii_mp_1', name: 'XII MP 1', grade: 'XII', departmentId: 'dep_mp', homeroomTeacherUid: 'guru_pawit' },
  { id: 'cls_xii_mp_2', name: 'XII MP 2', grade: 'XII', departmentId: 'dep_mp', homeroomTeacherUid: 'guru_siti_masriah' },
  { id: 'cls_xii_mp_3', name: 'XII MP 3', grade: 'XII', departmentId: 'dep_mp', homeroomTeacherUid: 'guru_rani' },
  { id: 'cls_xii_tkj_1', name: 'XII TKJ 1', grade: 'XII', departmentId: 'dep_tkj', homeroomTeacherUid: 'guru_nur_ahmad' },
  { id: 'cls_xii_tkj_2', name: 'XII TKJ 2', grade: 'XII', departmentId: 'dep_tkj', homeroomTeacherUid: 'guru_habib' },
  { id: 'cls_xii_tkj_3', name: 'XII TKJ 3', grade: 'XII', departmentId: 'dep_tkj', homeroomTeacherUid: 'guru_even' },
  { id: 'cls_xii_tkj_4', name: 'XII TKJ 4', grade: 'XII', departmentId: 'dep_tkj', homeroomTeacherUid: 'guru_wahidin' },
];

export const OFFICIAL_TEACHERS_BLUEPRINT: Array<{
  uid: string;
  name: string;
  email: string;
  isPengampu: boolean;
  isPembimbing: boolean;
  departmentId?: string;
}> = [
  {
    uid: 'guru_pawit',
    name: 'PAWIT, SM',
    email: 'pawit@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_mp',
  },
  {
    uid: 'guru_habib',
    name: 'HABIB BUKHORI, S.Kom',
    email: 'habib.bukhori@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_tkj',
  },
  {
    uid: 'guru_siti_masriah',
    name: 'SITI MASRIAH, S.Pd',
    email: 'siti.masriah@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_mp',
  },
  {
    uid: 'guru_even',
    name: 'EVEN RIYADI, S.Kom',
    email: 'even.riyadi@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_tkj',
  },
  {
    uid: 'guru_wahidin',
    name: 'WAHIDIN ARIF, S.Kom',
    email: 'wahidin.arif@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_tkj',
  },
  {
    uid: 'guru_rani',
    name: 'RANI ARUM, S.Pd',
    email: 'rani.arum@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_mp',
  },
  {
    uid: 'guru_lailatul',
    name: 'LAILATUL MUBAROKAH, S.Kom',
    email: 'lailatul.mubarokah@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
    departmentId: 'dep_mp',
  },
  {
    uid: 'guru_nur_ahmad',
    name: 'NUR AHMAD SOLEH, S.Kom',
    email: 'nur.ahmad@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_tkj',
  },
  {
    uid: 'guru_siti_roifah',
    name: 'SITI ROIFAH, SE',
    email: 'siti.roifah@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: true,
    departmentId: 'dep_mp',
  },
  {
    uid: 'guru_yusuf',
    name: 'YUSUF ARDIANSYAH, S.Pd',
    email: 'yusuf.ardiansyah@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_iin',
    name: 'IIN SAPUTRI, S.Pd',
    email: 'iin.saputri@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_anjang',
    name: 'ANJANG SURYANA, S.Pd',
    email: 'anjang.suryana@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_nurul',
    name: 'NURUL JANNAH, S.Pd',
    email: 'nurul.jannah@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_kodariah',
    name: 'KODARIAH, S.Pd',
    email: 'kodariah@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_lutfi',
    name: 'LUTFI MASRUROH, S.Pd',
    email: 'lutfi.masruroh@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_ema',
    name: 'EMA LUTRIANI, S.Pd',
    email: 'ema.lutriani@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
  {
    uid: 'guru_santi',
    name: 'SANTI ETIKA SARI, S.Pd',
    email: 'santi.etika@smkmaarif1sa.sch.id',
    isPengampu: true,
    isPembimbing: false,
  },
];

export const OFFICIAL_SUBJECTS_BLUEPRINT: Array<{
  id: string;
  code: string;
  name: string;
  departmentId?: string;
}> = [
  { id: 'sub_sarpras', code: 'SARPRAS', name: 'Pengelolaan Sarpras', departmentId: 'dep_mp' },
  { id: 'sub_pkpj', code: 'PKPJ', name: 'PKPJ', departmentId: 'dep_tkj' },
  { id: 'sub_otk_keu', code: 'OTKK', name: 'OTK Keuangan', departmentId: 'dep_mp' },
  { id: 'sub_kj2', code: 'KJ2', name: 'Keamanan Jaringan-2', departmentId: 'dep_tkj' },
  { id: 'sub_humas', code: 'HUMAS', name: 'Humas Keprotokolan', departmentId: 'dep_mp' },
  { id: 'sub_asj', code: 'ASJ', name: 'ASJ', departmentId: 'dep_tkj' },
  { id: 'sub_pkwu', code: 'PKWU', name: 'PKWU' },
  { id: 'sub_ppkn', code: 'PPKN', name: 'Pend. Pancasila' },
  { id: 'sub_mtk', code: 'MTK', name: 'Matematika' },
  { id: 'sub_bing', code: 'BING', name: 'Bahasa Inggris' },
  { id: 'sub_bind', code: 'BIND', name: 'Bahasa Indonesia' },
  { id: 'sub_pai', code: 'PAI', name: 'PAI & Budi Pekerti' },
  { id: 'sub_aswaja', code: 'ASWAJA', name: 'Aswaja' },
  { id: 'sub_pak', code: 'PAK', name: 'PAK' },
  { id: 'sub_mapil_ad', code: 'MP-AD', name: 'MAPIL - Administrasi Digital', departmentId: 'dep_mp' },
  { id: 'sub_mapil_mp', code: 'MP-MP', name: 'MAPIL - Manajemen Perkantoran', departmentId: 'dep_mp' },
  { id: 'sub_mapil_tkj', code: 'MP-TKJ', name: 'MAPIL - Teknik Komputer & Jaringan', departmentId: 'dep_tkj' },
  { id: 'sub_mapil_tg', code: 'MP-TG', name: 'MAPIL - Teknik Grafika', departmentId: 'dep_tkj' },
  { id: 'sub_mapil_ttt', code: 'MP-TTT', name: 'MAPIL - Teknik Transmisi Telekomunikasi', departmentId: 'dep_tkj' },
];

/**
 * 23 pasangan resmi mata pelajaran & guru pengampu SMK Ma'rif 1 Sendang Agung.
 */
export const OFFICIAL_SUBJECT_TEACHER_PAIRS: Array<{
  subjectId: string;
  teacherUid: string;
  classIds: string[];
}> = [
  { subjectId: 'sub_sarpras', teacherUid: 'guru_pawit', classIds: ['cls_xii_mp_1', 'cls_xii_mp_2', 'cls_xii_mp_3'] },
  { subjectId: 'sub_pkpj', teacherUid: 'guru_habib', classIds: ['cls_xii_tkj_1', 'cls_xii_tkj_2', 'cls_xii_tkj_3', 'cls_xii_tkj_4'] },
  { subjectId: 'sub_otk_keu', teacherUid: 'guru_siti_masriah', classIds: ['cls_xii_mp_1', 'cls_xii_mp_2', 'cls_xii_mp_3'] },
  { subjectId: 'sub_kj2', teacherUid: 'guru_even', classIds: ['cls_xii_tkj_1', 'cls_xii_tkj_2'] },
  { subjectId: 'sub_kj2', teacherUid: 'guru_wahidin', classIds: ['cls_xii_tkj_3', 'cls_xii_tkj_4'] },
  { subjectId: 'sub_humas', teacherUid: 'guru_rani', classIds: ['cls_xii_mp_1', 'cls_xii_mp_2'] },
  { subjectId: 'sub_humas', teacherUid: 'guru_lailatul', classIds: ['cls_xii_mp_3'] },
  { subjectId: 'sub_asj', teacherUid: 'guru_nur_ahmad', classIds: ['cls_xii_tkj_1', 'cls_xii_tkj_2', 'cls_xii_tkj_3', 'cls_xii_tkj_4'] },
  { subjectId: 'sub_pkwu', teacherUid: 'guru_siti_roifah', classIds: ['cls_xii_mp_1', 'cls_xii_mp_2', 'cls_xii_mp_3'] },
  { subjectId: 'sub_pkwu', teacherUid: 'guru_yusuf', classIds: ['cls_xii_tkj_1', 'cls_xii_tkj_2', 'cls_xii_tkj_3', 'cls_xii_tkj_4'] },
  { subjectId: 'sub_ppkn', teacherUid: 'guru_iin', classIds: ['cls_xii_mp_1', 'cls_xii_tkj_1'] },
  { subjectId: 'sub_mtk', teacherUid: 'guru_anjang', classIds: ['cls_xii_tkj_1', 'cls_xii_tkj_2', 'cls_xii_tkj_3', 'cls_xii_tkj_4'] },
  { subjectId: 'sub_mtk', teacherUid: 'guru_nurul', classIds: ['cls_xii_mp_1', 'cls_xii_mp_2', 'cls_xii_mp_3'] },
  { subjectId: 'sub_bing', teacherUid: 'guru_kodariah', classIds: ['cls_xii_mp_1', 'cls_xii_tkj_1'] },
  { subjectId: 'sub_bind', teacherUid: 'guru_lutfi', classIds: ['cls_xii_mp_1', 'cls_xii_tkj_1'] },
  { subjectId: 'sub_pai', teacherUid: 'guru_yusuf', classIds: ['cls_xii_mp_1', 'cls_xii_tkj_1'] },
  { subjectId: 'sub_aswaja', teacherUid: 'guru_ema', classIds: ['cls_xii_mp_1', 'cls_xii_tkj_1'] },
  { subjectId: 'sub_pak', teacherUid: 'guru_santi', classIds: ['cls_xii_mp_1', 'cls_xii_tkj_1'] },
  { subjectId: 'sub_mapil_ad', teacherUid: 'guru_pawit', classIds: ['cls_xii_mp_1', 'cls_xii_mp_2'] },
  { subjectId: 'sub_mapil_mp', teacherUid: 'guru_siti_roifah', classIds: ['cls_xii_mp_2', 'cls_xii_mp_3'] },
  { subjectId: 'sub_mapil_tkj', teacherUid: 'guru_even', classIds: ['cls_xii_tkj_1', 'cls_xii_tkj_2'] },
  { subjectId: 'sub_mapil_tg', teacherUid: 'guru_wahidin', classIds: ['cls_xii_tkj_3'] },
  { subjectId: 'sub_mapil_ttt', teacherUid: 'guru_habib', classIds: ['cls_xii_tkj_4'] },
];

export function buildOfficialDepartments(timestampIso: string): Department[] {
  return OFFICIAL_DEPARTMENTS_BLUEPRINT.map((d) => ({
    ...d,
    active: true,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  }));
}

export function buildOfficialClasses(timestampIso: string): ClassRoom[] {
  return OFFICIAL_CLASSES_BLUEPRINT.map((c) => ({
    ...c,
    active: true,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  }));
}

export function buildOfficialSubjects(timestampIso: string): Subject[] {
  return OFFICIAL_SUBJECTS_BLUEPRINT.map((s) => ({
    ...s,
    active: true,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  }));
}

export function buildOfficialTeachers(timestampIso: string): UserProfile[] {
  return OFFICIAL_TEACHERS_BLUEPRINT.map((t) => ({
    uid: t.uid,
    name: t.name,
    email: t.email,
    role: 'teacher',
    isPengampu: t.isPengampu,
    isPembimbing: t.isPembimbing,
    departmentId: t.departmentId,
    active: true,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  }));
}

export function buildOfficialTeachingAssignments(
  timestampIso: string,
  periodId: string = 'per_2026_g1'
): TeachingAssignment[] {
  const result: TeachingAssignment[] = [];
  let seq = 1;
  for (const pair of OFFICIAL_SUBJECT_TEACHER_PAIRS) {
    for (const classId of pair.classIds) {
      result.push({
        id: `ta_resmi_${seq++}`,
        teacherUid: pair.teacherUid,
        classId,
        subjectId: pair.subjectId,
        periodId,
        active: true,
        createdAt: timestampIso,
        updatedAt: timestampIso,
      });
    }
  }
  return result;
}

/**
 * Menghasilkan data demo deterministik SMK Ma'rif 1 Sendang Agung
 * dengan 2 Jurusan (MP & TKJ), 7 Kelas (XII MP 1–3, XII TKJ 1–4),
 * 19 Mata Pelajaran, dan 17 Guru pengampu/pembimbing resmi.
 */
export function createSeedDataset(nowMs: number = Date.now()): LmsDataset {
  const today = toJakartaDateString(nowMs);
  const yesterday = shiftDateString(today, -1);
  const twoDaysAgo = shiftDateString(today, -2);
  const threeDaysAgo = shiftDateString(today, -3);
  const periodStart = shiftDateString(today, -35);
  const periodEnd = shiftDateString(today, 55); // total ~90 hari (3 bulan PKL)
  const holidayDate = shiftDateString(today, 14);
  const nowIso = new Date(nowMs).toISOString();
  const baseCreated = `${periodStart}T01:00:00.000Z`;
  const todayDow = getJakartaDayOfWeek(today);

  // Hitung jam WIB HH:mm untuk sesi hari ini
  const toWibHm = (ms: number) => {
    const shifted = new Date(ms + 7 * 60 * 60 * 1000);
    return `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(shifted.getUTCMinutes()).padStart(2, '0')}`;
  };

  // Sesi 1 (Jam ke-1 hari ini — sudah lewat jendela tutup, menunggu finalisasi Alpa)
  const s1StartMs = nowMs - 120 * 60_000;
  const s1EndMs = s1StartMs + 45 * 60_000;
  const s1OpenIso = new Date(s1StartMs - 10 * 60_000).toISOString();
  const s1LateIso = new Date(s1StartMs + 15 * 60_000).toISOString();
  const s1CloseIso = new Date(s1StartMs + 45 * 60_000).toISOString();

  // Sesi 2 (Jam ke-2): sedang buka sekarang (mulai 5 menit lalu, batas terlambat +15 menit, tutup +40 menit)
  const s2StartMs = nowMs - 5 * 60_000;
  const s2EndMs = s2StartMs + 45 * 60_000;
  const s2OpenIso = new Date(s2StartMs - 10 * 60_000).toISOString();
  const s2LateIso = new Date(s2StartMs + 15 * 60_000).toISOString();
  const s2CloseIso = new Date(s2StartMs + 45 * 60_000).toISOString();

  // Sesi 3 (Jam ke-3): jam berurutan mata pelajaran sama (juga sedang buka agar mudah diuji berurutan)
  const s3StartMs = nowMs + 2 * 60_000;
  const s3EndMs = s3StartMs + 45 * 60_000;
  const s3OpenIso = new Date(s3StartMs - 10 * 60_000).toISOString();
  const s3LateIso = new Date(s3StartMs + 15 * 60_000).toISOString();
  const s3CloseIso = new Date(s3StartMs + 45 * 60_000).toISOString();

  // Sesi kemarin (sudah difinalisasi)
  const yStartIso = `${yesterday}T00:30:00.000Z`; // 07:30 WIB
  const y2StartIso = `${yesterday}T01:15:00.000Z`; // 08:15 WIB

  const sessionClosedId = makeSessionId(today, 'cls_xii_tkj_1', 1);
  const sessionJam2Id = makeSessionId(today, 'cls_xii_tkj_1', 2);
  const sessionJam3Id = makeSessionId(today, 'cls_xii_tkj_1', 3);
  const sessionYesterdayId = makeSessionId(yesterday, 'cls_xii_tkj_1', 1);
  const sessionCancelledId = makeSessionId(yesterday, 'cls_xii_tkj_1', 2);
  const sessionMpId = makeSessionId(today, 'cls_xii_mp_1', 2);

  const j1Id = makeJournalId('plc_siswa1', threeDaysAgo);
  const j2Id = makeJournalId('plc_siswa1', twoDaysAgo);
  const j3Id = makeJournalId('plc_siswa1', yesterday);
  const j4Id = makeJournalId('plc_siswa2', yesterday);

  const adminUser: UserProfile = {
    uid: 'admin_1',
    name: 'Drs. H. Ahmad Munir',
    email: 'ppdbsmkmaarifsendangagung@gmail.com',
    role: 'admin',
    nisOrNip: '197504122005011003',
    active: true,
    createdAt: baseCreated,
    updatedAt: baseCreated,
  };

  const sampleStudents: UserProfile[] = [
    {
      uid: 'siswa_1',
      name: 'Ahmad Fauzi',
      email: 'ahmad.fauzi@siswa.smkmaarif1sa.sch.id',
      role: 'student',
      nisOrNip: '20240101',
      departmentId: 'dep_tkj',
      classId: 'cls_xii_tkj_1',
      active: true,
      createdAt: baseCreated,
      updatedAt: baseCreated,
    },
    {
      uid: 'siswa_2',
      name: 'Rina Marlina',
      email: 'rina.marlina@siswa.smkmaarif1sa.sch.id',
      role: 'student',
      nisOrNip: '20240102',
      departmentId: 'dep_tkj',
      classId: 'cls_xii_tkj_1',
      active: true,
      createdAt: baseCreated,
      updatedAt: baseCreated,
    },
    {
      uid: 'siswa_3',
      name: 'Dedi Kurniawan',
      email: 'dedi.kurniawan@siswa.smkmaarif1sa.sch.id',
      role: 'student',
      nisOrNip: '20240201',
      departmentId: 'dep_mp',
      classId: 'cls_xii_mp_1',
      active: true,
      createdAt: baseCreated,
      updatedAt: baseCreated,
    },
  ];

  return {
    users: [adminUser, ...buildOfficialTeachers(baseCreated), ...sampleStudents],
    departments: buildOfficialDepartments(baseCreated),
    classes: buildOfficialClasses(baseCreated),
    subjects: buildOfficialSubjects(baseCreated),
    pklPeriods: [
      {
        id: 'per_2026_g1',
        name: 'PKL Gelombang I — Semester Genap 2026/2027',
        startDate: periodStart,
        endDate: periodEnd,
        lessonDurationMinutes: 45,
        openBeforeMinutes: 10,
        lateAfterMinutes: 15,
        closeAfterMinutes: 45,
        holidays: [holidayDate],
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
    ],
    enrollments: [
      {
        id: 'enr_siswa1',
        studentUid: 'siswa_1',
        classId: 'cls_xii_tkj_1',
        periodId: 'per_2026_g1',
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'enr_siswa2',
        studentUid: 'siswa_2',
        classId: 'cls_xii_tkj_1',
        periodId: 'per_2026_g1',
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'enr_siswa3',
        studentUid: 'siswa_3',
        classId: 'cls_xii_mp_1',
        periodId: 'per_2026_g1',
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
    ],
    teachingAssignments: buildOfficialTeachingAssignments(baseCreated, 'per_2026_g1'),
    scheduleTemplates: [
      {
        id: 'tpl_tkj_j1',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_bind',
        teacherUid: 'guru_lutfi',
        dayOfWeek: todayDow,
        periodNo: 1,
        startTime: toWibHm(s1StartMs),
        endTime: toWibHm(s1EndMs),
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'tpl_tkj_j2',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        dayOfWeek: todayDow,
        periodNo: 2,
        startTime: toWibHm(s2StartMs),
        endTime: toWibHm(s2EndMs),
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'tpl_tkj_j3',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        dayOfWeek: todayDow,
        periodNo: 3,
        startTime: toWibHm(s3StartMs),
        endTime: toWibHm(s3EndMs),
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'tpl_mp_j2',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_mp_1',
        subjectId: 'sub_sarpras',
        teacherUid: 'guru_pawit',
        dayOfWeek: todayDow,
        periodNo: 2,
        startTime: toWibHm(s2StartMs),
        endTime: toWibHm(s2EndMs),
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
    ],
    lessonSessions: [
      {
        id: sessionClosedId,
        periodId: 'per_2026_g1',
        date: today,
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_bind',
        periodNo: 1,
        teacherUid: 'guru_lutfi',
        startTime: toWibHm(s1StartMs),
        endTime: toWibHm(s1EndMs),
        openAt: s1OpenIso,
        lateAt: s1LateIso,
        closeAt: s1CloseIso,
        status: 'Berlangsung',
        requiredParticipantUids: ['guru_lutfi', 'siswa_1', 'siswa_2'],
        createdAt: baseCreated,
        updatedAt: nowIso,
      },
      {
        id: sessionJam2Id,
        periodId: 'per_2026_g1',
        date: today,
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        periodNo: 2,
        teacherUid: 'guru_nur_ahmad',
        startTime: toWibHm(s2StartMs),
        endTime: toWibHm(s2EndMs),
        openAt: s2OpenIso,
        lateAt: s2LateIso,
        closeAt: s2CloseIso,
        status: 'Berlangsung',
        requiredParticipantUids: ['guru_nur_ahmad', 'siswa_1', 'siswa_2'],
        createdAt: baseCreated,
        updatedAt: nowIso,
      },
      {
        id: sessionJam3Id,
        periodId: 'per_2026_g1',
        date: today,
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        periodNo: 3,
        teacherUid: 'guru_nur_ahmad',
        startTime: toWibHm(s3StartMs),
        endTime: toWibHm(s3EndMs),
        openAt: s3OpenIso,
        lateAt: s3LateIso,
        closeAt: s3CloseIso,
        status: 'Berlangsung',
        requiredParticipantUids: ['guru_nur_ahmad', 'siswa_1', 'siswa_2'],
        createdAt: baseCreated,
        updatedAt: nowIso,
      },
      {
        id: sessionYesterdayId,
        periodId: 'per_2026_g1',
        date: yesterday,
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        periodNo: 1,
        teacherUid: 'guru_nur_ahmad',
        startTime: '07:30',
        endTime: '08:15',
        openAt: addMinutesIso(yStartIso, -10),
        lateAt: addMinutesIso(yStartIso, 15),
        closeAt: addMinutesIso(yStartIso, 45),
        status: 'Difinalisasi',
        requiredParticipantUids: ['guru_nur_ahmad', 'siswa_1', 'siswa_2'],
        finalizedAt: addMinutesIso(yStartIso, 50),
        createdAt: baseCreated,
        updatedAt: addMinutesIso(yStartIso, 50),
      },
      {
        id: sessionCancelledId,
        periodId: 'per_2026_g1',
        date: yesterday,
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        periodNo: 2,
        teacherUid: 'guru_nur_ahmad',
        startTime: '08:15',
        endTime: '09:00',
        openAt: addMinutesIso(y2StartIso, -10),
        lateAt: addMinutesIso(y2StartIso, 15),
        closeAt: addMinutesIso(y2StartIso, 45),
        status: 'Batal',
        cancelReason: 'Kunjungan monitoring industri oleh tim Pokja PKL',
        requiredParticipantUids: ['guru_nur_ahmad', 'siswa_1', 'siswa_2'],
        createdAt: baseCreated,
        updatedAt: y2StartIso,
      },
      {
        id: sessionMpId,
        periodId: 'per_2026_g1',
        date: today,
        classId: 'cls_xii_mp_1',
        subjectId: 'sub_sarpras',
        periodNo: 2,
        teacherUid: 'guru_pawit',
        startTime: toWibHm(s2StartMs),
        endTime: toWibHm(s2EndMs),
        openAt: s2OpenIso,
        lateAt: s2LateIso,
        closeAt: s2CloseIso,
        status: 'Berlangsung',
        requiredParticipantUids: ['guru_pawit', 'siswa_3'],
        createdAt: baseCreated,
        updatedAt: nowIso,
      },
    ],
    attendance: {
      [sessionClosedId]: {
        guru_lutfi: {
          uid: 'guru_lutfi',
          sessionId: sessionClosedId,
          participantRole: 'teacher',
          status: 'Hadir',
          recordedByUid: 'guru_lutfi',
          recordedAt: new Date(s1StartMs + 3 * 60_000).toISOString(),
          updatedAt: new Date(s1StartMs + 3 * 60_000).toISOString(),
        },
        siswa_2: {
          uid: 'siswa_2',
          sessionId: sessionClosedId,
          participantRole: 'student',
          status: 'Terlambat',
          recordedByUid: 'siswa_2',
          recordedAt: new Date(s1StartMs + 20 * 60_000).toISOString(),
          updatedAt: new Date(s1StartMs + 20 * 60_000).toISOString(),
        },
      },
      [sessionYesterdayId]: {
        guru_nur_ahmad: {
          uid: 'guru_nur_ahmad',
          sessionId: sessionYesterdayId,
          participantRole: 'teacher',
          status: 'Hadir',
          recordedByUid: 'guru_nur_ahmad',
          recordedAt: addMinutesIso(yStartIso, 2),
          updatedAt: addMinutesIso(yStartIso, 2),
        },
        siswa_1: {
          uid: 'siswa_1',
          sessionId: sessionYesterdayId,
          participantRole: 'student',
          status: 'Hadir',
          recordedByUid: 'siswa_1',
          recordedAt: addMinutesIso(yStartIso, 5),
          updatedAt: addMinutesIso(yStartIso, 5),
        },
        siswa_2: {
          uid: 'siswa_2',
          sessionId: sessionYesterdayId,
          participantRole: 'student',
          status: 'Alpa',
          recordedByUid: 'system-finalizer',
          recordedAt: addMinutesIso(yStartIso, 50),
          updatedAt: addMinutesIso(yStartIso, 50),
          note: 'Otomatis Alpa saat finalisasi sesi',
        },
      },
    },
    materials: [
      {
        id: 'mat_1',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        title: 'Konfigurasi VLAN & Trunking pada Switch Manageable',
        body: 'Pelajari pembagian segmen jaringan menggunakan IEEE 802.1Q VLAN agar lalu lintas broadcast antar divisi di lokasi PKL tetap terisolasi. Terapkan langkah pengujian ping lintas VLAN setelah menetapkan IP gateway pada router.',
        linkUrl: 'https://wiki.mikrotik.com/wiki/Manual:Interface/VLAN',
        attachmentName: 'Modul-VLAN-XII-TKJ.pdf',
        status: 'Terbit',
        createdAt: `${threeDaysAgo}T02:00:00.000Z`,
        updatedAt: `${threeDaysAgo}T02:00:00.000Z`,
      },
      {
        id: 'mat_2',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_bind',
        teacherUid: 'guru_lutfi',
        title: 'Sistematika Laporan Akhir Praktik Kerja Lapangan',
        body: 'Panduan struktur laporan PKL SMK Ma\'rif 1 Sendang Agung mencakup lembar pengesahan sekolah & DUDI, profil perusahaan, jurnal kompetensi inti, serta lampiran dokumentasi kerja.',
        attachmentName: 'Template-Laporan-PKL-2026.docx',
        status: 'Terbit',
        createdAt: `${twoDaysAgo}T03:00:00.000Z`,
        updatedAt: `${twoDaysAgo}T03:00:00.000Z`,
      },
      {
        id: 'mat_3',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        title: 'Draf: Monitoring Jaringan Menggunakan SNMP & The Dude',
        body: 'Catatan persiapan praktikum minggu depan mengenai pemantauan perangkat jaringan secara terpusat.',
        status: 'Draf',
        createdAt: `${yesterday}T04:00:00.000Z`,
        updatedAt: `${yesterday}T04:00:00.000Z`,
      },
    ],
    assignments: [
      {
        id: 'asg_1',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        title: 'Dokumentasi Topologi Jaringan Lokasi PKL',
        instructions:
          'Buat ringkasan topologi jaringan di tempat PKL Anda (jumlah router, switch, access point, dan skema IP). Kumpulkan dalam bentuk uraian teks atau tautan diagram.',
        dueAt: new Date(nowMs + 28 * 60 * 60 * 1000).toISOString(),
        maxScore: 100,
        allowLate: true,
        status: 'Terbit',
        createdAt: `${twoDaysAgo}T02:00:00.000Z`,
        updatedAt: `${twoDaysAgo}T02:00:00.000Z`,
      },
      {
        id: 'asg_2',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        title: 'Latihan Subnetting VLSM Divisi Kantor',
        instructions:
          'Hitung pembagian blok IP 192.168.10.0/24 untuk 4 divisi (50 host, 25 host, 12 host, dan 6 host) beserta tabel network, host pertama, host terakhir, dan broadcast.',
        dueAt: `${yesterday}T15:00:00.000Z`,
        maxScore: 100,
        allowLate: false,
        status: 'Terbit',
        createdAt: `${threeDaysAgo}T02:00:00.000Z`,
        updatedAt: `${threeDaysAgo}T02:00:00.000Z`,
      },
      {
        id: 'asg_3',
        periodId: 'per_2026_g1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_bind',
        teacherUid: 'guru_lutfi',
        title: 'Draf Bab I Pendahuluan Laporan PKL',
        instructions:
          'Susun Latar Belakang, Tujuan PKL, dan Manfaat PKL sesuai lokasi penempatan Anda minimal 300 kata.',
        dueAt: new Date(nowMs + 72 * 60 * 60 * 1000).toISOString(),
        maxScore: 100,
        allowLate: true,
        status: 'Terbit',
        createdAt: `${yesterday}T05:00:00.000Z`,
        updatedAt: `${yesterday}T05:00:00.000Z`,
      },
    ],
    submissions: [
      {
        id: 'asg_2_siswa_1',
        assignmentId: 'asg_2',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        studentUid: 'siswa_1',
        answerText:
          'Divisi A: 192.168.10.0/26 (62 host), Divisi B: 192.168.10.64/27 (30 host), Divisi C: 192.168.10.96/28 (14 host), Divisi D: 192.168.10.112/29 (6 host).',
        receiptCode: 'BKT-2026-TKJ1-01',
        status: 'Sudah Dinilai',
        score: 94,
        feedback: 'Perhitungan blok VLSM tepat dan rapi. Pertahankan ketelitian penulisan broadcast.',
        submittedAt: `${twoDaysAgo}T08:30:00.000Z`,
        gradedAt: `${yesterday}T06:15:00.000Z`,
        updatedAt: `${yesterday}T06:15:00.000Z`,
      },
      {
        id: 'asg_1_siswa_2',
        assignmentId: 'asg_1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        teacherUid: 'guru_nur_ahmad',
        studentUid: 'siswa_2',
        answerText:
          'Topologi di PT Lampung Fiber Mandiri memakai 1 Router CCR1009, 2 Switch CRS326 untuk NOC dan ruang teknisi, serta 4 Access Point dual-band.',
        linkUrl: 'https://drive.google.com/example-topologi-rina',
        receiptCode: 'BKT-2026-TKJ1-02',
        status: 'Dikumpulkan',
        submittedAt: `${yesterday}T10:12:00.000Z`,
        updatedAt: `${yesterday}T10:12:00.000Z`,
      },
    ],
    announcements: [
      {
        id: 'ann_1',
        classId: 'cls_xii_tkj_1',
        subjectId: 'sub_asj',
        authorUid: 'guru_nur_ahmad',
        title: 'Pengingat Absensi KBM Selama Masa PKL',
        content:
          'Siswa kelas XII TKJ 1 wajib mengisi absensi KBM daring setiap jam pelajaran sesuai jadwal tanpa menunggu guru absen terlebih dahulu. Jurnal PKL harian tetap diisi terpisah.',
        createdAt: `${yesterday}T01:00:00.000Z`,
        updatedAt: `${yesterday}T01:00:00.000Z`,
      },
    ],
    pklSites: [
      {
        id: 'site_1',
        name: 'PT Lampung Fiber Mandiri',
        address: 'Jl. Proklamator Raya No. 48, Bandar Jaya, Lampung Tengah',
        contactName: 'Ir. Hendra Wijaya',
        contactPhone: '0812-7200-4410',
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'site_2',
        name: 'CV Sendang Agung Komputer & CCTV',
        address: 'Jl. Raya Sendang Agung KM 2, Lampung Tengah',
        contactName: 'Rahmat Hidayat',
        contactPhone: '0852-6911-2230',
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'site_3',
        name: 'Kantor Kecamatan Sendang Agung',
        address: 'Jl. Raya Sendang Agung No. 10, Lampung Tengah',
        contactName: 'H. Sutrisno, S.Sos.',
        contactPhone: '0813-7910-8821',
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
    ],
    pklPlacements: [
      {
        id: 'plc_siswa1',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_1',
        classId: 'cls_xii_tkj_1',
        siteId: 'site_1',
        unitKerja: 'Divisi Instalasi FTTH & NOC',
        mentorUid: 'guru_nur_ahmad',
        startDate: periodStart,
        endDate: periodEnd,
        workingDays: [1, 2, 3, 4, 5, 6],
        holidays: [holidayDate],
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'plc_siswa2',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_2',
        classId: 'cls_xii_tkj_1',
        siteId: 'site_2',
        unitKerja: 'Unit Teknisi Jaringan & Perakitan PC',
        mentorUid: 'guru_nur_ahmad',
        startDate: periodStart,
        endDate: periodEnd,
        workingDays: [1, 2, 3, 4, 5, 6],
        holidays: [holidayDate],
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
      {
        id: 'plc_siswa3',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_3',
        classId: 'cls_xii_mp_1',
        siteId: 'site_3',
        unitKerja: 'Subbagian Umum, Kearsipan & Pelayanan Publik',
        mentorUid: 'guru_pawit',
        startDate: periodStart,
        endDate: periodEnd,
        workingDays: [1, 2, 3, 4, 5, 6],
        holidays: [holidayDate],
        active: true,
        createdAt: baseCreated,
        updatedAt: baseCreated,
      },
    ],
    pklJournals: [
      {
        id: j1Id,
        placementId: 'plc_siswa1',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_1',
        classId: 'cls_xii_tkj_1',
        siteId: 'site_1',
        mentorUid: 'guru_nur_ahmad',
        date: threeDaysAgo,
        entryType: 'Berkegiatan',
        activities: [
          {
            id: 'act_seed_1',
            startTime: '08:00',
            endTime: '12:00',
            description: 'Splicing kabel fiber optik 4 core di ODP wilayah Sendang Mulyo bersama teknisi senior.',
            competencyResult: 'Mampu mengoperasikan fusion splicer dengan redaman < 0,04 dB.',
            obstacle: 'Angin kencang saat membuka closure tiang.',
            followUpPlan: 'Menggunakan tenda pelindung angin saat penyambungan lapangan.',
          },
          {
            id: 'act_seed_2',
            startTime: '13:00',
            endTime: '16:00',
            description: 'Pengukuran redaman optik menggunakan OPM pada 6 titik pelanggan baru.',
            competencyResult: 'Memahami standar redaman terima ONT (-15 s.d. -24 dBm).',
          },
        ],
        status: 'Disetujui',
        mentorComment: 'Dokumentasi teknis sangat baik dan sesuai capaian kompetensi TKJ.',
        history: [
          {
            fromStatus: null,
            toStatus: 'Dikirim',
            comment: 'Mengirim jurnal ke guru pembimbing',
            actorUid: 'siswa_1',
            actorName: 'Ahmad Fauzi',
            timestamp: `${threeDaysAgo}T09:30:00.000Z`,
          },
          {
            fromStatus: 'Dikirim',
            toStatus: 'Disetujui',
            comment: 'Dokumentasi teknis sangat baik dan sesuai capaian kompetensi TKJ.',
            actorUid: 'guru_nur_ahmad',
            actorName: 'NUR AHMAD SOLEH, S.Kom',
            timestamp: `${threeDaysAgo}T11:15:00.000Z`,
          },
        ],
        createdAt: `${threeDaysAgo}T09:00:00.000Z`,
        updatedAt: `${threeDaysAgo}T11:15:00.000Z`,
      },
      {
        id: j2Id,
        placementId: 'plc_siswa1',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_1',
        classId: 'cls_xii_tkj_1',
        siteId: 'site_1',
        mentorUid: 'guru_nur_ahmad',
        date: twoDaysAgo,
        entryType: 'Berkegiatan',
        activities: [
          {
            id: 'act_seed_3',
            startTime: '08:30',
            endTime: '15:00',
            description: 'Setting ONT ZTE F609 mode PPPoE dan uji kecepatan pelanggan.',
            competencyResult: 'Mampu mengonfigurasi WAN PPPoE dan SSID pelanggan.',
          },
        ],
        status: 'Perlu Revisi',
        mentorComment: 'Mohon lengkapi kendala lapangan dan rencana tindak lanjut pada kegiatan konfigurasi ONT.',
        history: [
          {
            fromStatus: null,
            toStatus: 'Dikirim',
            comment: 'Mengirim jurnal ke guru pembimbing',
            actorUid: 'siswa_1',
            actorName: 'Ahmad Fauzi',
            timestamp: `${twoDaysAgo}T09:00:00.000Z`,
          },
          {
            fromStatus: 'Dikirim',
            toStatus: 'Perlu Revisi',
            comment: 'Mohon lengkapi kendala lapangan dan rencana tindak lanjut pada kegiatan konfigurasi ONT.',
            actorUid: 'guru_nur_ahmad',
            actorName: 'NUR AHMAD SOLEH, S.Kom',
            timestamp: `${twoDaysAgo}T13:10:00.000Z`,
          },
        ],
        createdAt: `${twoDaysAgo}T08:40:00.000Z`,
        updatedAt: `${twoDaysAgo}T13:10:00.000Z`,
      },
      {
        id: j3Id,
        placementId: 'plc_siswa1',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_1',
        classId: 'cls_xii_tkj_1',
        siteId: 'site_1',
        mentorUid: 'guru_nur_ahmad',
        date: yesterday,
        entryType: 'Berkegiatan',
        activities: [
          {
            id: 'act_seed_4',
            startTime: '08:00',
            endTime: '15:30',
            description: 'Monitoring log OLT di ruang NOC dan pengecekan tiket gangguan pelanggan.',
            competencyResult: 'Mampu membaca status LOS/DyingGasp pada OLT Huawei.',
            obstacle: 'Terdapat 2 pelanggan dengan redaman -29 dBm.',
            followUpPlan: 'Dijadwalkan kunjungan teknisi esok hari.',
          },
        ],
        status: 'Dikirim',
        history: [
          {
            fromStatus: null,
            toStatus: 'Dikirim',
            comment: 'Mengirim jurnal ke guru pembimbing',
            actorUid: 'siswa_1',
            actorName: 'Ahmad Fauzi',
            timestamp: `${yesterday}T09:45:00.000Z`,
          },
        ],
        createdAt: `${yesterday}T09:15:00.000Z`,
        updatedAt: `${yesterday}T09:45:00.000Z`,
      },
      {
        id: j4Id,
        placementId: 'plc_siswa2',
        periodId: 'per_2026_g1',
        studentUid: 'siswa_2',
        classId: 'cls_xii_tkj_1',
        siteId: 'site_2',
        mentorUid: 'guru_nur_ahmad',
        date: yesterday,
        entryType: 'Berkegiatan',
        activities: [
          {
            id: 'act_seed_5',
            startTime: '08:00',
            endTime: '14:30',
            description: 'Pemasangan 4 kamera CCTV IP PoE dan konfigurasi NVR Hikvision.',
            competencyResult: 'Mampu melakukan crimping RJ45 PoE dan penjadwalan rekaman NVR.',
          },
        ],
        status: 'Dikirim',
        history: [
          {
            fromStatus: null,
            toStatus: 'Dikirim',
            comment: 'Mengirim jurnal ke guru pembimbing',
            actorUid: 'siswa_2',
            actorName: 'Rina Marlina',
            timestamp: `${yesterday}T08:45:00.000Z`,
          },
        ],
        createdAt: `${yesterday}T08:30:00.000Z`,
        updatedAt: `${yesterday}T08:45:00.000Z`,
      },
    ],
    auditLogs: [
      {
        id: 'aud_seed_1',
        entityType: 'session',
        entityId: sessionCancelledId,
        action: 'Pembatalan Sesi KBM',
        previousStatus: 'Terjadwal',
        newStatus: 'Batal',
        reason: 'Kunjungan monitoring industri oleh tim Pokja PKL',
        actorUid: 'admin_1',
        actorName: 'Drs. H. Ahmad Munir',
        createdAt: y2StartIso,
      },
    ],
  };
}
