import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigValid,
  OperationType,
  storage,
  testFirestoreConnection,
} from '../firebase';
import {
  buildOfficialClasses,
  buildOfficialDepartments,
  buildOfficialSubjects,
  buildOfficialTeachers,
  buildOfficialTeachingAssignments,
  createSeedDataset,
} from '../data/seedData';
import {
  correctAttendancePostFinalization,
  detectScheduleConflict,
  finalizeSessionAttendance,
  generateSessionsForDates,
  recordSelfAttendance,
  recordTeacherExcusedAttendance,
} from '../domain/attendance';
import {
  reopenApprovedJournalByAdmin,
  reviewJournalByMentor,
  saveOrSubmitStudentJournal,
} from '../domain/journal';
import { isSafeHttpUrl } from '../domain/rbac';
import { toJakartaDateString } from '../domain/time';
import type {
  Announcement,
  Assignment,
  AttendanceRecord,
  AttendanceStatus,
  ClassRoom,
  Department,
  JournalActivity,
  JournalEntryType,
  LessonSession,
  LmsDataset,
  Material,
  PklJournal,
  PklPeriod,
  PklPlacement,
  PklSite,
  PublishStatus,
  ScheduleTemplate,
  Subject,
  Submission,
  UserProfile,
} from '../types/lms';

const DEMO_STORAGE_KEY = 'lms_pkl_smk_maarif_1_demo_v3';

export type AppMode = 'unauthenticated' | 'demo' | 'firebase';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

interface LmsContextValue {
  mode: AppMode;
  authReady: boolean;
  isOnline: boolean;
  firebaseStatus: { connected: boolean; offline: boolean; message: string };
  serverOffsetMs: number;
  getNowMs: () => number;
  currentUser: UserProfile | null;
  dataset: LmsDataset;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (tone: ToastMessage['tone'], title: string, detail?: string) => void;

  // Auth
  loginWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  loginDemoAs: (uid: string) => void;
  resetDemoData: () => void;
  logout: () => Promise<void>;

  // Attendance & Sessions
  submitSelfAttendance: (sessionId: string) => Promise<{ ok: boolean; message: string }>;
  submitTeacherExcused: (params: {
    sessionId: string;
    studentUid: string;
    status: 'Izin' | 'Sakit';
    note: string;
  }) => Promise<{ ok: boolean; message: string }>;
  runSessionFinalization: (sessionIds?: string[], force?: boolean) => Promise<{ ok: boolean; message: string }>;
  submitAdminCorrection: (params: {
    sessionId: string;
    targetUid: string;
    participantRole: 'teacher' | 'student';
    newStatus: AttendanceStatus;
    reason: string;
  }) => Promise<{ ok: boolean; message: string }>;
  cancelOrSubstituteSession: (params: {
    sessionId: string;
    action: 'cancel' | 'substitute';
    reason?: string;
    substituteTeacherUid?: string;
  }) => Promise<{ ok: boolean; message: string }>;
  addScheduleTemplate: (
    tpl: Omit<ScheduleTemplate, 'id' | 'createdAt' | 'updatedAt' | 'active'>
  ) => Promise<{ ok: boolean; message: string }>;
  generateSessionsRange: (dates: string[]) => Promise<{ ok: boolean; message: string }>;

  // Materials, Assignments, Submissions, Announcements
  saveMaterial: (
    payload: Omit<Material, 'id' | 'createdAt' | 'updatedAt' | 'teacherUid'> & { id?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  saveAssignment: (
    payload: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt' | 'teacherUid'> & { id?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  submitStudentAssignment: (params: {
    assignmentId: string;
    answerText: string;
    linkUrl?: string;
    file?: File | null;
  }) => Promise<{ ok: boolean; message: string; receiptCode?: string }>;
  gradeStudentSubmission: (params: {
    submissionId: string;
    score: number;
    feedback: string;
  }) => Promise<{ ok: boolean; message: string }>;
  createAnnouncement: (payload: {
    classId: string;
    subjectId?: string;
    title: string;
    content: string;
  }) => Promise<{ ok: boolean; message: string }>;

  // PKL Journals
  saveStudentJournal: (params: {
    placementId: string;
    date: string;
    entryType: JournalEntryType;
    activities: JournalActivity[];
    absenceReason?: string;
    targetStatus: 'Draf' | 'Dikirim';
    evidenceFile?: File | null;
  }) => Promise<{ ok: boolean; message: string }>;
  reviewJournal: (params: {
    journalId: string;
    decision: 'Disetujui' | 'Perlu Revisi';
    comment: string;
  }) => Promise<{ ok: boolean; message: string }>;
  reopenJournal: (params: {
    journalId: string;
    reason: string;
  }) => Promise<{ ok: boolean; message: string }>;

  // Admin Master Data
  createUserAccount: (payload: {
    name: string;
    email: string;
    role: UserProfile['role'];
    isPengampu?: boolean;
    isPembimbing?: boolean;
    nisOrNip?: string;
    departmentId?: string;
    classId?: string;
  }) => Promise<{ ok: boolean; message: string }>;
  toggleUserActive: (uid: string, reason: string) => Promise<{ ok: boolean; message: string }>;
  createMasterEntity: (
    kind: 'department' | 'class' | 'subject' | 'site' | 'period' | 'placement',
    payload: Record<string, unknown>
  ) => Promise<{ ok: boolean; message: string }>;
  assignTeacherToSubject: (payload: {
    teacherUid: string;
    subjectId: string;
    classId: string;
  }) => Promise<{ ok: boolean; message: string }>;
  syncOfficialMasterToFirestore: () => Promise<{ ok: boolean; message: string }>;
}

const LmsContext = createContext<LmsContextValue | null>(null);

function loadOrCreateDemoDataset(): LmsDataset {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LmsDataset;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.lessonSessions)) {
        return parsed;
      }
    }
  } catch {
    // Fallback ke seed baru
  }
  return createSeedDataset();
}

export function LmsProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>('unauthenticated');
  const [authReady, setAuthReady] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [firebaseStatus, setFirebaseStatus] = useState({
    connected: false,
    offline: !isFirebaseConfigValid,
    message: isFirebaseConfigValid ? 'Memeriksa koneksi Cloud Firestore...' : 'Firebase belum dikonfigurasi.',
  });
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [dataset, setDataset] = useState<LmsDataset>(() => loadOrCreateDemoDataset());
  const [currentUserUid, setCurrentUserUid] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseProfile, setFirebaseProfile] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((tone: ToastMessage['tone'], title: string, detail?: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const getNowMs = useCallback(() => Date.now() + serverOffsetMs, [serverOffsetMs]);

  // Sinkronisasi waktu server Asia/Jakarta dari backend Express
  useEffect(() => {
    let active = true;
    fetch('/api/time')
      .then((r) =>
        r.ok && r.headers.get('content-type')?.includes('application/json') ? r.json() : null
      )
      .then((data) => {
        if (active && data && typeof data.serverNowMs === 'number') {
          setServerOffsetMs(data.serverNowMs - Date.now());
        }
      })
      .catch(() => {
        // Gunakan jam lokal bila endpoint Express tidak aktif (mis. hosting statis Vercel)
      });
    return () => {
      active = false;
    };
  }, []);

  // Pantau status jaringan browser
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Uji koneksi Firestore saat startup (wajib sesuai error-handling-and-sdk.md)
  useEffect(() => {
    testFirestoreConnection().then(setFirebaseStatus);
  }, []);

  // Persist dataset demo ke localStorage secara aman
  useEffect(() => {
    if (mode === 'demo') {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(dataset));
      } catch {
        // Abaikan jika storage penuh
      }
    }
  }, [dataset, mode]);

  // Dengarkan perubahan status Firebase Auth
  useEffect(() => {
    if (!auth || !isFirebaseConfigValid) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && db) {
        try {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          if (userSnap.exists()) {
            const d = userSnap.data();
            const profile: UserProfile = {
              uid: user.uid,
              name: String(d.name ?? user.displayName ?? 'Pengguna LMS'),
              email: String(d.email ?? user.email ?? ''),
              role: (d.role as UserProfile['role']) ?? 'student',
              isPengampu: Boolean(d.isPengampu),
              isPembimbing: Boolean(d.isPembimbing),
              nisOrNip: d.nisOrNip ? String(d.nisOrNip) : undefined,
              departmentId: d.departmentId ? String(d.departmentId) : undefined,
              classId: d.classId ? String(d.classId) : undefined,
              active: Boolean(d.active ?? true),
              createdAt:
                d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
              updatedAt:
                d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
            };
            setFirebaseProfile(profile);
            setMode('firebase');
          } else if (user.email === 'ppdbsmkmaarifsendangagung@gmail.com') {
            // Bootstrap profil Admin pertama bila dokumen belum dibuat
            const nowIso = new Date().toISOString();
            const adminProfile: UserProfile = {
              uid: user.uid,
              name: user.displayName || 'Admin SMK Ma\'rif 1 Sendang Agung',
              email: user.email,
              role: 'admin',
              active: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            await setDoc(doc(db, 'users', user.uid), {
              ...adminProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setFirebaseProfile(adminProfile);
            setMode('firebase');
          } else {
            // Akun login berhasil namun belum didaftarkan oleh Admin
            setFirebaseProfile(null);
            setMode('unauthenticated');
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      } else {
        setFirebaseProfile(null);
        setMode((prev) => (prev === 'demo' ? 'demo' : 'unauthenticated'));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Muat master jurusan, kelas, mata pelajaran, guru, dan penugasan dari Firestore saat mode live aktif
  useEffect(() => {
    if (mode !== 'firebase' || !db || !firebaseProfile) return;
    const firestore = db;
    let active = true;
    const loadMaster = async () => {
      try {
        const [depSnap, clsSnap, subSnap, taSnap, usersSnap] = await Promise.all([
          getDocs(collection(firestore, 'departments')),
          getDocs(collection(firestore, 'classes')),
          getDocs(collection(firestore, 'subjects')),
          getDocs(collection(firestore, 'teachingAssignments')),
          firebaseProfile.role === 'admin'
            ? getDocs(collection(firestore, 'users')).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!active) return;
        const nowIso = new Date().toISOString();
        const loadedDeps: Department[] = depSnap.docs.map((snap) => {
          const d = snap.data();
          return {
            id: String(d.id ?? snap.id),
            code: String(d.code ?? ''),
            name: String(d.name ?? ''),
            active: Boolean(d.active ?? true),
            createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : nowIso,
            updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : nowIso,
          };
        });
        const loadedClasses: ClassRoom[] = clsSnap.docs.map((snap) => {
          const d = snap.data();
          return {
            id: String(d.id ?? snap.id),
            name: String(d.name ?? ''),
            grade: String(d.grade ?? 'XII'),
            departmentId: String(d.departmentId ?? ''),
            homeroomTeacherUid: d.homeroomTeacherUid ? String(d.homeroomTeacherUid) : undefined,
            active: Boolean(d.active ?? true),
            createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : nowIso,
            updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : nowIso,
          };
        });
        const loadedSubjects: Subject[] = subSnap.docs.map((snap) => {
          const d = snap.data();
          return {
            id: String(d.id ?? snap.id),
            code: String(d.code ?? ''),
            name: String(d.name ?? ''),
            departmentId: d.departmentId ? String(d.departmentId) : undefined,
            active: Boolean(d.active ?? true),
            createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : nowIso,
            updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : nowIso,
          };
        });
        const loadedAssignments = taSnap.docs.map((snap) => {
          const d = snap.data();
          return {
            id: String(d.id ?? snap.id),
            teacherUid: String(d.teacherUid ?? ''),
            classId: String(d.classId ?? ''),
            subjectId: String(d.subjectId ?? ''),
            periodId: String(d.periodId ?? 'per_2026_g1'),
            active: Boolean(d.active ?? true),
            createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : nowIso,
            updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : nowIso,
          };
        });
        const loadedUsers: UserProfile[] = usersSnap
          ? usersSnap.docs.map((snap) => {
              const d = snap.data();
              return {
                uid: String(d.uid ?? snap.id),
                name: String(d.name ?? ''),
                email: String(d.email ?? ''),
                role: (d.role as UserProfile['role']) ?? 'student',
                isPengampu: Boolean(d.isPengampu),
                isPembimbing: Boolean(d.isPembimbing),
                nisOrNip: d.nisOrNip ? String(d.nisOrNip) : undefined,
                departmentId: d.departmentId ? String(d.departmentId) : undefined,
                classId: d.classId ? String(d.classId) : undefined,
                active: Boolean(d.active ?? true),
                createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : nowIso,
                updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : nowIso,
              };
            })
          : [];
        if (
          loadedDeps.length > 0 ||
          loadedClasses.length > 0 ||
          loadedSubjects.length > 0 ||
          loadedAssignments.length > 0 ||
          loadedUsers.length > 0
        ) {
          setDataset((prev) => ({
            ...prev,
            users: loadedUsers.length > 0 ? loadedUsers : prev.users,
            departments: loadedDeps.length > 0 ? loadedDeps : prev.departments,
            classes: loadedClasses.length > 0 ? loadedClasses : prev.classes,
            subjects: loadedSubjects.length > 0 ? loadedSubjects : prev.subjects,
            teachingAssignments: loadedAssignments.length > 0 ? loadedAssignments : prev.teachingAssignments,
          }));
        }
      } catch {
        // Fallback memakai daftar bawaan sampai Admin menyimpan master data
      }
    };
    loadMaster();
    return () => {
      active = false;
    };
  }, [mode, firebaseProfile]);

  const currentUser = useMemo(() => {
    if (mode === 'firebase') return firebaseProfile;
    if (mode === 'demo' && currentUserUid) {
      return dataset.users.find((u) => u.uid === currentUserUid) ?? null;
    }
    return null;
  }, [mode, firebaseProfile, currentUserUid, dataset.users]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth || !isFirebaseConfigValid) {
      return {
        ok: false,
        error: 'Firebase Authentication belum aktif. Lihat Petunjuk Penyiapan atau gunakan Mode Uji Coba.',
      };
    }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        return {
          ok: false,
          error:
            'Metode login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication -> Sign-in method atau gunakan Mode Uji Coba.',
        };
      }
      if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        return { ok: false, error: 'Email atau kata sandi tidak sesuai.' };
      }
      return { ok: false, error: `Gagal masuk: ${msg}` };
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    if (!auth || !isFirebaseConfigValid) {
      return { ok: false, error: 'Firebase belum terkonfigurasi.' };
    }
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Gagal masuk dengan Google: ${msg}` };
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!email.trim() || !email.includes('@')) {
      return { ok: false, error: 'Masukkan alamat email terdaftar yang valid.' };
    }
    if (!auth || !isFirebaseConfigValid) {
      return {
        ok: false,
        error: 'Reset kata sandi memerlukan Firebase Authentication aktif (Email/Password).',
      };
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Gagal mengirim tautan reset: ${msg}` };
    }
  }, []);

  const loginDemoAs = useCallback(
    (uid: string) => {
      const target = dataset.users.find((u) => u.uid === uid);
      if (!target) return;
      if (!target.active) {
        pushToast('error', 'Akun Dinonaktifkan', 'Hubungi Admin sekolah untuk mengaktifkan kembali akun ini.');
        return;
      }
      setCurrentUserUid(uid);
      setMode('demo');
      pushToast('success', `Masuk sebagai ${target.name}`, 'Mode uji coba data SMK Ma\'rif 1 Sendang Agung aktif.');
    },
    [dataset.users, pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedDataset();
    setDataset(fresh);
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    pushToast('info', 'Data uji coba diatur ulang', 'Semua jadwal aktif dan jurnal telah dikembalikan ke kondisi awal.');
  }, [pushToast]);

  const logout = useCallback(async () => {
    if (mode === 'firebase' && auth) {
      await signOut(auth);
    }
    setCurrentUserUid(null);
    setMode('unauthenticated');
  }, [mode]);

  // --- Helper upload opsional ke Cloud Storage atau metadata lokal pada mode demo ---
  const uploadAttachmentIfPresent = useCallback(
    async (storagePath: string, file?: File | null): Promise<{ name?: string; url?: string }> => {
      if (!file) return {};
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ];
      if (!allowedTypes.includes(file.type)) {
        throw new Error('Tipe berkas tidak didukung. Gunakan JPG, PNG, WEBP, PDF, DOCX, atau PPTX.');
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Ukuran berkas melebihi batas maksimum 10 MB.');
      }
      if (mode === 'firebase' && storage) {
        const sRef = storageRef(storage, storagePath);
        await uploadBytes(sRef, file, { contentType: file.type });
        const url = await getDownloadURL(sRef);
        return { name: file.name, url };
      }
      return { name: file.name, url: `#berkas-lokal/${encodeURIComponent(file.name)}` };
    },
    [mode]
  );

  // --- Absensi Mandiri (Server Time Evaluation + Transaksi Idempoten) ---
  const submitSelfAttendance = useCallback(
    async (sessionId: string): Promise<{ ok: boolean; message: string }> => {
      if (!currentUser) return { ok: false, message: 'Silakan masuk terlebih dahulu.' };
      if (!isOnline) {
        return { ok: false, message: 'Koneksi terputus. Coba kirim absensi lagi setelah terhubung.' };
      }
      const session = dataset.lessonSessions.find((s) => s.id === sessionId);
      if (!session) return { ok: false, message: 'Sesi pelajaran tidak ditemukan.' };

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (mode === 'firebase' && firebaseUser) {
          const token = await firebaseUser.getIdToken();
          headers.Authorization = `Bearer ${token}`;
        }
        let serverNowMs = getNowMs();
        try {
          const evalRes = await fetch('/api/attendance/evaluate', {
            method: 'POST',
            headers,
            body: JSON.stringify({ session, mode }),
          });
          if (evalRes.ok && evalRes.headers.get('content-type')?.includes('application/json')) {
            const evalJson = await evalRes.json();
            if (typeof evalJson.serverNowMs === 'number') {
              serverNowMs = evalJson.serverNowMs;
            }
          }
        } catch {
          // Fallback aman ke jam klien tersinkronisasi saat di-deploy statis (GitHub / Vercel)
        }

        const existingRecord = dataset.attendance[sessionId]?.[currentUser.uid];
        const participantRole = currentUser.role === 'teacher' ? 'teacher' : 'student';
        const outcome = recordSelfAttendance({
          session,
          existingRecord,
          uid: currentUser.uid,
          participantRole,
          nowMs: serverNowMs,
        });

        if (!outcome.ok) {
          pushToast('error', 'Absensi Ditolak', outcome.error);
          return { ok: false, message: outcome.error };
        }

        if (mode === 'firebase' && db && !outcome.alreadyRecorded) {
          const attRef = doc(db, 'lessonSessions', sessionId, 'attendance', currentUser.uid);
          try {
            await runTransaction(db, async (tx) => {
              const snap = await tx.get(attRef);
              if (snap.exists()) return;
              tx.set(attRef, {
                uid: currentUser.uid,
                sessionId,
                participantRole,
                status: outcome.record.status,
                recordedByUid: currentUser.uid,
                recordedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `lessonSessions/${sessionId}/attendance/${currentUser.uid}`);
          }
        }

        if (!outcome.alreadyRecorded) {
          setDataset((prev) => ({
            ...prev,
            attendance: {
              ...prev.attendance,
              [sessionId]: {
                ...(prev.attendance[sessionId] ?? {}),
                [currentUser.uid]: outcome.record,
              },
            },
          }));
        }

        const msg = outcome.alreadyRecorded
          ? `Absensi Anda sudah tercatat sebelumnya sebagai ${outcome.record.status}.`
          : `Absensi berhasil disimpan server dengan status ${outcome.record.status}.`;
        pushToast('success', outcome.alreadyRecorded ? 'Absensi Sudah Tercatat' : 'Absensi Tersimpan', msg);
        return { ok: true, message: msg };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menghubungi server.';
        pushToast('error', 'Gagal Menyimpan Absensi', msg);
        return { ok: false, message: msg };
      }
    },
    [currentUser, isOnline, dataset.lessonSessions, dataset.attendance, mode, firebaseUser, getNowMs, pushToast]
  );

  // --- Guru Catat Izin / Sakit Siswa ---
  const submitTeacherExcused = useCallback(
    async (params: {
      sessionId: string;
      studentUid: string;
      status: 'Izin' | 'Sakit';
      note: string;
    }) => {
      if (!currentUser) return { ok: false, message: 'Tidak terautentikasi.' };
      const session = dataset.lessonSessions.find((s) => s.id === params.sessionId);
      if (!session) return { ok: false, message: 'Sesi tidak ditemukan.' };

      const res = recordTeacherExcusedAttendance({
        session,
        existingRecord: dataset.attendance[params.sessionId]?.[params.studentUid],
        teacherUid: currentUser.uid,
        studentUid: params.studentUid,
        status: params.status,
        note: params.note,
        nowMs: getNowMs(),
      });

      if (!res.ok) {
        pushToast('error', 'Gagal Mencatat Status', res.error);
        return { ok: false, message: res.error };
      }

      setDataset((prev) => ({
        ...prev,
        attendance: {
          ...prev.attendance,
          [params.sessionId]: {
            ...(prev.attendance[params.sessionId] ?? {}),
            [params.studentUid]: res.record,
          },
        },
      }));
      pushToast('success', `Status ${params.status} Tersimpan`, 'Catatan kehadiran siswa berhasil diperbarui.');
      return { ok: true, message: `Status ${params.status} berhasil disimpan.` };
    },
    [currentUser, dataset.lessonSessions, dataset.attendance, getNowMs, pushToast]
  );

  // --- Finalisasi Sesi (Otomatis / Finalisasi Ulang Admin) ---
  const runSessionFinalization = useCallback(
    async (sessionIds?: string[], force = false) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang dapat menjalankan finalisasi ulang.' };
      }
      const targetSessions = sessionIds
        ? dataset.lessonSessions.filter((s) => sessionIds.includes(s.id))
        : dataset.lessonSessions.filter((s) => s.status !== 'Batal');

      const nowMs = getNowMs();
      let finalizedCount = 0;
      let createdAlpaCount = 0;

      const updatedSessions = [...dataset.lessonSessions];
      const nextAttendance = { ...dataset.attendance };

      for (const s of targetSessions) {
        const res = finalizeSessionAttendance({
          session: s,
          existingRecords: nextAttendance[s.id] ?? {},
          nowMs,
          actorUid: currentUser.uid,
          force,
        });
        if (!res.ok || res.skipped) continue;
        finalizedCount += 1;
        const idx = updatedSessions.findIndex((item) => item.id === s.id);
        if (idx >= 0) updatedSessions[idx] = res.updatedSession;
        if (res.createdAlpaRecords.length > 0) {
          createdAlpaCount += res.createdAlpaRecords.length;
          const mapForSession = { ...(nextAttendance[s.id] ?? {}) };
          for (const rec of res.createdAlpaRecords) {
            mapForSession[rec.uid] = rec;
          }
          nextAttendance[s.id] = mapForSession;
        }
      }

      // Panggil endpoint Cloud Scheduler backend untuk verifikasi integrasi API
      try {
        await fetch('/api/scheduler/finalize-sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessions: targetSessions,
            attendanceBySession: dataset.attendance,
            force,
            mode,
          }),
        });
      } catch {
        // Tetap lanjutkan bila offline pada mode demo
      }

      setDataset((prev) => ({
        ...prev,
        lessonSessions: updatedSessions,
        attendance: nextAttendance,
      }));

      const msg =
        finalizedCount === 0
          ? 'Belum ada sesi dengan jendela tutup yang siap difinalisasi.'
          : `${finalizedCount} sesi berhasil difinalisasi (${createdAlpaCount} status Alpa baru ditetapkan).`;
      pushToast('success', 'Finalisasi Sesi Selesai', msg);
      return { ok: true, message: msg };
    },
    [currentUser, dataset.lessonSessions, dataset.attendance, getNowMs, mode, pushToast]
  );

  // --- Koreksi Pasca-Finalisasi Admin ---
  const submitAdminCorrection = useCallback(
    async (params: {
      sessionId: string;
      targetUid: string;
      participantRole: 'teacher' | 'student';
      newStatus: AttendanceStatus;
      reason: string;
    }) => {
      if (!currentUser) return { ok: false, message: 'Tidak terautentikasi.' };
      const session = dataset.lessonSessions.find((s) => s.id === params.sessionId);
      if (!session) return { ok: false, message: 'Sesi tidak ditemukan.' };

      const res = correctAttendancePostFinalization({
        session,
        existingRecord: dataset.attendance[params.sessionId]?.[params.targetUid],
        adminUser: currentUser,
        targetUid: params.targetUid,
        participantRole: params.participantRole,
        newStatus: params.newStatus,
        reason: params.reason,
        nowMs: getNowMs(),
      });

      if (!res.ok) {
        pushToast('error', 'Koreksi Ditolak', res.error);
        return { ok: false, message: res.error };
      }

      setDataset((prev) => ({
        ...prev,
        attendance: {
          ...prev.attendance,
          [params.sessionId]: {
            ...(prev.attendance[params.sessionId] ?? {}),
            [params.targetUid]: res.record,
          },
        },
        auditLogs: [res.auditLog, ...prev.auditLogs],
      }));

      pushToast('success', 'Koreksi Tersimpan & Diaudit', `Status diubah menjadi ${params.newStatus}.`);
      return { ok: true, message: 'Koreksi berhasil disimpan.' };
    },
    [currentUser, dataset.lessonSessions, dataset.attendance, getNowMs, pushToast]
  );

  const cancelOrSubstituteSession = useCallback(
    async (params: {
      sessionId: string;
      action: 'cancel' | 'substitute';
      reason?: string;
      substituteTeacherUid?: string;
    }) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang berwenang.' };
      }
      const session = dataset.lessonSessions.find((s) => s.id === params.sessionId);
      if (!session) return { ok: false, message: 'Sesi tidak ditemukan.' };
      const nowIso = new Date(getNowMs()).toISOString();

      if (params.action === 'cancel') {
        const cleanReason = (params.reason ?? '').trim();
        if (cleanReason.length < 3) {
          return { ok: false, message: 'Alasan pembatalan sesi wajib diisi.' };
        }
        setDataset((prev) => ({
          ...prev,
          lessonSessions: prev.lessonSessions.map((s) =>
            s.id === params.sessionId
              ? { ...s, status: 'Batal', cancelReason: cleanReason, updatedAt: nowIso }
              : s
          ),
          auditLogs: [
            {
              id: `aud_can_${Date.now()}`,
              entityType: 'session',
              entityId: session.id,
              action: 'Pembatalan Sesi KBM',
              previousStatus: session.status,
              newStatus: 'Batal',
              reason: cleanReason,
              actorUid: currentUser.uid,
              actorName: currentUser.name,
              createdAt: nowIso,
            },
            ...prev.auditLogs,
          ],
        }));
        pushToast('info', 'Sesi Dibatalkan', 'Sesi dikecualikan dari perhitungan laporan kehadiran.');
        return { ok: true, message: 'Sesi dibatalkan.' };
      }

      if (!params.substituteTeacherUid) {
        return { ok: false, message: 'Pilih guru pengganti terlebih dahulu.' };
      }
      setDataset((prev) => ({
        ...prev,
        lessonSessions: prev.lessonSessions.map((s) =>
          s.id === params.sessionId
            ? {
                ...s,
                substituteTeacherUid: params.substituteTeacherUid,
                requiredParticipantUids: Array.from(
                  new Set([...s.requiredParticipantUids, params.substituteTeacherUid!])
                ),
                updatedAt: nowIso,
              }
            : s
        ),
      }));
      pushToast('success', 'Guru Pengganti Ditetapkan', 'Guru pengganti kini dapat mengisi absensi sesi ini.');
      return { ok: true, message: 'Guru pengganti ditetapkan.' };
    },
    [currentUser, dataset.lessonSessions, getNowMs, pushToast]
  );

  const addScheduleTemplate = useCallback(
    async (tpl: Omit<ScheduleTemplate, 'id' | 'createdAt' | 'updatedAt' | 'active'>) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang berwenang mengatur jadwal.' };
      }
      const id = `tpl_${Date.now()}`;
      const conflict = detectScheduleConflict(dataset.scheduleTemplates, { ...tpl, id });
      if (conflict) {
        pushToast('error', 'Bentrok Jadwal Terdeteksi', conflict);
        return { ok: false, message: conflict };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const created: ScheduleTemplate = {
        ...tpl,
        id,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setDataset((prev) => ({
        ...prev,
        scheduleTemplates: [...prev.scheduleTemplates, created],
      }));
      pushToast('success', 'Jadwal Mingguan Ditambahkan', `Jam ke-${tpl.periodNo} (${tpl.startTime}–${tpl.endTime} WIB).`);
      return { ok: true, message: 'Jadwal berhasil ditambahkan.' };
    },
    [currentUser, dataset.scheduleTemplates, getNowMs, pushToast]
  );

  const generateSessionsRange = useCallback(
    async (dates: string[]) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin yang dapat membuat sesi KBM.' };
      }
      const activePeriod = dataset.pklPeriods.find((p) => p.active);
      if (!activePeriod) return { ok: false, message: 'Belum ada periode PKL aktif.' };
      const nowIso = new Date(getNowMs()).toISOString();
      const created = generateSessionsForDates({
        period: activePeriod,
        templates: dataset.scheduleTemplates,
        enrollments: dataset.enrollments,
        existingSessions: dataset.lessonSessions,
        dates,
        nowIso,
      });
      if (created.length === 0) {
        pushToast('info', 'Tidak Ada Sesi Baru', 'Semua sesi pada tanggal terpilih sudah tersedia atau jatuh pada hari libur.');
        return { ok: true, message: 'Tidak ada sesi baru yang dibuat.' };
      }
      setDataset((prev) => ({
        ...prev,
        lessonSessions: [...created, ...prev.lessonSessions],
      }));
      pushToast('success', `${created.length} Sesi KBM Dibuat`, 'Peserta wajib tiap sesi telah dikunci untuk riwayat.');
      return { ok: true, message: `${created.length} sesi berhasil dibuat.` };
    },
    [currentUser, dataset.pklPeriods, dataset.scheduleTemplates, dataset.enrollments, dataset.lessonSessions, getNowMs, pushToast]
  );

  // --- Materi, Tugas, Pengumpulan, Nilai, Pengumuman ---
  const saveMaterial = useCallback(
    async (payload: Omit<Material, 'id' | 'createdAt' | 'updatedAt' | 'teacherUid'> & { id?: string }) => {
      if (!currentUser || (currentUser.role !== 'admin' && !currentUser.isPengampu)) {
        return { ok: false, message: 'Hanya guru pengampu atau admin yang berwenang.' };
      }
      if (payload.title.trim().length < 3) {
        return { ok: false, message: 'Judul materi minimal 3 karakter.' };
      }
      if (!isSafeHttpUrl(payload.linkUrl)) {
        return { ok: false, message: 'Tautan materi harus menggunakan protokol http:// atau https://.' };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const id = payload.id ?? `mat_${Date.now()}`;
      setDataset((prev) => {
        const exists = prev.materials.some((m) => m.id === id);
        if (exists) {
          return {
            ...prev,
            materials: prev.materials.map((m) =>
              m.id === id ? { ...m, ...payload, id, updatedAt: nowIso } : m
            ),
          };
        }
        const next: Material = {
          ...payload,
          id,
          teacherUid: currentUser.uid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        return { ...prev, materials: [next, ...prev.materials] };
      });
      pushToast(
        'success',
        payload.status === 'Terbit' ? 'Materi Diterbitkan' : 'Draf Materi Disimpan',
        payload.title
      );
      return { ok: true, message: 'Materi berhasil disimpan.' };
    },
    [currentUser, getNowMs, pushToast]
  );

  const saveAssignment = useCallback(
    async (payload: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt' | 'teacherUid'> & { id?: string }) => {
      if (!currentUser || (currentUser.role !== 'admin' && !currentUser.isPengampu)) {
        return { ok: false, message: 'Hanya guru pengampu atau admin yang berwenang.' };
      }
      if (payload.title.trim().length < 3) {
        return { ok: false, message: 'Judul tugas minimal 3 karakter.' };
      }
      if (payload.maxScore < 1 || payload.maxScore > 1000) {
        return { ok: false, message: 'Nilai maksimum harus di antara 1 sampai 1000.' };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const id = payload.id ?? `asg_${Date.now()}`;
      setDataset((prev) => {
        const exists = prev.assignments.some((a) => a.id === id);
        if (exists) {
          return {
            ...prev,
            assignments: prev.assignments.map((a) =>
              a.id === id ? { ...a, ...payload, id, updatedAt: nowIso } : a
            ),
          };
        }
        const next: Assignment = {
          ...payload,
          id,
          teacherUid: currentUser.uid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        return { ...prev, assignments: [next, ...prev.assignments] };
      });
      pushToast(
        'success',
        payload.status === 'Terbit' ? 'Tugas Diterbitkan' : 'Draf Tugas Disimpan',
        payload.title
      );
      return { ok: true, message: 'Tugas berhasil disimpan.' };
    },
    [currentUser, getNowMs, pushToast]
  );

  const submitStudentAssignment = useCallback(
    async (params: {
      assignmentId: string;
      answerText: string;
      linkUrl?: string;
      file?: File | null;
    }) => {
      if (!currentUser || currentUser.role !== 'student') {
        return { ok: false, message: 'Hanya siswa yang dapat mengumpulkan tugas.' };
      }
      if (!isOnline) {
        return { ok: false, message: 'Koneksi terputus. Isian Anda tetap tersimpan di formulir; coba kirim kembali.' };
      }
      const assignment = dataset.assignments.find((a) => a.id === params.assignmentId);
      if (!assignment || assignment.status !== 'Terbit') {
        return { ok: false, message: 'Tugas tidak ditemukan atau belum diterbitkan.' };
      }
      if (!params.answerText.trim() && !params.linkUrl?.trim() && !params.file) {
        return { ok: false, message: 'Isi jawaban teks, tautan, atau unggah berkas terlebih dahulu.' };
      }
      if (!isSafeHttpUrl(params.linkUrl)) {
        return { ok: false, message: 'Tautan harus diawali http:// atau https://.' };
      }

      const nowMs = getNowMs();
      const isLate = nowMs > Date.parse(assignment.dueAt);
      if (isLate && !assignment.allowLate) {
        return { ok: false, message: 'Tenggat tugas telah berakhir dan pengumpulan terlambat tidak diizinkan.' };
      }

      try {
        const attachment = await uploadAttachmentIfPresent(
          `submissions/${assignment.id}/${currentUser.uid}/${params.file?.name ?? 'lampiran'}`,
          params.file
        );
        const nowIso = new Date(nowMs).toISOString();
        const subId = `${assignment.id}_${currentUser.uid}`;
        const receiptCode = `BKT-${toJakartaDateString(nowMs).replace(/-/g, '')}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;

        const submission: Submission = {
          id: subId,
          assignmentId: assignment.id,
          classId: assignment.classId,
          subjectId: assignment.subjectId,
          teacherUid: assignment.teacherUid,
          studentUid: currentUser.uid,
          answerText: params.answerText.trim() || undefined,
          linkUrl: params.linkUrl?.trim() || undefined,
          attachmentName: attachment.name,
          attachmentUrl: attachment.url,
          receiptCode,
          status: isLate ? 'Terlambat' : 'Dikumpulkan',
          submittedAt: nowIso,
          updatedAt: nowIso,
        };

        setDataset((prev) => ({
          ...prev,
          submissions: [
            submission,
            ...prev.submissions.filter((s) => s.id !== subId),
          ],
        }));

        pushToast(
          'success',
          'Tugas Berhasil Dikumpulkan',
          `Kode bukti pengumpulan: ${receiptCode}`
        );
        return { ok: true, message: `Berhasil dikumpulkan (${receiptCode}).`, receiptCode };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengirim tugas.';
        pushToast('error', 'Gagal Mengirim Tugas', msg);
        return { ok: false, message: msg };
      }
    },
    [currentUser, isOnline, dataset.assignments, getNowMs, uploadAttachmentIfPresent, pushToast]
  );

  const gradeStudentSubmission = useCallback(
    async (params: { submissionId: string; score: number; feedback: string }) => {
      if (!currentUser || (currentUser.role !== 'admin' && !currentUser.isPengampu)) {
        return { ok: false, message: 'Hanya guru pengampu atau admin yang dapat menilai tugas.' };
      }
      const sub = dataset.submissions.find((s) => s.id === params.submissionId);
      if (!sub) return { ok: false, message: 'Data pengumpulan tidak ditemukan.' };
      if (currentUser.role !== 'admin' && sub.teacherUid !== currentUser.uid) {
        return { ok: false, message: 'Anda bukan guru pengampu untuk tugas ini.' };
      }
      const asg = dataset.assignments.find((a) => a.id === sub.assignmentId);
      const max = asg?.maxScore ?? 100;
      if (Number.isNaN(params.score) || params.score < 0 || params.score > max) {
        return { ok: false, message: `Nilai harus berada dalam rentang 0 sampai ${max}.` };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      setDataset((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === params.submissionId
            ? {
                ...s,
                score: params.score,
                feedback: params.feedback.trim(),
                status: 'Sudah Dinilai',
                gradedAt: nowIso,
                updatedAt: nowIso,
              }
            : s
        ),
      }));
      pushToast('success', 'Nilai Diterbitkan', `Skor ${params.score}/${max} telah dikirim ke siswa.`);
      return { ok: true, message: 'Nilai berhasil disimpan.' };
    },
    [currentUser, dataset.submissions, dataset.assignments, getNowMs, pushToast]
  );

  const createAnnouncement = useCallback(
    async (payload: { classId: string; subjectId?: string; title: string; content: string }) => {
      if (!currentUser || (currentUser.role !== 'admin' && !currentUser.isPengampu)) {
        return { ok: false, message: 'Hanya guru pengampu atau admin yang dapat membuat pengumuman.' };
      }
      if (payload.title.trim().length < 3 || payload.content.trim().length < 5) {
        return { ok: false, message: 'Judul dan isi pengumuman wajib diisi.' };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const ann: Announcement = {
        id: `ann_${Date.now()}`,
        classId: payload.classId,
        subjectId: payload.subjectId,
        authorUid: currentUser.uid,
        title: payload.title.trim(),
        content: payload.content.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setDataset((prev) => ({ ...prev, announcements: [ann, ...prev.announcements] }));
      pushToast('success', 'Pengumuman Kelas Diterbitkan', ann.title);
      return { ok: true, message: 'Pengumuman berhasil diterbitkan.' };
    },
    [currentUser, getNowMs, pushToast]
  );

  // --- Jurnal PKL Harian ---
  const saveStudentJournal = useCallback(
    async (params: {
      placementId: string;
      date: string;
      entryType: JournalEntryType;
      activities: JournalActivity[];
      absenceReason?: string;
      targetStatus: 'Draf' | 'Dikirim';
      evidenceFile?: File | null;
    }) => {
      if (!currentUser || currentUser.role !== 'student') {
        return { ok: false, message: 'Hanya siswa yang dapat mengisi jurnal PKL.' };
      }
      if (!isOnline) {
        return { ok: false, message: 'Koneksi terputus. Isian jurnal tetap aman di formulir; silakan coba lagi.' };
      }
      const placement = dataset.pklPlacements.find((p) => p.id === params.placementId);
      if (!placement) return { ok: false, message: 'Data penempatan PKL tidak ditemukan.' };

      const existing = dataset.pklJournals.find(
        (j) => j.placementId === placement.id && j.date === params.date
      );

      try {
        let activities = params.activities;
        if (params.evidenceFile && activities.length > 0) {
          const uploaded = await uploadAttachmentIfPresent(
            `journals/${placement.id}/${currentUser.uid}/${placement.id}_${params.date}/${params.evidenceFile.name}`,
            params.evidenceFile
          );
          activities = activities.map((a, idx) =>
            idx === 0 ? { ...a, evidenceName: uploaded.name, evidenceUrl: uploaded.url } : a
          );
        }

        const nowMs = getNowMs();
        const res = saveOrSubmitStudentJournal({
          existing,
          placement,
          student: currentUser,
          date: params.date,
          todayJakarta: toJakartaDateString(nowMs),
          entryType: params.entryType,
          activities,
          absenceReason: params.absenceReason,
          targetStatus: params.targetStatus,
          nowIso: new Date(nowMs).toISOString(),
        });

        if (!res.ok) {
          pushToast('error', 'Validasi Jurnal Gagal', res.error);
          return { ok: false, message: res.error };
        }

        setDataset((prev) => ({
          ...prev,
          pklJournals: [
            res.journal,
            ...prev.pklJournals.filter((j) => j.id !== res.journal.id),
          ],
        }));

        pushToast(
          'success',
          params.targetStatus === 'Dikirim' ? 'Jurnal Dikirim ke Pembimbing' : 'Draf Jurnal Disimpan',
          `Tanggal ${params.date} — status ${res.journal.status}.`
        );
        return { ok: true, message: `Jurnal berhasil disimpan (${res.journal.status}).` };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyimpan jurnal.';
        pushToast('error', 'Gagal Menyimpan Jurnal', msg);
        return { ok: false, message: msg };
      }
    },
    [currentUser, isOnline, dataset.pklPlacements, dataset.pklJournals, getNowMs, uploadAttachmentIfPresent, pushToast]
  );

  const reviewJournal = useCallback(
    async (params: { journalId: string; decision: 'Disetujui' | 'Perlu Revisi'; comment: string }) => {
      if (!currentUser) return { ok: false, message: 'Tidak terautentikasi.' };
      const journal = dataset.pklJournals.find((j) => j.id === params.journalId);
      if (!journal) return { ok: false, message: 'Jurnal tidak ditemukan.' };

      const res = reviewJournalByMentor({
        journal,
        mentor: currentUser,
        decision: params.decision,
        comment: params.comment,
        nowIso: new Date(getNowMs()).toISOString(),
      });

      if (!res.ok) {
        pushToast('error', 'Peninjauan Ditolak', res.error);
        return { ok: false, message: res.error };
      }

      setDataset((prev) => ({
        ...prev,
        pklJournals: prev.pklJournals.map((j) => (j.id === params.journalId ? res.journal : j)),
      }));
      pushToast(
        'success',
        params.decision === 'Disetujui' ? 'Jurnal Disetujui' : 'Permintaan Revisi Dikirim',
        `Status jurnal diperbarui menjadi ${params.decision}.`
      );
      return { ok: true, message: 'Peninjauan jurnal tersimpan.' };
    },
    [currentUser, dataset.pklJournals, getNowMs, pushToast]
  );

  const reopenJournal = useCallback(
    async (params: { journalId: string; reason: string }) => {
      if (!currentUser) return { ok: false, message: 'Tidak terautentikasi.' };
      const journal = dataset.pklJournals.find((j) => j.id === params.journalId);
      if (!journal) return { ok: false, message: 'Jurnal tidak ditemukan.' };

      const res = reopenApprovedJournalByAdmin({
        journal,
        admin: currentUser,
        reason: params.reason,
        nowIso: new Date(getNowMs()).toISOString(),
      });

      if (!res.ok) {
        pushToast('error', 'Gagal Membuka Jurnal', res.error);
        return { ok: false, message: res.error };
      }

      setDataset((prev) => ({
        ...prev,
        pklJournals: prev.pklJournals.map((j) => (j.id === params.journalId ? res.journal : j)),
        auditLogs: [res.auditLog, ...prev.auditLogs],
      }));
      pushToast('info', 'Jurnal Dibuka Kembali', 'Siswa dapat merevisi jurnal ini dan alasan telah dicatat di log audit.');
      return { ok: true, message: 'Jurnal berhasil dibuka kembali.' };
    },
    [currentUser, dataset.pklJournals, getNowMs, pushToast]
  );

  // --- Admin Master Data & Akun ---
  const createUserAccount = useCallback(
    async (payload: {
      name: string;
      email: string;
      role: UserProfile['role'];
      isPengampu?: boolean;
      isPembimbing?: boolean;
      nisOrNip?: string;
      departmentId?: string;
      classId?: string;
    }) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang dapat membuat akun.' };
      }
      if (payload.name.trim().length < 2 || !payload.email.includes('@')) {
        return { ok: false, message: 'Nama lengkap dan email valid wajib diisi.' };
      }
      if (dataset.users.some((u) => u.email.toLowerCase() === payload.email.trim().toLowerCase())) {
        return { ok: false, message: 'Email sudah terdaftar pada akun lain.' };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const uid = `${payload.role}_${Date.now().toString(36)}`;
      const newUser: UserProfile = {
        uid,
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        role: payload.role,
        isPengampu: payload.role === 'teacher' ? Boolean(payload.isPengampu) : undefined,
        isPembimbing: payload.role === 'teacher' ? Boolean(payload.isPembimbing) : undefined,
        nisOrNip: payload.nisOrNip?.trim() || undefined,
        departmentId: payload.departmentId || undefined,
        classId: payload.role === 'student' ? payload.classId : undefined,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const activePeriod = dataset.pklPeriods.find((p) => p.active);
      setDataset((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        enrollments:
          payload.role === 'student' && payload.classId && activePeriod
            ? [
                ...prev.enrollments,
                {
                  id: `enr_${uid}`,
                  studentUid: uid,
                  classId: payload.classId,
                  periodId: activePeriod.id,
                  active: true,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
              ]
            : prev.enrollments,
      }));
      pushToast('success', 'Akun Baru Dibuat', `${newUser.name} (${newUser.email})`);
      return { ok: true, message: 'Akun berhasil dibuat.' };
    },
    [currentUser, dataset.users, dataset.pklPeriods, getNowMs, pushToast]
  );

  const toggleUserActive = useCallback(
    async (uid: string, reason: string) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang berwenang.' };
      }
      if (uid === currentUser.uid) {
        return { ok: false, message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' };
      }
      const target = dataset.users.find((u) => u.uid === uid);
      if (!target) return { ok: false, message: 'Akun tidak ditemukan.' };
      const nowIso = new Date(getNowMs()).toISOString();
      const nextActive = !target.active;

      setDataset((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.uid === uid ? { ...u, active: nextActive, updatedAt: nowIso } : u
        ),
        auditLogs: [
          {
            id: `aud_usr_${Date.now()}`,
            entityType: 'user',
            entityId: uid,
            action: nextActive ? 'Aktifkan Akun' : 'Nonaktifkan Akun',
            previousStatus: target.active ? 'Aktif' : 'Nonaktif',
            newStatus: nextActive ? 'Aktif' : 'Nonaktif',
            reason: reason.trim() || 'Pembaruan status akun oleh Admin sekolah',
            actorUid: currentUser.uid,
            actorName: currentUser.name,
            createdAt: nowIso,
          },
          ...prev.auditLogs,
        ],
      }));
      pushToast('info', nextActive ? 'Akun Diaktifkan' : 'Akun Dinonaktifkan', target.name);
      return { ok: true, message: 'Status akun diperbarui.' };
    },
    [currentUser, dataset.users, getNowMs, pushToast]
  );

  const createMasterEntity = useCallback(
    async (
      kind: 'department' | 'class' | 'subject' | 'site' | 'period' | 'placement',
      payload: Record<string, unknown>
    ) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang berwenang.' };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const id = `${kind.slice(0, 3)}_${Date.now().toString(36)}`;

      if (kind === 'department') {
        const dep: Department = {
          id,
          code: String(payload.code ?? '').trim().toUpperCase(),
          name: String(payload.name ?? '').trim(),
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (dep.code.length < 2 || dep.name.length < 3) {
          return { ok: false, message: 'Kode dan nama jurusan wajib diisi.' };
        }
        setDataset((prev) => ({ ...prev, departments: [...prev.departments, dep] }));
        if (mode === 'firebase' && db) {
          try {
            await setDoc(doc(db, 'departments', dep.id), {
              id: dep.id,
              code: dep.code,
              name: dep.name,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `departments/${dep.id}`);
          }
        }
      } else if (kind === 'class') {
        const cls: ClassRoom = {
          id,
          name: String(payload.name ?? '').trim(),
          grade: String(payload.grade ?? 'XII').trim(),
          departmentId: String(payload.departmentId ?? ''),
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (cls.name.length < 2 || !cls.departmentId) {
          return { ok: false, message: 'Nama kelas dan jurusan wajib diisi.' };
        }
        setDataset((prev) => ({ ...prev, classes: [...prev.classes, cls] }));
        if (mode === 'firebase' && db) {
          try {
            await setDoc(doc(db, 'classes', cls.id), {
              id: cls.id,
              name: cls.name,
              grade: cls.grade,
              departmentId: cls.departmentId,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `classes/${cls.id}`);
          }
        }
      } else if (kind === 'subject') {
        const sub: Subject = {
          id,
          code: String(payload.code ?? '').trim().toUpperCase(),
          name: String(payload.name ?? '').trim(),
          departmentId: payload.departmentId ? String(payload.departmentId) : undefined,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (sub.code.length < 2 || sub.name.length < 3) {
          return { ok: false, message: 'Kode dan nama mata pelajaran wajib diisi.' };
        }
        setDataset((prev) => ({ ...prev, subjects: [...prev.subjects, sub] }));
        if (mode === 'firebase' && db) {
          try {
            const docPayload: Record<string, unknown> = {
              id: sub.id,
              code: sub.code,
              name: sub.name,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (sub.departmentId) docPayload.departmentId = sub.departmentId;
            await setDoc(doc(db, 'subjects', sub.id), docPayload);
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `subjects/${sub.id}`);
          }
        }
      } else if (kind === 'site') {
        const site: PklSite = {
          id,
          name: String(payload.name ?? '').trim(),
          address: String(payload.address ?? '').trim(),
          contactName: String(payload.contactName ?? '').trim() || undefined,
          contactPhone: String(payload.contactPhone ?? '').trim() || undefined,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (site.name.length < 2 || site.address.length < 5) {
          return { ok: false, message: 'Nama dan alamat tempat PKL wajib diisi.' };
        }
        setDataset((prev) => ({ ...prev, pklSites: [...prev.pklSites, site] }));
      } else if (kind === 'period') {
        const per: PklPeriod = {
          id,
          name: String(payload.name ?? '').trim(),
          startDate: String(payload.startDate ?? ''),
          endDate: String(payload.endDate ?? ''),
          lessonDurationMinutes: Number(payload.lessonDurationMinutes ?? 45),
          openBeforeMinutes: Number(payload.openBeforeMinutes ?? 10),
          lateAfterMinutes: Number(payload.lateAfterMinutes ?? 15),
          closeAfterMinutes: Number(payload.closeAfterMinutes ?? 45),
          holidays: Array.isArray(payload.holidays) ? (payload.holidays as string[]) : [],
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (!per.name || !per.startDate || !per.endDate || per.endDate <= per.startDate) {
          return { ok: false, message: 'Nama periode dan rentang tanggal valid wajib diisi.' };
        }
        setDataset((prev) => ({ ...prev, pklPeriods: [...prev.pklPeriods, per] }));
      } else if (kind === 'placement') {
        const plc: PklPlacement = {
          id,
          periodId: String(payload.periodId ?? ''),
          studentUid: String(payload.studentUid ?? ''),
          classId: String(payload.classId ?? ''),
          siteId: String(payload.siteId ?? ''),
          unitKerja: String(payload.unitKerja ?? '').trim(),
          mentorUid: String(payload.mentorUid ?? ''),
          startDate: String(payload.startDate ?? ''),
          endDate: String(payload.endDate ?? ''),
          workingDays: Array.isArray(payload.workingDays) ? (payload.workingDays as number[]) : [1, 2, 3, 4, 5, 6],
          holidays: Array.isArray(payload.holidays) ? (payload.holidays as string[]) : [],
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (!plc.studentUid || !plc.siteId || !plc.mentorUid || !plc.unitKerja) {
          return { ok: false, message: 'Siswa, tempat PKL, unit kerja, dan guru pembimbing wajib diisi.' };
        }
        setDataset((prev) => ({
          ...prev,
          pklPlacements: [plc, ...prev.pklPlacements.filter((p) => !(p.studentUid === plc.studentUid && p.periodId === plc.periodId))],
        }));
      }

      pushToast('success', 'Data Master Tersimpan', 'Perubahan langsung berlaku di seluruh modul.');
      return { ok: true, message: 'Data berhasil ditambahkan.' };
    },
    [currentUser, getNowMs, mode, pushToast]
  );

  const syncOfficialMasterToFirestore = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, message: 'Hanya Admin sekolah yang berwenang.' };
    }
    const nowIso = new Date(getNowMs()).toISOString();
    const officialDeps = buildOfficialDepartments(nowIso);
    const officialClasses = buildOfficialClasses(nowIso);
    const officialSubjects = buildOfficialSubjects(nowIso);
    const officialTeachers = buildOfficialTeachers(nowIso);
    const officialAssignments = buildOfficialTeachingAssignments(nowIso, 'per_2026_g1');

    if (mode === 'firebase' && db) {
      const firestore = db;
      try {
        await Promise.all([
          ...officialDeps.map((dep) =>
            setDoc(doc(firestore, 'departments', dep.id), {
              id: dep.id,
              code: dep.code,
              name: dep.name,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          ),
          ...officialClasses.map((cls) =>
            setDoc(doc(firestore, 'classes', cls.id), {
              id: cls.id,
              name: cls.name,
              grade: cls.grade,
              departmentId: cls.departmentId,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          ),
          ...officialSubjects.map((sub) => {
            const payload: Record<string, unknown> = {
              id: sub.id,
              code: sub.code,
              name: sub.name,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (sub.departmentId) payload.departmentId = sub.departmentId;
            return setDoc(doc(firestore, 'subjects', sub.id), payload);
          }),
          ...officialTeachers.map((t) => {
            const payload: Record<string, unknown> = {
              uid: t.uid,
              name: t.name,
              email: t.email,
              role: 'teacher',
              isPengampu: Boolean(t.isPengampu),
              isPembimbing: Boolean(t.isPembimbing),
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (t.departmentId) payload.departmentId = t.departmentId;
            return setDoc(doc(firestore, 'users', t.uid), payload);
          }),
          ...officialAssignments.map((ta) =>
            setDoc(doc(firestore, 'teachingAssignments', ta.id), {
              id: ta.id,
              teacherUid: ta.teacherUid,
              classId: ta.classId,
              subjectId: ta.subjectId,
              periodId: ta.periodId,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          ),
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'master_akademik_resmi');
      }
    }

    setDataset((prev) => {
      const nonTeachers = prev.users.filter((u) => u.role !== 'teacher');
      const mergedTeachers = [
        ...officialTeachers,
        ...prev.users.filter(
          (u) => u.role === 'teacher' && !officialTeachers.some((ot) => ot.uid === u.uid)
        ),
      ];
      return {
        ...prev,
        users: [...nonTeachers, ...mergedTeachers],
        departments: officialDeps,
        classes: officialClasses,
        subjects: officialSubjects,
        teachingAssignments: officialAssignments,
      };
    });

    pushToast(
      'success',
      'Data Master Resmi Tersimpan',
      mode === 'firebase'
        ? '2 jurusan, 7 kelas, 19 mapel, 17 guru & penugasannya telah ditulis ke Cloud Firestore.'
        : '2 jurusan, 7 kelas, 19 mapel, 17 guru & penugasannya siap digunakan.'
    );
    return { ok: true, message: 'Data master resmi berhasil disinkronkan.' };
  }, [currentUser, getNowMs, mode, pushToast]);

  const assignTeacherToSubject = useCallback(
    async (payload: { teacherUid: string; subjectId: string; classId: string }) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Hanya Admin sekolah yang berwenang.' };
      }
      if (!payload.teacherUid || !payload.subjectId || !payload.classId) {
        return { ok: false, message: 'Guru, mata pelajaran, dan kelas wajib dipilih.' };
      }
      const periodId = dataset.pklPeriods.find((p) => p.active)?.id ?? 'per_2026_g1';
      const duplicate = dataset.teachingAssignments.find(
        (ta) =>
          ta.active &&
          ta.teacherUid === payload.teacherUid &&
          ta.subjectId === payload.subjectId &&
          ta.classId === payload.classId
      );
      if (duplicate) {
        return { ok: false, message: 'Penugasan guru pada mata pelajaran dan kelas ini sudah ada.' };
      }
      const nowIso = new Date(getNowMs()).toISOString();
      const id = `ta_${Date.now().toString(36)}`;
      const entry = {
        id,
        teacherUid: payload.teacherUid,
        subjectId: payload.subjectId,
        classId: payload.classId,
        periodId,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase' && db) {
        try {
          await setDoc(doc(db, 'teachingAssignments', id), {
            id,
            teacherUid: entry.teacherUid,
            subjectId: entry.subjectId,
            classId: entry.classId,
            periodId,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `teachingAssignments/${id}`);
        }
      }
      setDataset((prev) => ({
        ...prev,
        teachingAssignments: [...prev.teachingAssignments, entry],
      }));
      pushToast('success', 'Pengampu Ditambahkan', 'Penugasan guru pada mata pelajaran berhasil disimpan.');
      return { ok: true, message: 'Penugasan pengampu berhasil ditambahkan.' };
    },
    [currentUser, dataset.pklPeriods, dataset.teachingAssignments, getNowMs, mode, pushToast]
  );

  const value: LmsContextValue = {
    mode,
    authReady,
    isOnline,
    firebaseStatus,
    serverOffsetMs,
    getNowMs,
    currentUser,
    dataset,
    toasts,
    dismissToast,
    pushToast,
    loginWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    loginDemoAs,
    resetDemoData,
    logout,
    submitSelfAttendance,
    submitTeacherExcused,
    runSessionFinalization,
    submitAdminCorrection,
    cancelOrSubstituteSession,
    addScheduleTemplate,
    generateSessionsRange,
    saveMaterial,
    saveAssignment,
    submitStudentAssignment,
    gradeStudentSubmission,
    createAnnouncement,
    saveStudentJournal,
    reviewJournal,
    reopenJournal,
    createUserAccount,
    toggleUserActive,
    createMasterEntity,
    assignTeacherToSubject,
    syncOfficialMasterToFirestore,
  };

  return <LmsContext.Provider value={value}>{children}</LmsContext.Provider>;
}

export function useLms(): LmsContextValue {
  const ctx = useContext(LmsContext);
  if (!ctx) throw new Error('useLms harus dipanggil di dalam LmsProvider');
  return ctx;
}
