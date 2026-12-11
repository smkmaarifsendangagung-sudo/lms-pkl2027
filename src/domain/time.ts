export const JAKARTA_TIMEZONE = 'Asia/Jakarta';
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Mengonversi epoch ms ke tanggal YYYY-MM-DD dalam zona Asia/Jakarta (UTC+7).
 */
export function toJakartaDateString(ms: number | Date = Date.now()): string {
  const epoch = ms instanceof Date ? ms.getTime() : ms;
  const shifted = new Date(epoch + JAKARTA_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

/**
 * Mengonversi epoch ms ke waktu HH:mm:ss WIB (Asia/Jakarta).
 */
export function toJakartaTimeString(ms: number | Date = Date.now(), withSeconds = false): string {
  const epoch = ms instanceof Date ? ms.getTime() : ms;
  const shifted = new Date(epoch + JAKARTA_OFFSET_MS);
  const hh = pad2(shifted.getUTCHours());
  const mm = pad2(shifted.getUTCMinutes());
  if (!withSeconds) return `${hh}:${mm} WIB`;
  const ss = pad2(shifted.getUTCSeconds());
  return `${hh}:${mm}:${ss} WIB`;
}

/**
 * Mengubah pasangan tanggal YYYY-MM-DD dan jam HH:mm (Asia/Jakarta) menjadi ISO UTC timestamp.
 */
export function parseJakartaDateTimeIso(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0) - JAKARTA_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

export function addMinutesIso(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}

/**
 * Mengembalikan hari dalam minggu (1 = Senin ... 7 = Minggu) untuk tanggal YYYY-MM-DD.
 */
export function getJakartaDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Minggu .. 6=Sabtu
  return jsDay === 0 ? 7 : jsDay;
}

export function getDayNameId(dayOfWeek: number): string {
  const idx = dayOfWeek === 7 ? 0 : dayOfWeek;
  return HARI_ID[idx] ?? 'Senin';
}

export function formatDateId(dateStr: string, includeDayName = false): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  const base = `${d} ${BULAN_ID[m - 1] ?? ''} ${y}`;
  if (!includeDayName) return base;
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${HARI_ID[jsDay]}, ${base}`;
}

export function formatIsoDateTimeJakarta(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  const datePart = formatDateId(toJakartaDateString(ms));
  const timePart = toJakartaTimeString(ms, false);
  return `${datePart}, ${timePart}`;
}

export function enumerateDatesBetween(startDate: string, endDate: string): string[] {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs > endMs) return [];

  const dates: string[] = [];
  const dayMs = 24 * 60 * 60 * 1000;
  for (let t = startMs; t <= endMs; t += dayMs) {
    const dt = new Date(t);
    dates.push(`${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`);
  }
  return dates;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * 24 * 60 * 60 * 1000);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}
