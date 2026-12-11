import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  KeyRound,
  LogIn,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { firebaseMeta, isFirebaseConfigValid } from '../firebase';
import { useLms } from '../services/lmsStore';

const CAMPUS_HERO = '/src/assets/images/smk_campus_hero_1796991126113.jpg';
const CREST_EMBLEM = '/src/assets/images/smk_crest_emblem_1796991126837.jpg';

export function LoginView() {
  const {
    loginWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    loginDemoAs,
    firebaseStatus,
    dataset,
  } = useLms();

  const [view, setView] = useState<'login' | 'reset' | 'setup'>(
    !isFirebaseConfigValid ? 'setup' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [heroError, setHeroError] = useState(false);
  const [crestError, setCrestError] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }
    setBusy(true);
    const res = await loginWithEmail(email, password);
    setBusy(false);
    if (!res.ok) setErrorMsg(res.error ?? 'Gagal masuk.');
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    const res = await requestPasswordReset(email);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal mengirim tautan reset kata sandi.');
    } else {
      setInfoMsg('Tautan pengaturan ulang kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau spam.');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setBusy(true);
    const res = await loginWithGoogle();
    setBusy(false);
    if (!res.ok) setErrorMsg(res.error ?? 'Gagal masuk dengan Google.');
  };

  const demoAccounts = [
    {
      uid: 'siswa_1',
      label: 'Siswa — Ahmad Fauzi',
      meta: 'XII TKJ 1 · PT Lampung Fiber',
      icon: BookOpenCheck,
    },
    {
      uid: 'guru_nur_ahmad',
      label: 'Guru Pengampu & Pembimbing',
      meta: 'NUR AHMAD SOLEH, S.Kom · ASJ',
      icon: UserCheck,
    },
    {
      uid: 'guru_lutfi',
      label: 'Guru Pengampu KBM',
      meta: 'LUTFI MASRUROH, S.Pd · B. Indonesia',
      icon: Users,
    },
    {
      uid: 'admin_1',
      label: 'Admin Sekolah',
      meta: 'Drs. H. Ahmad Munir · Tata Kelola',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] grid lg:grid-cols-12 items-stretch">
      {/* Panel Kiri: Identitas Institusi & Fotografi Kampus */}
      <aside className="lg:col-span-6 relative bg-[#2C1D14] text-[#FAF8F5] flex flex-col justify-between overflow-hidden min-h-[260px] lg:min-h-screen">
        {!heroError ? (
          <img
            src={CAMPUS_HERO}
            alt="Suasana halaman SMK Ma'rif 1 Sendang Agung"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-[#2C1D14] via-[#2C1D14]/75 to-[#142D4C]/65" />

        <div className="relative z-10 p-6 sm:p-10 flex items-center gap-4">
          {!crestError ? (
            <img
              src={CREST_EMBLEM}
              alt="Lambang SMK Ma'rif 1 Sendang Agung"
              referrerPolicy="no-referrer"
              onError={() => setCrestError(true)}
              className="w-14 h-14 rounded-lg object-cover border border-[#C59B38]/60 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-[#1B3A5C] border border-[#C59B38] flex items-center justify-center text-[#E5C675] font-bold text-lg shrink-0">
              SM
            </div>
          )}
          <div>
            <p className="text-xs font-medium tracking-wide text-[#E5C675]">
              SMK Ma&apos;rif 1 Sendang Agung
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white leading-tight">
              Portal LMS &amp; Pemantauan PKL
            </h1>
          </div>
        </div>

        <div className="relative z-10 p-6 sm:p-10 space-y-6">
          <div className="max-w-lg space-y-3">
            <p className="text-xs font-semibold text-[#E5C675]">
              Program Praktik Kerja Lapangan 3 Bulan · Zona Waktu Asia/Jakarta (WIB)
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-white leading-tight">
              Belajar terarah, absensi akurat, jurnal lapangan terpantau.
            </h2>
            <p className="text-sm sm:text-base text-[#E7DED2] leading-relaxed">
              Dirancang khusus untuk kegiatan belajar mengajar daring selama masa PKL—dari presensi per jam pelajaran, materi dan tugas kelas, hingga persetujuan jurnal harian oleh guru pembimbing.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/15 max-w-lg">
            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-[#E5C675]">
                {dataset.departments.length}
              </p>
              <p className="text-xs text-[#D8CEC0] mt-0.5">Program Keahlian</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-[#E5C675]">
                {dataset.pklSites.length}
              </p>
              <p className="text-xs text-[#D8CEC0] mt-0.5">Mitra DUDI Aktif</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-[#E5C675]">90 Hari</p>
              <p className="text-xs text-[#D8CEC0] mt-0.5">Siklus PKL Terukur</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Panel Kanan: Formulir Autentikasi & Mode Uji Coba */}
      <main className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-8">
          {/* Navigasi Mode Panel Login */}
          <div className="flex items-center justify-between border-b border-[#E7E1D8] pb-3">
            <div className="flex items-center gap-5 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setView('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`pb-2 -mb-3.5 border-b-2 transition-colors whitespace-nowrap min-h-[40px] ${
                  view === 'login'
                    ? 'border-[#1B3A5C] text-[#1B3A5C] font-semibold'
                    : 'border-transparent text-[#6B5B4E] hover:text-[#241912]'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('reset');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`pb-2 -mb-3.5 border-b-2 transition-colors whitespace-nowrap min-h-[40px] ${
                  view === 'reset'
                    ? 'border-[#1B3A5C] text-[#1B3A5C] font-semibold'
                    : 'border-transparent text-[#6B5B4E] hover:text-[#241912]'
                }`}
              >
                Reset Sandi
              </button>
              <button
                type="button"
                onClick={() => setView('setup')}
                className={`pb-2 -mb-3.5 border-b-2 transition-colors whitespace-nowrap min-h-[40px] inline-flex items-center gap-1.5 ${
                  view === 'setup'
                    ? 'border-[#1B3A5C] text-[#1B3A5C] font-semibold'
                    : 'border-transparent text-[#6B5B4E] hover:text-[#241912]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                Penyiapan Firebase
              </button>
            </div>
          </div>

          {view === 'login' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#241912]">Masuk ke LMS PKL</h2>
                <p className="text-sm text-[#6B5B4E] mt-1">
                  Gunakan akun resmi yang diterbitkan oleh Admin SMK Ma&apos;rif 1 Sendang Agung.
                </p>
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-[#241912] mb-1.5">
                    Alamat Email Sekolah
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@smkmaarif1sa.sch.id"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D8CEC0] text-sm text-[#241912] focus:outline-none focus:ring-2 focus:ring-[#1B3A5C] min-h-[44px]"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#241912] mb-1.5">
                    Kata Sandi
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D8CEC0] text-sm text-[#241912] focus:outline-none focus:ring-2 focus:ring-[#1B3A5C] min-h-[44px]"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] disabled:opacity-60 transition-colors min-h-[48px]"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  {busy ? 'Memverifikasi Akun...' : 'Masuk dengan Email & Sandi'}
                </button>
              </form>

              {isFirebaseConfigValid ? (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-[#D8CEC0] text-[#241912] text-sm font-medium hover:bg-[#F3EFE8] transition-colors min-h-[44px]"
                >
                  Masuk dengan Akun Google (Admin/Pengguna Terverifikasi)
                </button>
              ) : null}

              {/* Mode Uji Coba / Simulasi Data Demo */}
              <div className="pt-6 border-t border-[#E7E1D8] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-[#241912]">
                    Akses Cepat Mode Uji Coba (Data Demo)
                  </p>
                  <span className="text-xs text-[#9A7420] font-medium">4 Peran Sekolah</span>
                </div>
                <p className="text-xs text-[#6B5B4E] leading-relaxed">
                  Gunakan akun uji coba untuk meninjau alur absensi, materi/tugas, jurnal PKL, hingga ekspor laporan secara langsung.
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {demoAccounts.map((acc) => {
                    const Icon = acc.icon;
                    return (
                      <button
                        key={acc.uid}
                        type="button"
                        onClick={() => loginDemoAs(acc.uid)}
                        className="text-left p-3 rounded-lg bg-white border border-[#E7E1D8] hover:border-[#C59B38] hover:bg-[#FBF9F5] transition-colors flex items-start gap-2.5 min-h-[56px]"
                      >
                        <Icon className="w-4 h-4 text-[#1B3A5C] shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#241912] leading-snug">{acc.label}</p>
                          <p className="text-[11px] text-[#6B5B4E] leading-snug mt-0.5">{acc.meta}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === 'reset' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-[#241912]">Atur Ulang Kata Sandi</h2>
                <p className="text-sm text-[#6B5B4E] mt-1">
                  Masukkan alamat email yang terdaftar di Firebase Authentication untuk menerima tautan reset kata sandi.
                </p>
              </div>

              {errorMsg ? (
                <div role="alert" className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm">
                  {errorMsg}
                </div>
              ) : null}
              {infoMsg ? (
                <div className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-sm flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{infoMsg}</span>
                </div>
              ) : null}

              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-sm font-medium text-[#241912] mb-1.5">
                    Email Terdaftar
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@smkmaarif1sa.sch.id"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D8CEC0] text-sm min-h-[44px]"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] disabled:opacity-60 min-h-[48px]"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  {busy ? 'Mengirim Tautan...' : 'Kirim Tautan Reset Kata Sandi'}
                </button>
              </form>
            </div>
          )}

          {view === 'setup' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-[#241912]">Petunjuk Penyiapan Firebase</h2>
                <p className="text-sm text-[#6B5B4E] mt-1">
                  Status proyek Firebase yang terhubung untuk Auth, Cloud Firestore, dan Cloud Storage.
                </p>
              </div>

              <div className="bg-white border border-[#E7E1D8] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-[#F3EFE8]">
                  <span className="text-[#6B5B4E]">ID Proyek Firebase</span>
                  <span className="font-mono font-semibold text-[#241912]">
                    {firebaseMeta.projectId || 'Belum terpasang'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#F3EFE8]">
                  <span className="text-[#6B5B4E]">ID Database Firestore</span>
                  <span className="font-mono font-semibold text-[#241912]">
                    {firebaseMeta.databaseId}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#F3EFE8]">
                  <span className="text-[#6B5B4E]">Bucket Cloud Storage</span>
                  <span className="font-mono font-semibold text-[#241912]">
                    {firebaseMeta.storageBucket || '-'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#6B5B4E]">Koneksi Firestore</span>
                  <span className="font-semibold text-[#15803D]">{firebaseStatus.message}</span>
                </div>
              </div>

              <ol className="space-y-2.5 text-sm text-[#3B2E26] list-decimal pl-5 leading-relaxed">
                <li>
                  Buka <strong>Firebase Console &rarr; Authentication &rarr; Sign-in method</strong> lalu aktifkan penyedia <strong>Email/Password</strong>.
                </li>
                <li>
                  Buat akun Admin pertama (<span className="font-mono text-xs">ppdbsmkmaarifsendangagung@gmail.com</span>) atau masuk via Google untuk bootstrap profil Admin otomatis.
                </li>
                <li>
                  Pastikan <strong>Cloud Storage</strong> telah diaktifkan pada proyek yang sama dan pasang <span className="font-mono text-xs">storage.rules</span> serta <span className="font-mono text-xs">firestore.indexes.json</span> menggunakan Firebase CLI.
                </li>
                <li>
                  Untuk finalisasi otomatis pada Cloud Run, atur variabel lingkungan <span className="font-mono text-xs">SCHEDULER_SECRET</span> dan jadwalkan Cloud Scheduler ke <span className="font-mono text-xs">POST /api/scheduler/finalize-sessions</span>.
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setView('login')}
                className="w-full px-5 py-3 rounded-lg bg-[#1B3A5C] text-white text-sm font-semibold hover:bg-[#142D4C] min-h-[44px]"
              >
                Kembali ke Halaman Masuk
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
