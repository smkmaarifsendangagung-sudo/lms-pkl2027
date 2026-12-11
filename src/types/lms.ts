export type UserRole = 'admin' | 'teacher' | 'student';

export type SessionStatus = 'Terjadwal' | 'Berlangsung' | 'Difinalisasi' | 'Batal';

export type AttendanceStatus = 'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Alpa';

export type DisplayAttendanceStatus = AttendanceStatus | 'Belum Absen';

export type PublishStatus = 'Draf' | 'Terbit';

export type SubmissionStatus = 'Belum Dikumpulkan' | 'Dikumpulkan' | 'Terlambat' | 'Sudah Dinilai';

export type JournalEntryType = 'Berkegiatan' | 'Izin' | 'Sakit';

export type JournalStatus = 'Draf' | 'Dikirim' | 'Perlu Revisi' | 'Disetujui';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  isPengampu?: boolean;
  isPembimbing?: boolean;
  nisOrNip?: string;
  departmentId?: string;
  classId?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  grade: string;
  departmentId: string;
  homeroomTeacherUid?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  departmentId?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PklPeriod {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  lessonDurationMinutes: number;
  openBeforeMinutes: number;
  lateAfterMinutes: number;
  closeAfterMinutes: number;
  holidays: string[]; // YYYY-MM-DD[]
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  studentUid: string;
  classId: string;
  periodId: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeachingAssignment {
  id: string;
  teacherUid: string;
  classId: string;
  subjectId: string;
  periodId: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleTemplate {
  id: string;
  periodId: string;
  classId: string;
  subjectId: string;
  teacherUid: string;
  dayOfWeek: number; // 1 = Senin ... 7 = Minggu
  periodNo: number;  // 1..12
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LessonSession {
  id: string; // YYYY-MM-DD_{classId}_j{periodNo}
  periodId: string;
  date: string;
  classId: string;
  subjectId: string;
  periodNo: number;
  teacherUid: string;
  substituteTeacherUid?: string;
  startTime: string;
  endTime: string;
  openAt: string;  // ISO timestamp (UTC representing Asia/Jakarta instant)
  lateAt: string;  // ISO timestamp
  closeAt: string; // ISO timestamp
  status: SessionStatus;
  requiredParticipantUids: string[];
  cancelReason?: string;
  finalizedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  uid: string;
  sessionId: string;
  participantRole: 'teacher' | 'student';
  status: AttendanceStatus;
  note?: string;
  recordedByUid: string;
  recordedAt: string;
  updatedAt: string;
}

export interface Material {
  id: string;
  periodId: string;
  classId: string;
  subjectId: string;
  teacherUid: string;
  title: string;
  body: string;
  linkUrl?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  status: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Assignment {
  id: string;
  periodId: string;
  classId: string;
  subjectId: string;
  teacherUid: string;
  title: string;
  instructions: string;
  attachmentName?: string;
  attachmentUrl?: string;
  dueAt: string;
  maxScore: number;
  allowLate: boolean;
  status: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Submission {
  id: string; // {assignmentId}_{studentUid}
  assignmentId: string;
  classId: string;
  subjectId: string;
  teacherUid: string;
  studentUid: string;
  answerText?: string;
  linkUrl?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  receiptCode: string;
  status: Exclude<SubmissionStatus, 'Belum Dikumpulkan'>;
  score?: number;
  feedback?: string;
  submittedAt: string;
  gradedAt?: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  classId: string;
  subjectId?: string;
  authorUid: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface PklSite {
  id: string;
  name: string;
  address: string;
  contactName?: string;
  contactPhone?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PklPlacement {
  id: string;
  periodId: string;
  studentUid: string;
  classId: string;
  siteId: string;
  unitKerja: string;
  mentorUid: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  workingDays: number[]; // e.g. [1,2,3,4,5,6] (1=Senin .. 7=Minggu)
  holidays: string[];    // YYYY-MM-DD[]
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JournalActivity {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  description: string;
  competencyResult: string;
  obstacle?: string;
  followUpPlan?: string;
  evidenceName?: string;
  evidenceUrl?: string;
}

export interface JournalHistoryEntry {
  fromStatus: JournalStatus | null;
  toStatus: JournalStatus;
  comment?: string;
  actorUid: string;
  actorName: string;
  timestamp: string;
}

export interface PklJournal {
  id: string; // {placementId}_{date}
  placementId: string;
  periodId: string;
  studentUid: string;
  classId: string;
  siteId: string;
  mentorUid: string;
  date: string; // YYYY-MM-DD
  entryType: JournalEntryType;
  activities: JournalActivity[];
  absenceReason?: string;
  status: JournalStatus;
  mentorComment?: string;
  history: JournalHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  entityType: 'attendance' | 'journal' | 'session' | 'user';
  entityId: string;
  action: string;
  previousStatus?: string;
  newStatus?: string;
  reason: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export interface LmsDataset {
  users: UserProfile[];
  departments: Department[];
  classes: ClassRoom[];
  subjects: Subject[];
  pklPeriods: PklPeriod[];
  enrollments: Enrollment[];
  teachingAssignments: TeachingAssignment[];
  scheduleTemplates: ScheduleTemplate[];
  lessonSessions: LessonSession[];
  attendance: Record<string, Record<string, AttendanceRecord>>; // sessionId -> uid -> record
  materials: Material[];
  assignments: Assignment[];
  submissions: Submission[];
  announcements: Announcement[];
  pklSites: PklSite[];
  pklPlacements: PklPlacement[];
  pklJournals: PklJournal[];
  auditLogs: AuditLog[];
}
