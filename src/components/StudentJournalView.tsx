import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  History,
  Lock,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import {
  calculateJournalProgress,
  canStudentEditJournal,
  isPlacementWorkingDay,
} from '../domain/journal';
import {
  enumerateDatesBetween,
  formatDateId,
  formatIsoDateTimeJakarta,
  shiftDateString,
  toJakartaDateString,
} from '../domain/time';
import { useLms } from '../services/lmsStore';
import type { JournalActivity, JournalEntryType } from '../types/lms';
import { EmptyState, SectionHeader, StatusText } from './StatusText';

function emptyActivity(): JournalActivity {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    startTime: '08:00',
    endTime: '12:00',
    description: '',
    competencyResult: '',
    obstacle: '',
    followUpPlan: '',
  };
}

export function StudentJournalView({ initialDate }: { initialDate?: string }) {
  const { currentUser, dataset, getNowMs, saveStudentJournal } = useLms();
  const today = toJakartaDateString(getNowMs());

  const placement = useMemo(
    () =>
      dataset.pklPlacements.find(
        (p) => p.studentUid === currentUser?.uid && p.active
      ) ?? null,
    [dataset.pklPlacements, currentUser?.uid]
  );

  const [selectedDate, setSelectedDate] = useState(initialDate ?? today);
  const [entryType, setEntryType] = useState<JournalEntryType>('Berkegiatan');
  const [activities, setActivities] = useState<JournalActivity[]>([emptyActivity()]);
  const [absenceReason, setAbsenceReason] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const myJournals = useMemo(
    () =>
      dataset.pklJournals.filter(
        (j) => j.studentUid === currentUser?.uid && (!placement || j.placementId === placement.id)
      ),
    [dataset.pklJournals, currentUser?.uid, placement]
  );

  const journalByDate = useMemo(
    () => Object.fromEntries(myJournals.map((j) => [j.date, j])),
    [myJournals]
  );

  const activeJournal = journalByDate[selectedDate] ?? null;
  const isLocked = activeJournal ? !canStudentEditJournal(activeJournal.status) : false;

  // Muat entri saat tanggal berganti
  useEffect(() => {
    setFormError('');
    setEvidenceFile(null);
    if (activeJournal) {
      setEntryType(activeJournal.entryType);
      setActivities(
        activeJournal.activities.length > 0 ? activeJournal.activities : [emptyActivity()]
      );
      setAbsenceReason(activeJournal.absenceReason ?? '');
    } else {
      setEntryType('Berkegiatan');
      setActivities([emptyActivity()]);
      setAbsenceReason('');
    }
  }, [selectedDate, activeJournal?.id, activeJournal?.updatedAt]);

  if (!currentUser) return null;

  if (!placement) {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Jurnal PKL Harian"
          subtitle="Pencatatan kegiatan harian selama masa Praktik Kerja Lapangan."
        />
        <EmptyState
          title="Penempatan PKL belum diatur"
          description="Admin sekolah belum mendaftarkan lokasi PKL dan guru pembimbing untuk akun Anda. Hubungi Pokja PKL."
        />
      </div>
    );
  }

  const site = dataset.pklSites.find((s) => s.id === placement.siteId);
  const mentor = dataset.users.find((u) => u.uid === placement.mentorUid);
  const classroom = dataset.classes.find((c) => c.id === placement.classId);
  const progress = calculateJournalProgress({ placement, journals: myJournals, todayJakarta: today });

  // Tampilkan 14 hari kalender terakhir hingga hari ini dalam masa penempatan
  const calStart =
    shiftDateString(today, -13) > placement.startDate
      ? shiftDateString(today, -13)
      : placement.startDate;
  const calEnd = today < placement.endDate ? today : placement.endDate;
  const calendarDates = enumerateDatesBetween(calStart, calEnd).reverse();

  const updateActivity = (idx: number, patch: Partial<JournalActivity>) => {
    setActivities((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleSave = async (targetStatus: 'Draf' | 'Dikirim') => {
    setFormError('');
    setSaving(true);
    const res = await saveStudentJournal({
      placementId: placement.id,
      date: selectedDate,
      entryType,
      activities,
      absenceReason,
      targetStatus,
      evidenceFile,
    });
    setSaving(false);
    if (!res.ok) {
      // Pertahankan seluruh input formulir saat gagal simpan!
      setFormError(res.message);
    } else {
      setEvidenceFile(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Jurnal PKL Harian"
        subtitle="Catat kegiatan kerja harian, kirim ke guru pembimbing, dan pantau kalender kelengkapan jurnal selama masa PKL."
      />

      {/* Identitas Penempatan Terisi Otomatis */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <p className="text-[#8A796B]">Siswa &amp; Kelas</p>
          <p className="font-semibold text-[#241912] mt-0.5">
            {currentUser.name} · {classroom?.name}
          </p>
        </div>
        <div>
          <p className="text-[#8A796B]">Tempat PKL &amp; Unit Kerja</p>
          <p className="font-semibold text-[#241912] mt-0.5">{site?.name ?? placement.siteId}</p>
          <p className="text-[#6B5B4E]">{placement.unitKerja}</p>
        </div>
        <div>
          <p className="text-[#8A796B]">Guru Pembimbing</p>
          <p className="font-semibold text-[#241912] mt-0.5">{mentor?.name ?? placement.mentorUid}</p>
          <p className="text-[#6B5B4E] font-mono">
            {placement.startDate} s.d. {placement.endDate}
          </p>
        </div>
        <div>
          <p className="text-[#8A796B]">Progres Jurnal Disetujui</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#1B3A5C] mt-0.5">
            {progress.percentage === null ? '—' : `${progress.percentage}%`}
          </p>
          <p className="text-[#6B5B4E] font-mono tabular-nums">
            {progress.approvedWorkingDays}/{progress.elapsedWorkingDays} hari kerja berlalu
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Kalender Jurnal */}
        <aside className="lg:col-span-4 bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#241912] flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#C59B38]" aria-hidden="true" />
              Kalender Hari Kerja
            </h2>
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="text-xs font-semibold text-[#1B3A5C] hover:underline"
            >
              Ke Hari Ini
            </button>
          </div>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {calendarDates.map((d) => {
              const working = isPlacementWorkingDay(placement, d);
              const entry = journalByDate[d];
              const isSelected = d === selectedDate;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors min-h-[46px] ${
                    isSelected
                      ? 'bg-[#1B3A5C] text-white border-[#1B3A5C]'
                      : 'bg-white border-[#F3EFE8] hover:border-[#D8CEC0] text-[#241912]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {formatDateId(d, true)}
                      {d === today ? ' (Hari Ini)' : ''}
                    </p>
                    <p className={`text-[11px] ${isSelected ? 'text-[#D8E2EE]' : 'text-[#8A796B]'}`}>
                      {working ? 'Hari Kerja Wajib Jurnal' : 'Hari Libur Penempatan'}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {entry ? (
                      <span
                        className={`text-[11px] font-semibold ${
                          isSelected ? 'text-[#E5C675]' : ''
                        }`}
                      >
                        {isSelected ? entry.status : <StatusText label={entry.status} />}
                      </span>
                    ) : working ? (
                      <span className={`text-[11px] ${isSelected ? 'text-[#D8E2EE]' : 'text-[#8A796B]'}`}>
                        Belum Diisi
                      </span>
                    ) : (
                      <span className={`text-[11px] ${isSelected ? 'text-[#D8E2EE]' : 'text-[#A6988B]'}`}>
                        Libur
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Formulir Entri Jurnal */}
        <section className="lg:col-span-8 bg-white border border-[#E7E1D8] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F3EFE8]">
            <div>
              <p className="text-xs text-[#9A7420] font-semibold">Entri Jurnal Harian</p>
              <h2 className="text-lg font-bold text-[#241912]">{formatDateId(selectedDate, true)}</h2>
            </div>
            <StatusText label={activeJournal?.status ?? 'Belum Diisi'} />
          </div>

          {activeJournal?.status === 'Perlu Revisi' && activeJournal.mentorComment ? (
            <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-sm text-[#92400E] space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                Permintaan Revisi dari Pembimbing
              </p>
              <p className="text-xs leading-relaxed">{activeJournal.mentorComment}</p>
            </div>
          ) : null}

          {isLocked ? (
            <div className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E7E1D8] text-xs text-[#57493F] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1B3A5C] shrink-0" aria-hidden="true" />
              <span>
                Entri berstatus <strong>{activeJournal?.status}</strong> dikunci dan tidak dapat diubah oleh siswa.
              </span>
            </div>
          ) : null}

          {formError ? (
            <div role="alert" className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2">
              <p>{formError}</p>
              <p className="text-[11px]">Isian formulir Anda tetap dipertahankan. Perbaiki lalu coba simpan kembali.</p>
            </div>
          ) : null}

          {/* Pilihan Jenis Kehadiran PKL */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#57493F]">Status Kehadiran di Tempat PKL</span>
            <div className="grid grid-cols-3 gap-2">
              {(['Berkegiatan', 'Izin', 'Sakit'] as JournalEntryType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setEntryType(type)}
                  className={`py-2.5 rounded-lg text-xs font-semibold border transition-colors min-h-[44px] disabled:opacity-60 ${
                    entryType === type
                      ? 'bg-[#1B3A5C] text-white border-[#1B3A5C]'
                      : 'bg-white text-[#57493F] border-[#D8CEC0] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {entryType === 'Berkegiatan' ? (
            <div className="space-y-4">
              {activities.map((act, idx) => (
                <div
                  key={act.id}
                  className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E1D8] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2C1D14]">Kegiatan #{idx + 1}</span>
                    {!isLocked && activities.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setActivities((prev) => prev.filter((_, i) => i !== idx))}
                        className="inline-flex items-center gap-1 text-xs text-[#B91C1C] hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`start-${idx}`} className="block text-xs font-medium text-[#57493F] mb-1">
                        Jam Mulai (WIB)
                      </label>
                      <input
                        id={`start-${idx}`}
                        type="time"
                        disabled={isLocked}
                        value={act.startTime}
                        onChange={(e) => updateActivity(idx, { startTime: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-sm font-mono min-h-[42px] disabled:bg-[#F3EFE8]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`end-${idx}`} className="block text-xs font-medium text-[#57493F] mb-1">
                        Jam Selesai (WIB)
                      </label>
                      <input
                        id={`end-${idx}`}
                        type="time"
                        disabled={isLocked}
                        value={act.endTime}
                        onChange={(e) => updateActivity(idx, { endTime: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-sm font-mono min-h-[42px] disabled:bg-[#F3EFE8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor={`desc-${idx}`} className="block text-xs font-medium text-[#57493F] mb-1">
                      Uraian Kegiatan *
                    </label>
                    <textarea
                      id={`desc-${idx}`}
                      rows={2}
                      disabled={isLocked}
                      value={act.description}
                      onChange={(e) => updateActivity(idx, { description: e.target.value })}
                      placeholder="Jelaskan pekerjaan yang Anda lakukan di lokasi PKL..."
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-sm disabled:bg-[#F3EFE8]"
                    />
                  </div>

                  <div>
                    <label htmlFor={`comp-${idx}`} className="block text-xs font-medium text-[#57493F] mb-1">
                      Hasil atau Kompetensi yang Dicapai *
                    </label>
                    <input
                      id={`comp-${idx}`}
                      type="text"
                      disabled={isLocked}
                      value={act.competencyResult}
                      onChange={(e) => updateActivity(idx, { competencyResult: e.target.value })}
                      placeholder="Contoh: Mampu melakukan terminasi kabel FO dan pengujian OPM"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-sm min-h-[42px] disabled:bg-[#F3EFE8]"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`obs-${idx}`} className="block text-xs font-medium text-[#57493F] mb-1">
                        Kendala (Opsional)
                      </label>
                      <input
                        id={`obs-${idx}`}
                        type="text"
                        disabled={isLocked}
                        value={act.obstacle ?? ''}
                        onChange={(e) => updateActivity(idx, { obstacle: e.target.value })}
                        placeholder="Hambatan yang dihadapi..."
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[40px] disabled:bg-[#F3EFE8]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`plan-${idx}`} className="block text-xs font-medium text-[#57493F] mb-1">
                        Rencana Tindak Lanjut (Opsional)
                      </label>
                      <input
                        id={`plan-${idx}`}
                        type="text"
                        disabled={isLocked}
                        value={act.followUpPlan ?? ''}
                        onChange={(e) => updateActivity(idx, { followUpPlan: e.target.value })}
                        placeholder="Langkah perbaikan / lanjutan..."
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8CEC0] text-xs min-h-[40px] disabled:bg-[#F3EFE8]"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {!isLocked && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActivities((prev) => [...prev, emptyActivity()])}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CEC0] text-xs font-semibold text-[#241912] hover:bg-[#FAF8F5] min-h-[42px]"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Tambah Kegiatan Lain Hari Ini
                  </button>

                  <div>
                    <label htmlFor="journal-evidence" className="block text-xs font-medium text-[#57493F] mb-1">
                      Foto / Dokumen Bukti (Opsional, maks 10MB)
                    </label>
                    <input
                      id="journal-evidence"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf"
                      onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                      className="text-xs text-[#57493F]"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label htmlFor="absence-reason" className="block text-xs font-medium text-[#57493F] mb-1.5">
                Keterangan Singkat {entryType} (Wajib) *
              </label>
              <textarea
                id="absence-reason"
                rows={3}
                disabled={isLocked}
                value={absenceReason}
                onChange={(e) => setAbsenceReason(e.target.value)}
                placeholder={`Jelaskan alasan ${entryType.toLowerCase()} Anda secara singkat...`}
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D8CEC0] text-sm disabled:bg-[#F3EFE8]"
              />
            </div>
          )}

          {/* Tombol Simpan Draf & Kirim ke Pembimbing */}
          {!isLocked && (
            <div className="pt-4 border-t border-[#F3EFE8] flex flex-col sm:flex-row justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('Draf')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#1B3A5C] text-[#1B3A5C] text-sm font-semibold hover:bg-[#F3EFE8] disabled:opacity-60 min-h-[46px]"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                Simpan Draf
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('Dikirim')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] disabled:opacity-60 min-h-[46px]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {saving ? 'Mengirim...' : 'Kirim ke Pembimbing'}
              </button>
            </div>
          )}

          {/* Riwayat Perubahan Status */}
          {activeJournal && activeJournal.history.length > 0 ? (
            <div className="pt-5 border-t border-[#E7E1D8] space-y-2.5">
              <h3 className="text-xs font-bold text-[#57493F] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" aria-hidden="true" />
                Riwayat Status &amp; Pemeriksaan
              </h3>
              <div className="space-y-2">
                {activeJournal.history.map((h, i) => (
                  <div key={i} className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-b border-[#F3EFE8] last:border-0">
                    <div>
                      <span className="font-semibold text-[#241912]">
                        {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                      </span>
                      {h.comment ? <span className="text-[#57493F]"> · {h.comment}</span> : null}
                      <span className="text-[#8A796B]"> ({h.actorName})</span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-[#8A796B]">
                      {formatIsoDateTimeJakarta(h.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
