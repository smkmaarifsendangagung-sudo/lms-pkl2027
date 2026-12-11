import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileEdit,
  MinusCircle,
  Send,
  XCircle,
} from 'lucide-react';

const STATUS_STYLE: Record<string, { color: string; icon: React.ComponentType<{ className?: string }> }> = {
  Hadir: { color: 'text-[#15803D]', icon: CheckCircle2 },
  Disetujui: { color: 'text-[#15803D]', icon: CheckCircle2 },
  'Sudah Dinilai': { color: 'text-[#15803D]', icon: CheckCircle2 },
  Terbit: { color: 'text-[#15803D]', icon: CheckCircle2 },
  Aktif: { color: 'text-[#15803D]', icon: CheckCircle2 },
  Terlambat: { color: 'text-[#B45309]', icon: Clock },
  'Perlu Revisi': { color: 'text-[#B45309]', icon: AlertCircle },
  Berlangsung: { color: 'text-[#9A7420]', icon: Clock },
  Draf: { color: 'text-[#6B5B4E]', icon: FileEdit },
  'Belum Absen': { color: 'text-[#6B5B4E]', icon: MinusCircle },
  'Belum Dikumpulkan': { color: 'text-[#6B5B4E]', icon: MinusCircle },
  'Belum Diisi': { color: 'text-[#6B5B4E]', icon: MinusCircle },
  Terjadwal: { color: 'text-[#1B3A5C]', icon: Clock },
  Dikumpulkan: { color: 'text-[#1B3A5C]', icon: Send },
  Dikirim: { color: 'text-[#1B3A5C]', icon: Send },
  Difinalisasi: { color: 'text-[#1B3A5C]', icon: CheckCircle2 },
  Izin: { color: 'text-[#1D4ED8]', icon: AlertCircle },
  Sakit: { color: 'text-[#0F766E]', icon: AlertCircle },
  Alpa: { color: 'text-[#B91C1C]', icon: XCircle },
  Batal: { color: 'text-[#B91C1C]', icon: XCircle },
  Nonaktif: { color: 'text-[#B91C1C]', icon: XCircle },
};

/**
 * Menampilkan status semantik tanpa bungkus pill/kapsul berlebih (teks tegas + ikon semantik).
 */
export function StatusText({ label, className = '' }: { label: string; className?: string }) {
  const cfg = STATUS_STYLE[label] ?? { color: 'text-[#57493F]', icon: MinusCircle };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${cfg.color} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E7E1D8] rounded-xl p-8 text-center">
      <p className="text-base font-semibold text-[#241912]">{title}</p>
      <p className="text-sm text-[#6B5B4E] mt-1.5 max-w-md mx-auto leading-relaxed">{description}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E7E1D8]">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#241912]">{title}</h1>
        {subtitle ? <p className="text-sm text-[#6B5B4E] mt-1">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}
