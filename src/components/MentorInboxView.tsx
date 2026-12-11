import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Unlock } from 'lucide-react';
import { calculateJournalProgress } from '../domain/journal';
import { formatDateId, formatIsoDateTimeJakarta, toJakartaDateString } from '../domain/time';
import { useLms } from '../services/lmsStore';
import type { JournalStatus } from '../types/lms';
import { EmptyState, SectionHeader, StatusText } from './StatusText';

export function MentorInboxView() {
  const { currentUser, dataset, getNowMs, reviewJournal, reopenJournal } = useLms();
  const [statusFilter, setStatusFilter] = useState<'Dikirim' | 'Perlu Revisi' | 'Disetujui' | 'all'>('Dikirim');
  const [commentByJournal, setCommentByJournal] = useState<Record<string, string>>({});
  const [reopenReasonByJournal, setReopenReasonByJournal] = useState<Record<string, string>>({});
  const [errorByJournal, setErrorByJournal] = useState<Record<string, string>>({});

  if (!currentUser) return null;

  const today = toJakartaDateString(getNowMs());
  const usersByUid = Object.fromEntries(dataset.users.map((u) => [u.uid, u]));
  const classesById = Object.fromEntries(dataset.classes.map((c) => [c.id, c]));
  const sitesById = Object.fromEntries(dataset.pklSites.map((s) => [s.id, s]));

  const mentoredPlacements = useMemo(() => {
    return dataset.pklPlacements.filter((p) => {
      if (!p.active) return false;
      if (currentUser.role === 'admin') return true;
      return p.mentorUid === currentUser.uid;
    });
  }, [dataset.pklPlacements, currentUser]);

  const visibleJournals = useMemo(() => {
    return dataset.pklJournals
      .filter((j) => {
        if (currentUser.role !== 'admin' && j.mentorUid !== currentUser.uid) return false;
        if (statusFilter !== 'all' && j.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [dataset.pklJournals, currentUser, statusFilter]);

  const handleDecision = async (journalId: string, decision: 'Disetujui' | 'Perlu Revisi') => {
    setErrorByJournal((prev) => ({ ...prev, [journalId]: '' }));
    const comment = commentByJournal[journalId] ?? '';
    const res = await reviewJournal({ journalId, decision, comment });
    if (!res.ok) {
      setErrorByJournal((prev) => ({ ...prev, [journalId]: res.message }));
      return;
    }
    setCommentByJournal((prev) => ({ ...prev, [journalId]: '' }));
  };

  const handleReopen = async (journalId: string) => {
    setErrorByJournal((prev) => ({ ...prev, [journalId]: '' }));
    const reason = reopenReasonByJournal[journalId] ?? '';
    const res = await reopenJournal({ journalId, reason });
    if (!res.ok) {
      setErrorByJournal((prev) => ({ ...prev, [journalId]: res.message }));
      return;
    }
    setReopenReasonByJournal((prev) => ({ ...prev, [journalId]: '' }));
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={currentUser.role === 'admin' ? 'Pemantauan & Pengawasan Jurnal PKL' : 'Inbox Pembimbing PKL'}
        subtitle="Periksa jurnal harian siswa bimbingan, berikan komentar revisi bila diperlukan, atau setujui jurnal yang telah sesuai."
      />

      {/* Ringkasan Siswa Bimbingan */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#241912]">
          Siswa Bimbingan Aktif ({mentoredPlacements.length})
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {mentoredPlacements.map((plc) => {
            const student = usersByUid[plc.studentUid];
            const site = sitesById[plc.siteId];
            const stuJournals = dataset.pklJournals.filter((j) => j.placementId === plc.id);
            const prog = calculateJournalProgress({ placement: plc, journals: stuJournals, todayJakarta: today });
            return (
              <div key={plc.id} className="bg-white border border-[#E7E1D8] rounded-xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#241912]">{student?.name ?? plc.studentUid}</p>
                    <p className="text-xs text-[#6B5B4E]">
                      {classesById[plc.classId]?.name} · {site?.name}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#1B3A5C]">
                    {prog.percentage === null ? '—' : `${prog.percentage}%`}
                  </span>
                </div>
                <p className="text-[11px] text-[#8A796B] font-mono tabular-nums">
                  Disetujui {prog.counts.Disetujui} · Menunggu {prog.counts.Dikirim} · Revisi {prog.counts['Perlu Revisi']} · Belum Diisi {prog.counts['Belum Diisi']}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter Status Inbox */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE8] rounded-lg">
        {(
          [
            { id: 'Dikirim', label: 'Menunggu Tinjauan' },
            { id: 'Perlu Revisi', label: 'Perlu Revisi' },
            { id: 'Disetujui', label: 'Disetujui' },
            { id: 'all', label: 'Semua Status' },
          ] as Array<{ id: 'Dikirim' | 'Perlu Revisi' | 'Disetujui' | 'all'; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors min-h-[38px] ${
              statusFilter === tab.id ? 'bg-white text-[#241912] shadow-xs font-semibold' : 'text-[#6B5B4E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Jurnal untuk Ditinjau */}
      {visibleJournals.length === 0 ? (
        <EmptyState
          title="Tidak ada jurnal pada kategori ini"
          description="Semua jurnal yang sesuai filter status telah diproses atau belum dikirim oleh siswa."
        />
      ) : (
        <div className="space-y-4">
          {visibleJournals.map((j) => {
            const student = usersByUid[j.studentUid];
            const site = sitesById[j.siteId];
            const mentor = usersByUid[j.mentorUid];
            const canMentorAct =
              currentUser.role === 'teacher' &&
              Boolean(currentUser.isPembimbing) &&
              j.mentorUid === currentUser.uid &&
              j.status === 'Dikirim';
            const canAdminReopen = currentUser.role === 'admin' && j.status === 'Disetujui';

            return (
              <article key={j.id} className="bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#9A7420] font-semibold">
                      {formatDateId(j.date, true)} · {j.entryType}
                    </p>
                    <h3 className="text-base font-bold text-[#241912] mt-0.5">
                      {student?.name ?? j.studentUid} ({classesById[j.classId]?.name})
                    </h3>
                    <p className="text-xs text-[#6B5B4E]">
                      {site?.name} · Pembimbing: {mentor?.name}
                    </p>
                  </div>
                  <StatusText label={j.status as JournalStatus} />
                </div>

                {/* Isi Kegiatan / Keterangan Izin-Sakit */}
                {j.entryType === 'Berkegiatan' ? (
                  <div className="space-y-2.5">
                    {j.activities.map((act, idx) => (
                      <div key={act.id ?? idx} className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#F3EFE8] text-sm space-y-1">
                        <p className="text-xs font-mono font-semibold text-[#1B3A5C]">
                          {act.startTime}–{act.endTime} WIB
                        </p>
                        <p className="text-[#241912] font-medium">{act.description}</p>
                        <p className="text-xs text-[#57493F]">
                          <strong>Hasil / Kompetensi:</strong> {act.competencyResult}
                        </p>
                        {act.obstacle ? (
                          <p className="text-xs text-[#6B5B4E]">
                            <strong>Kendala:</strong> {act.obstacle}
                          </p>
                        ) : null}
                        {act.followUpPlan ? (
                          <p className="text-xs text-[#6B5B4E]">
                            <strong>Tindak Lanjut:</strong> {act.followUpPlan}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#3B2E26] bg-[#FAF8F5] p-3.5 rounded-lg">
                    <strong>Keterangan {j.entryType}:</strong> {j.absenceReason}
                  </p>
                )}

                {j.mentorComment ? (
                  <p className="text-xs text-[#57493F]">
                    <strong>Catatan Pembimbing Terakhir:</strong> {j.mentorComment}
                  </p>
                ) : null}

                {errorByJournal[j.id] ? (
                  <div role="alert" className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                    {errorByJournal[j.id]}
                  </div>
                ) : null}

                {/* Aksi Guru Pembimbing */}
                {canMentorAct && (
                  <div className="pt-4 border-t border-[#F3EFE8] space-y-3">
                    <div>
                      <label htmlFor={`cmt-${j.id}`} className="block text-xs font-medium text-[#57493F] mb-1">
                        Komentar Pemeriksaan (Wajib diisi jika meminta revisi)
                      </label>
                      <input
                        id={`cmt-${j.id}`}
                        type="text"
                        value={commentByJournal[j.id] ?? ''}
                        onChange={(e) =>
                          setCommentByJournal((prev) => ({ ...prev, [j.id]: e.target.value }))
                        }
                        placeholder="Tulis catatan persetujuan atau poin yang perlu diperbaiki siswa..."
                        className="w-full px-3.5 py-2 rounded-lg border border-[#D8CEC0] text-sm min-h-[42px]"
                      />
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecision(j.id, 'Perlu Revisi')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#B45309] text-[#B45309] text-xs font-semibold hover:bg-[#FFFBEB] min-h-[42px]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Minta Revisi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(j.id, 'Disetujui')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] min-h-[42px]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Setujui Jurnal
                      </button>
                    </div>
                  </div>
                )}

                {/* Aksi Admin: Buka Kembali Jurnal Disetujui */}
                {canAdminReopen && (
                  <div className="pt-4 border-t border-[#F3EFE8] flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      aria-label={`Alasan membuka kembali jurnal ${student?.name ?? j.studentUid}`}
                      value={reopenReasonByJournal[j.id] ?? ''}
                      onChange={(e) =>
                        setReopenReasonByJournal((prev) => ({ ...prev, [j.id]: e.target.value }))
                      }
                      placeholder="Alasan membuka kembali jurnal Disetujui (tercatat di audit log)..."
                      className="flex-1 px-3 py-2 rounded-lg border border-[#D8CEC0] text-xs min-h-[42px]"
                    />
                    <button
                      type="button"
                      onClick={() => handleReopen(j.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2C1D14] text-white text-xs font-semibold hover:bg-[#3B261B] min-h-[42px] whitespace-nowrap"
                    >
                      <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      Buka Kembali Jurnal
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-[#8A796B] font-mono tabular-nums">
                  Diperbarui: {formatIsoDateTimeJakarta(j.updatedAt)} · ID: {j.id}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
