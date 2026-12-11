import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { evaluateAttendanceWindow, finalizeSessionAttendance } from './src/domain/attendance.ts';
import { toJakartaDateString, toJakartaTimeString } from './src/domain/time.ts';
import type { AttendanceRecord, LessonSession } from './src/types/lms.ts';

interface FirebaseWebConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  apiKey?: string;
}

function loadFirebaseConfig(): FirebaseWebConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    try {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseWebConfig;
    } catch {
      return {};
    }
  }
  return {
    projectId: process.env.FIREBASE_PROJECT_ID,
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  };
}

const fbConfig = loadFirebaseConfig();
const isFirebaseConfigured = Boolean(
  fbConfig.projectId &&
    fbConfig.projectId !== 'remixed-project-id' &&
    fbConfig.apiKey &&
    fbConfig.apiKey !== 'YOUR_API_KEY'
);

// Inisialisasi firebase-admin hanya dengan projectId untuk verifikasi ID token (verifyIdToken tidak memerlukan IAM)
if (isFirebaseConfigured && fbConfig.projectId) {
  if (!getApps().length) {
    initializeApp({ projectId: fbConfig.projectId });
  }
}

async function verifyBearerToken(req: Request): Promise<{ uid: string; email?: string } | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token || !isFirebaseConfigured) return null;
  try {
    const decoded = await getAuth(getApp()).verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

function verifySchedulerSecret(provided: string | undefined): boolean {
  const expected = process.env.SCHEDULER_SECRET;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // --- API Routes ---
  app.get('/api/health', (_req: Request, res: Response) => {
    const nowMs = Date.now();
    res.json({
      ok: true,
      service: 'lms-pkl-smk-maarif-1-sendang-agung',
      firebaseConfigured: isFirebaseConfigured,
      projectId: fbConfig.projectId ?? null,
      databaseId: fbConfig.firestoreDatabaseId ?? null,
      serverNowMs: nowMs,
      serverNowIso: new Date(nowMs).toISOString(),
      jakartaDate: toJakartaDateString(nowMs),
      jakartaTime: toJakartaTimeString(nowMs, true),
    });
  });

  app.get('/api/time', (_req: Request, res: Response) => {
    const nowMs = Date.now();
    res.json({
      serverNowMs: nowMs,
      serverNowIso: new Date(nowMs).toISOString(),
      jakartaDate: toJakartaDateString(nowMs),
      jakartaTime: toJakartaTimeString(nowMs, true),
      timezone: 'Asia/Jakarta',
    });
  });

  /**
   * Evaluasi jendela absensi berbasis waktu server resmi (Asia/Jakarta).
   * Memverifikasi Firebase ID Token pada mode live.
   */
  app.post('/api/attendance/evaluate', async (req: Request, res: Response) => {
    const { session, mode } = req.body as { session?: LessonSession; mode?: string };
    if (!session || typeof session.id !== 'string' || !session.openAt || !session.closeAt) {
      res.status(400).json({ error: 'Payload sesi tidak valid.' });
      return;
    }

    if (mode !== 'demo') {
      const caller = await verifyBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Token autentikasi Firebase tidak valid atau kedaluwarsa.' });
        return;
      }
    }

    const nowMs = Date.now();
    const evaluation = evaluateAttendanceWindow(session, nowMs);
    res.json({
      serverNowMs: nowMs,
      serverNowIso: new Date(nowMs).toISOString(),
      jakartaTime: toJakartaTimeString(nowMs, true),
      evaluation,
    });
  });

  /**
   * Endpoint finalisasi otomatis untuk Cloud Scheduler atau pemicu Admin "Finalisasi Ulang".
   * Aman dijalankan ulang (idempoten). Terlindungi oleh X-Scheduler-Secret atau Firebase ID Token.
   */
  app.post('/api/scheduler/finalize-sessions', async (req: Request, res: Response) => {
    const secretHeader = req.headers['x-scheduler-secret'];
    const hasValidSecret = verifySchedulerSecret(
      typeof secretHeader === 'string' ? secretHeader : undefined
    );
    const caller = hasValidSecret ? { uid: 'cloud-scheduler' } : await verifyBearerToken(req);
    const { sessions, attendanceBySession, force, mode } = req.body as {
      sessions?: LessonSession[];
      attendanceBySession?: Record<string, Record<string, AttendanceRecord>>;
      force?: boolean;
      mode?: string;
    };

    if (!caller && mode !== 'demo') {
      res.status(401).json({
        error:
          'Akses ditolak. Sertakan header X-Scheduler-Secret yang sah atau Firebase ID Token Admin.',
      });
      return;
    }

    if (!Array.isArray(sessions)) {
      res.json({
        ok: true,
        message:
          'Endpoint Cloud Scheduler aktif dan siap. Kirim daftar sesi tertutup untuk dievaluasi atau jalankan dari panel Admin.',
        serverNowIso: new Date().toISOString(),
        finalizedCount: 0,
        createdAlpaCount: 0,
      });
      return;
    }

    const nowMs = Date.now();
    const results: Array<{
      sessionId: string;
      status: string;
      createdAlpaRecords: AttendanceRecord[];
      skipped: boolean;
    }> = [];

    for (const s of sessions) {
      const existingRecords = attendanceBySession?.[s.id] ?? {};
      const out = finalizeSessionAttendance({
        session: s,
        existingRecords,
        nowMs,
        actorUid: caller?.uid ?? 'admin-manual',
        force: Boolean(force),
      });
      if (out.ok) {
        results.push({
          sessionId: s.id,
          status: out.updatedSession.status,
          createdAlpaRecords: out.createdAlpaRecords,
          skipped: out.skipped,
        });
      }
    }

    res.json({
      ok: true,
      serverNowIso: new Date(nowMs).toISOString(),
      finalizedCount: results.filter((r) => !r.skipped).length,
      createdAlpaCount: results.reduce((sum, r) => sum + r.createdAlpaRecords.length, 0),
      results,
    });
  });

  // --- Frontend Serving (Vite Dev Middleware or Static Production Dist) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[LMS PKL SMK Ma'rif 1] Server aktif pada http://0.0.0.0:${PORT} (Firebase: ${
        isFirebaseConfigured ? fbConfig.projectId : 'belum dikonfigurasi'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
