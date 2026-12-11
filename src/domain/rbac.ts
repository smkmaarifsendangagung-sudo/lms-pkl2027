import type {
  Assignment,
  LessonSession,
  PklJournal,
  Submission,
  UserProfile,
} from '../types/lms';
import { isEffectiveSessionTeacher } from './attendance';

export type NavTabId =
  | 'beranda'
  | 'absensi'
  | 'kbm'
  | 'jurnal'
  | 'pembimbing'
  | 'admin'
  | 'laporan';

export function canReadSubmission(user: UserProfile, submission: Submission): boolean {
  if (!user.active) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'student') return submission.studentUid === user.uid;
  if (user.role === 'teacher' && user.isPengampu) return submission.teacherUid === user.uid;
  return false;
}

export function canGradeSubmission(user: UserProfile, assignment: Assignment): boolean {
  if (!user.active) return false;
  if (user.role === 'admin') return true;
  return user.role === 'teacher' && Boolean(user.isPengampu) && assignment.teacherUid === user.uid;
}

export function canReadJournal(user: UserProfile, journal: PklJournal): boolean {
  if (!user.active) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'student') return journal.studentUid === user.uid;
  if (user.role === 'teacher' && user.isPembimbing) return journal.mentorUid === user.uid;
  return false;
}

export function canReviewJournal(user: UserProfile, journal: PklJournal): boolean {
  if (!user.active) return false;
  return user.role === 'teacher' && Boolean(user.isPembimbing) && journal.mentorUid === user.uid;
}

export function canManageSessionAttendance(user: UserProfile, session: LessonSession): boolean {
  if (!user.active) return false;
  if (user.role === 'admin') return true;
  return user.role === 'teacher' && Boolean(user.isPengampu) && isEffectiveSessionTeacher(session, user.uid);
}

export function getAllowedNavTabs(user: UserProfile): NavTabId[] {
  if (user.role === 'admin') {
    return ['beranda', 'absensi', 'kbm', 'pembimbing', 'admin', 'laporan'];
  }
  if (user.role === 'teacher') {
    const tabs: NavTabId[] = ['beranda'];
    if (user.isPengampu) {
      tabs.push('absensi', 'kbm');
    }
    if (user.isPembimbing) {
      tabs.push('pembimbing');
    }
    tabs.push('laporan');
    return tabs;
  }
  return ['beranda', 'absensi', 'kbm', 'jurnal'];
}

export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
