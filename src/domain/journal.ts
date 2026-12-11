import type {
  AuditLog,
  JournalActivity,
  JournalEntryType,
  JournalStatus,
  PklJournal,
  PklPlacement,
  UserProfile,
} from '../types/lms';
import { enumerateDatesBetween, getJakartaDayOfWeek } from './time';

export interface JournalProgressSummary {
  elapsedWorkingDays: number;
  approvedWorkingDays: number;
  percentage: number | null; // null jika pembagi nol
  counts: Record<JournalStatus | 'Belum Diisi', number>;
}

export function makeJournalId(placementId: string, date: string): string {
  return `${placementId}_${date}`;
}

export function isPlacementWorkingDay(placement: PklPlacement, date: string): boolean {
  if (date < placement.startDate || date > placement.endDate) return false;
  if (placement.holidays.includes(date)) return false;
  const dow = getJakartaDayOfWeek(date);
  return placement.workingDays.includes(dow);
}

export function validateJournalDate(
  placement: PklPlacement,
  date: string,
  todayJakarta: string
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return 'Format tanggal jurnal tidak valid.';
  }
  if (date < placement.startDate || date > placement.endDate) {
    return `Tanggal jurnal harus berada dalam masa penempatan (${placement.startDate} s.d. ${placement.endDate}).`;
  }
  if (date > todayJakarta) {
    return 'Tanggal jurnal tidak boleh melewati hari ini.';
  }
  return null;
}

export function validateJournalContent(params: {
  entryType: JournalEntryType;
  activities: JournalActivity[];
  absenceReason?: string;
}): string | null {
  const { entryType, activities, absenceReason } = params;

  if (entryType === 'Izin' || entryType === 'Sakit') {
    if (!absenceReason || absenceReason.trim().length < 5) {
      return `Untuk status ${entryType}, keterangan singkat wajib diisi (minimal 5 karakter).`;
    }
    return null;
  }

  if (!activities.length) {
    return 'Tambahkan minimal satu kegiatan PKL sebelum menyimpan atau mengirim jurnal.';
  }

  for (let i = 0; i < activities.length; i += 1) {
    const act = activities[i];
    if (!act.startTime || !act.endTime) {
      return `Kegiatan #${i + 1}: jam mulai dan jam selesai wajib diisi.`;
    }
    if (act.endTime <= act.startTime) {
      return `Kegiatan #${i + 1}: jam selesai harus lebih besar dari jam mulai.`;
    }
    if (!act.description || act.description.trim().length < 5) {
      return `Kegiatan #${i + 1}: uraian kegiatan wajib diisi (minimal 5 karakter).`;
    }
    if (!act.competencyResult || act.competencyResult.trim().length < 3) {
      return `Kegiatan #${i + 1}: hasil atau kompetensi yang dicapai wajib diisi.`;
    }
  }

  return null;
}

export function canStudentEditJournal(status: JournalStatus): boolean {
  return status === 'Draf' || status === 'Perlu Revisi';
}

export function saveOrSubmitStudentJournal(params: {
  existing?: PklJournal;
  placement: PklPlacement;
  student: UserProfile;
  date: string;
  todayJakarta: string;
  entryType: JournalEntryType;
  activities: JournalActivity[];
  absenceReason?: string;
  targetStatus: 'Draf' | 'Dikirim';
  nowIso: string;
}): { ok: true; journal: PklJournal } | { ok: false; error: string } {
  const {
    existing,
    placement,
    student,
    date,
    todayJakarta,
    entryType,
    activities,
    absenceReason,
    targetStatus,
    nowIso,
  } = params;

  if (placement.studentUid !== student.uid) {
    return { ok: false, error: 'Penempatan PKL ini tidak terdaftar atas akun Anda.' };
  }

  const dateError = validateJournalDate(placement, date, todayJakarta);
  if (dateError) return { ok: false, error: dateError };

  if (existing && !canStudentEditJournal(existing.status)) {
    return {
      ok: false,
      error: `Jurnal berstatus "${existing.status}" sudah dikunci dan tidak dapat diedit oleh siswa.`,
    };
  }

  // Untuk Kirim ke Pembimbing, semua validasi isi wajib lolos; untuk Draf, tetap validasi dasar jika Berkegiatan/Izin/Sakit
  if (targetStatus === 'Dikirim') {
    const contentError = validateJournalContent({ entryType, activities, absenceReason });
    if (contentError) return { ok: false, error: contentError };
  }

  const id = makeJournalId(placement.id, date);
  const fromStatus = existing?.status ?? null;
  const history = [
    ...(existing?.history ?? []),
    {
      fromStatus,
      toStatus: targetStatus,
      comment:
        targetStatus === 'Dikirim'
          ? fromStatus === 'Perlu Revisi'
            ? 'Mengirim ulang jurnal setelah revisi'
            : 'Mengirim jurnal ke guru pembimbing'
          : 'Menyimpan draf jurnal',
      actorUid: student.uid,
      actorName: student.name,
      timestamp: nowIso,
    },
  ];

  const journal: PklJournal = {
    id,
    placementId: placement.id,
    periodId: placement.periodId,
    studentUid: student.uid,
    classId: placement.classId,
    siteId: placement.siteId,
    mentorUid: placement.mentorUid,
    date,
    entryType,
    activities: entryType === 'Berkegiatan' ? activities : [],
    absenceReason: entryType === 'Berkegiatan' ? undefined : absenceReason?.trim(),
    status: targetStatus,
    mentorComment: targetStatus === 'Dikirim' ? existing?.mentorComment : existing?.mentorComment,
    history,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  return { ok: true, journal };
}

export function reviewJournalByMentor(params: {
  journal: PklJournal;
  mentor: UserProfile;
  decision: 'Disetujui' | 'Perlu Revisi';
  comment: string;
  nowIso: string;
}): { ok: true; journal: PklJournal } | { ok: false; error: string } {
  const { journal, mentor, decision, comment, nowIso } = params;

  if (mentor.role !== 'teacher' || !mentor.isPembimbing || journal.mentorUid !== mentor.uid) {
    return { ok: false, error: 'Anda bukan guru pembimbing PKL untuk siswa ini.' };
  }
  if (journal.status !== 'Dikirim') {
    return { ok: false, error: 'Hanya jurnal berstatus "Dikirim" yang dapat ditinjau.' };
  }
  const cleanComment = comment.trim();
  if (decision === 'Perlu Revisi' && cleanComment.length < 3) {
    return { ok: false, error: 'Komentar wajib diisi saat meminta revisi jurnal.' };
  }

  return {
    ok: true,
    journal: {
      ...journal,
      status: decision,
      mentorComment: cleanComment || (decision === 'Disetujui' ? 'Jurnal disetujui pembimbing.' : undefined),
      history: [
        ...journal.history,
        {
          fromStatus: journal.status,
          toStatus: decision,
          comment: cleanComment || 'Disetujui oleh pembimbing PKL',
          actorUid: mentor.uid,
          actorName: mentor.name,
          timestamp: nowIso,
        },
      ],
      updatedAt: nowIso,
    },
  };
}

export function reopenApprovedJournalByAdmin(params: {
  journal: PklJournal;
  admin: UserProfile;
  reason: string;
  nowIso: string;
}): { ok: true; journal: PklJournal; auditLog: AuditLog } | { ok: false; error: string } {
  const { journal, admin, reason, nowIso } = params;

  if (admin.role !== 'admin' || !admin.active) {
    return { ok: false, error: 'Hanya Admin sekolah aktif yang dapat membuka kembali jurnal Disetujui.' };
  }
  if (journal.status !== 'Disetujui') {
    return { ok: false, error: 'Hanya jurnal berstatus "Disetujui" yang perlu dibuka kembali.' };
  }
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    return { ok: false, error: 'Alasan pembukaan kembali jurnal wajib diisi.' };
  }

  const updatedJournal: PklJournal = {
    ...journal,
    status: 'Perlu Revisi',
    mentorComment: `[Dibuka kembali oleh Admin] ${cleanReason}`,
    history: [
      ...journal.history,
      {
        fromStatus: 'Disetujui',
        toStatus: 'Perlu Revisi',
        comment: `Dibuka kembali oleh Admin: ${cleanReason}`,
        actorUid: admin.uid,
        actorName: admin.name,
        timestamp: nowIso,
      },
    ],
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: `aud_j_${Date.parse(nowIso)}_${Math.random().toString(36).slice(2, 7)}`,
    entityType: 'journal',
    entityId: journal.id,
    action: 'Buka Kembali Jurnal Disetujui',
    previousStatus: 'Disetujui',
    newStatus: 'Perlu Revisi',
    reason: cleanReason,
    actorUid: admin.uid,
    actorName: admin.name,
    createdAt: nowIso,
  };

  return { ok: true, journal: updatedJournal, auditLog };
}

/**
 * Menghitung progres jurnal PKL:
 * jumlah hari kerja yang jurnalnya disetujui / jumlah hari kerja yang sudah berlalu (<= hari ini).
 */
export function calculateJournalProgress(params: {
  placement: PklPlacement;
  journals: PklJournal[];
  todayJakarta: string;
}): JournalProgressSummary {
  const { placement, journals, todayJakarta } = params;
  const effectiveEnd = todayJakarta < placement.endDate ? todayJakarta : placement.endDate;

  const counts: Record<JournalStatus | 'Belum Diisi', number> = {
    Draf: 0,
    Dikirim: 0,
    'Perlu Revisi': 0,
    Disetujui: 0,
    'Belum Diisi': 0,
  };

  if (effectiveEnd < placement.startDate) {
    return { elapsedWorkingDays: 0, approvedWorkingDays: 0, percentage: null, counts };
  }

  const journalByDate = new Map<string, PklJournal>();
  for (const j of journals) {
    if (j.placementId === placement.id) {
      journalByDate.set(j.date, j);
    }
  }

  const allDates = enumerateDatesBetween(placement.startDate, effectiveEnd);
  let elapsedWorkingDays = 0;
  let approvedWorkingDays = 0;

  for (const d of allDates) {
    if (!isPlacementWorkingDay(placement, d)) continue;
    elapsedWorkingDays += 1;
    const entry = journalByDate.get(d);
    if (!entry) {
      counts['Belum Diisi'] += 1;
    } else {
      counts[entry.status] += 1;
      if (entry.status === 'Disetujui') {
        approvedWorkingDays += 1;
      }
    }
  }

  const percentage =
    elapsedWorkingDays === 0
      ? null
      : Math.round((approvedWorkingDays / elapsedWorkingDays) * 1000) / 10;

  return {
    elapsedWorkingDays,
    approvedWorkingDays,
    percentage,
    counts,
  };
}
