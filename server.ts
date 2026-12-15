import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  buildSampleAiTutorResponse,
  createInitialSeedDatabase,
  type StoredStudent,
  type VaultDatabase,
} from './server/seedData.ts';
import {
  TAQ_MCQS_PER_SET,
  TAQ_SETS_PER_SUBJECT,
  TAQ_TOTAL_CAPACITY,
  buildPrePopulatedTaqQuestions,
  buildSet50TaqQuestions,
  findPreloadedTaqQuestionById,
  getSetUnit,
  getUnitsForSubject,
} from './server/taqSyllabus.ts';
import { STREAMS } from './src/types/vault.ts';
import type {
  AdminSettings,
  LeaderboardEntry,
  Medium,
  OtpChannel,
  QuestionRecord,
  StreamId,
  StudentRecord,
  TaqSetSummary,
  TaqStudentStats,
} from './src/types/vault.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const OWNER_USERNAME = (
  process.env.VITE_OWNER_USERNAME ||
  process.env.OWNER_USERNAME ||
  'owner'
)
  .trim()
  .toLowerCase();
const OWNER_PASSWORD =
  process.env.VITE_OWNER_PASSWORD ||
  process.env.OWNER_PASSWORD ||
  'LankaVault#2027';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'vault-store.json');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const OWNER_PASSWORD_HASH = hashPassword(OWNER_PASSWORD);

function loadDb(): VaultDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialSeedDatabase(hashPassword('Student@2027'));
    const prePopulated = buildPrePopulatedTaqQuestions(initial.questions);
    if (prePopulated.length > 0) {
      initial.questions.push(...prePopulated);
    }
    initial.taqPrePopulated = true;
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')) as VaultDatabase;
    let dirty = false;
    if (!parsed.taqPrePopulated) {
      const prePopulated = buildPrePopulatedTaqQuestions(parsed.questions || []);
      if (prePopulated.length > 0) {
        parsed.questions = [...(parsed.questions || []), ...prePopulated];
      }
      parsed.taqPrePopulated = true;
      dirty = true;
    }
    if (!parsed.samplePapersCleared) {
      // Remove pre-loaded sample papers so Past Papers library is Owner-managed only
      const sampleIds = new Set([
        'sci-phy-2025-p1',
        'sci-phy-2025-ms',
        'sci-cm-2024-p2',
        'sci-chem-2025-p1',
        'com-acc-2025-p2',
        'com-econ-2024-p1',
        'tech-ict-2025-p1',
        'arts-pol-2025-p1',
      ]);
      parsed.papers = (parsed.papers || []).filter((p) => !sampleIds.has(p.id));
      parsed.samplePapersCleared = true;
      dirty = true;
    }
    if (!parsed.dummyUnitPastPapersCleared) {
      // Clear any pre-loaded dummy past paper unit questions (keep TAQ questions intact)
      const dummyPastPaperIds = new Set([
        'q-sci-phy-1',
        'q-sci-phy-2',
        'q-sci-phy-3',
        'q-sci-cm-1',
        'q-sci-chem-1',
        'q-com-econ-1',
        'q-com-acc-1',
        'q-tech-ict-1',
      ]);
      parsed.questions = (parsed.questions || []).filter(
        (q) => Boolean(q.taqSet) || !dummyPastPaperIds.has(q.id)
      );
      parsed.dummyUnitPastPapersCleared = true;
      dirty = true;
    }
    if (!Array.isArray(parsed.taqAttempts)) {
      const seed = createInitialSeedDatabase(hashPassword('Student@2027'));
      parsed.taqAttempts = seed.taqAttempts || [];
      dirty = true;
    }
    if (parsed.settings && (!parsed.settings.examTargetDate || parsed.settings.examTargetDate.startsWith('2027-08-09'))) {
      parsed.settings.examTargetDate = '2027-08-03T08:30:00+05:30';
      dirty = true;
    }
    if (dirty) {
      saveDb(parsed);
    }
    return parsed;
  } catch {
    const initial = createInitialSeedDatabase(hashPassword('Student@2027'));
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
}

function saveDb(db: VaultDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function sanitizeStudent(student: StoredStudent): StudentRecord {
  const { passwordHash: _ignored, ...safe } = student;
  return safe;
}

interface TokenPayload {
  role: 'student' | 'owner';
  sub: string;
  previewFromOwner?: boolean;
  exp: number;
}

const ALL_STREAMS_SUBJECTS = Array.from(new Set(STREAMS.flatMap((s) => s.subjects)));

function buildOwnerPreviewStoredStudent(ownerName: string): StoredStudent {
  const cleanName = (ownerName || 'Owner').trim();
  return {
    studentId: 'OWNER-PREVIEW',
    fullName: cleanName,
    address: 'Owner Control Center',
    nic: 'ADMIN',
    whatsapp: '',
    mobile: '',
    email: 'owner@lankaalvault.lk',
    schoolName: 'Admin Control Center',
    district: 'Colombo',
    examYear: '2027 A/L',
    medium: 'English',
    stream: 'science',
    subjects: ALL_STREAMS_SUBJECTS,
    status: 'active',
    verifiedVia: 'email',
    createdAt: new Date().toISOString(),
    passwordHash: '',
  };
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const full: TokenPayload = { ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

// In-memory OTP store: key = identifier (normalized phone/email/handle)
interface OtpEntry {
  code: string;
  channel: OtpChannel;
  expiresAt: number;
  verified: boolean;
}
const otpStore = new Map<string, OtpEntry>();

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function sanitizeSvg(svg: string | null | undefined): string | null {
  if (!svg || typeof svg !== 'string') return null;
  const trimmed = svg.trim();
  if (!trimmed.startsWith('<svg')) return null;
  return trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

function resolveEffectiveSettings(settings: AdminSettings): {
  effective: AdminSettings;
  secretStatus: { telegram: boolean; emailJs: boolean; telegramBotUsername: string };
} {
  const envTgToken = (process.env.VITE_TELEGRAM_BOT_TOKEN || '').trim();
  const envTgChat = (process.env.VITE_TELEGRAM_CHAT_ID || '').trim();
  const envTgUser = (process.env.VITE_TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').trim();
  const envEjsService = (process.env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const envEjsTemplate = (process.env.VITE_EMAILJS_TEMPLATE_ID || '').trim();
  const envEjsKey = (process.env.VITE_EMAILJS_PUBLIC_KEY || '').trim();

  const effective: AdminSettings = {
    ...settings,
    telegramBotToken: settings.telegramBotToken?.trim() || envTgToken,
    ownerTelegramChatId: settings.ownerTelegramChatId?.trim() || envTgChat,
    telegramBotUsername: (settings.telegramBotUsername?.trim() || envTgUser).replace(/^@/, ''),
    emailJsServiceId: settings.emailJsServiceId?.trim() || envEjsService,
    emailJsTemplateId: settings.emailJsTemplateId?.trim() || envEjsTemplate,
    emailJsPublicKey: settings.emailJsPublicKey?.trim() || envEjsKey,
  };

  return {
    effective,
    secretStatus: {
      telegram: Boolean(envTgToken && envTgChat),
      emailJs: Boolean(envEjsService && envEjsTemplate && envEjsKey),
      telegramBotUsername: envTgUser,
    },
  };
}

async function sendTelegramAlert(
  settings: AdminSettings,
  student: StudentRecord
): Promise<{ status: 'delivered' | 'simulated' | 'failed'; detail: string; messagePreview: string }> {
  const { effective } = resolveEffectiveSettings(settings);
  const message = [
    `🔔 New Student Alert — Lanka A/L Vault`,
    ``,
    `App Student ID: ${student.studentId}`,
    `Full Name: ${student.fullName}`,
    `NIC Number: ${student.nic}`,
    `Address: ${student.address}`,
    `WhatsApp No: ${student.whatsapp}`,
    `Mobile No: ${student.mobile}`,
    `Email: ${student.email}`,
    `Selected Stream: ${student.stream.toUpperCase()}`,
    `Selected 3 Subjects: ${student.subjects.join(', ')}`,
    `Verified Via: ${student.verifiedVia.toUpperCase()}`,
  ].join('\n');

  const preview = `New Student Alert · ${student.studentId} · ${student.stream.toUpperCase()} (${student.subjects.join(', ')})`;

  if (!effective.telegramBotToken || !effective.ownerTelegramChatId) {
    return {
      status: 'simulated',
      detail: 'Telegram Bot Token or Owner Chat ID not yet configured in Secrets or Admin Settings; alert logged locally.',
      messagePreview: preview,
    };
  }

  try {
    const resp = await fetch(
      `https://api.telegram.org/bot${effective.telegramBotToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: effective.ownerTelegramChatId,
          text: message,
        }),
      }
    );
    if (!resp.ok) {
      const errText = await resp.text();
      return {
        status: 'failed',
        detail: `Telegram API returned HTTP ${resp.status}: ${errText.slice(0, 180)}`,
        messagePreview: preview,
      };
    }
    return {
      status: 'delivered',
      detail: `Delivered to Telegram Chat ID ${effective.ownerTelegramChatId}`,
      messagePreview: preview,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Network error calling Telegram API',
      messagePreview: preview,
    };
  }
}

function getAuthPayload(req: express.Request): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifyToken(header.slice(7));
}

function requireOwner(req: express.Request, res: express.Response): TokenPayload | null {
  const payload = getAuthPayload(req);
  if (!payload || payload.role !== 'owner') {
    res.status(403).json({ error: 'Owner authorization required.' });
    return null;
  }
  return payload;
}

function requireStudent(req: express.Request, res: express.Response): { payload: TokenPayload; student: StoredStudent; db: VaultDatabase } | null {
  const payload = getAuthPayload(req);
  if (!payload || payload.role !== 'student') {
    res.status(401).json({ error: 'Please sign in with your Student ID and password.' });
    return null;
  }
  const db = loadDb();
  if (payload.previewFromOwner) {
    return {
      payload,
      student: buildOwnerPreviewStoredStudent(payload.sub || OWNER_USERNAME),
      db,
    };
  }
  const student = db.students.find((s) => s.studentId === payload.sub);
  if (!student) {
    res.status(401).json({ error: 'Student account not found.' });
    return null;
  }
  if (student.status === 'banned') {
    res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
    return null;
  }
  return { payload, student, db };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  app.use((err: { status?: number; type?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({
        error: 'PDF file is too large (exceeds 50MB limit). Please compress the PDF and try again.',
      });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON request payload.' });
    }
    next(err);
  });

  // Public metadata for countdown & demo hint
  app.get('/api/public/config', (_req, res) => {
    const db = loadDb();
    res.json({
      examTargetDate: db.settings.examTargetDate,
      demoOtpMode: db.settings.demoOtpMode,
      sampleStudentId: 'LAV-2027-1001',
    });
  });

  // 2-Tier OTP: Send (EmailJS primary + Telegram Bot alternative, 5-minute expiration)
  app.post('/api/auth/otp/send', async (req, res) => {
    const { channel, destination, studentName } = req.body as {
      channel?: OtpChannel;
      destination?: string;
      studentName?: string;
    };
    if (!channel || !['email', 'telegram'].includes(channel)) {
      return res.status(400).json({ error: 'Invalid verification channel. Use email or telegram.' });
    }
    const dest = (destination || '').trim();
    if (!dest) {
      return res.status(400).json({ error: 'Please provide a valid email address or Telegram contact.' });
    }

    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 5 * 60 * 1000;
    otpStore.set(normalizeKey(dest), {
      code,
      channel,
      expiresAt,
      verified: false,
    });

    const db = loadDb();
    const { effective } = resolveEffectiveSettings(db.settings);
    let deliveryNote = `Demo OTP Preview active (live API keys not configured). Use code ${code}.`;
    let liveSent = false;
    let telegramDeepLink: string | null = null;

    if (effective.telegramBotUsername) {
      telegramDeepLink = `https://t.me/${effective.telegramBotUsername}?start=verify_${code}`;
    }

    if (
      channel === 'email' &&
      effective.emailJsServiceId &&
      effective.emailJsTemplateId &&
      effective.emailJsPublicKey
    ) {
      try {
        const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: effective.emailJsServiceId,
            template_id: effective.emailJsTemplateId,
            user_id: effective.emailJsPublicKey,
            template_params: {
              to_name: (studentName || 'Student').trim(),
              to_email: dest,
              otp_code: code,
            },
          }),
        });
        if (resp.ok) {
          liveSent = true;
          deliveryNote = `6-digit OTP delivered to ${dest} via EmailJS.`;
        } else {
          const errText = await resp.text();
          deliveryNote = `EmailJS returned HTTP ${resp.status}: ${errText.slice(0, 120)}`;
        }
      } catch {
        deliveryNote = 'Unable to reach EmailJS right now. Use Telegram Bot fallback or Demo OTP Preview below.';
      }
    }

    if (channel === 'telegram') {
      const botUser = effective.telegramBotUsername;
      if (effective.telegramBotToken && effective.ownerTelegramChatId) {
        try {
          const resp = await fetch(
            `https://api.telegram.org/bot${effective.telegramBotToken}/sendMessage`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: effective.ownerTelegramChatId,
                text: `Lanka A/L Vault OTP Verification\nContact: ${dest}\n6-Digit Code: ${code}`,
              }),
            }
          );
          if (resp.ok) {
            liveSent = true;
            deliveryNote = botUser
              ? `6-digit OTP sent to @${botUser}. Click below to confirm inside Telegram.`
              : `6-digit OTP dispatched to Owner's Official Telegram Bot for ${dest}.`;
          }
        } catch {
          // Keep fallback note
        }
      }
    }

    res.json({
      sent: true,
      channel,
      liveSent,
      expiresAt,
      telegramDeepLink,
      deliveryNote,
      demoCode: liveSent && !db.settings.demoOtpMode ? undefined : code,
    });
  });

  // 3-Tier OTP: Verify
  app.post('/api/auth/otp/verify', (req, res) => {
    const { destination, code } = req.body as { destination?: string; code?: string };
    if (!destination || !code) {
      return res.status(400).json({ error: 'Destination and 6-digit code are required.' });
    }
    const key = normalizeKey(destination);
    const entry = otpStore.get(key);
    if (!entry) {
      return res.status(400).json({ error: 'No verification code found. Please request a new code.' });
    }
    if (entry.expiresAt < Date.now()) {
      otpStore.delete(key);
      return res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
    }
    if (entry.code !== code.trim()) {
      return res.status(400).json({ error: 'Incorrect 6-digit code. Please double-check and retry.' });
    }
    entry.verified = true;
    otpStore.set(key, entry);
    res.json({ verified: true, channel: entry.channel });
  });

  // Student First-Time Registration
  app.post('/api/auth/register', async (req, res) => {
    const {
      fullName,
      address,
      nic,
      whatsapp,
      mobile,
      email,
      schoolName,
      district,
      examYear,
      medium,
      profilePicDataUrl,
      password,
      stream,
      subjects,
      verifiedDestination,
      verifiedChannel,
      deviceId,
      deviceLabel,
    } = req.body as {
      fullName?: string;
      address?: string;
      nic?: string;
      whatsapp?: string;
      mobile?: string;
      email?: string;
      schoolName?: string;
      district?: string;
      examYear?: string;
      medium?: Medium;
      profilePicDataUrl?: string;
      password?: string;
      stream?: StreamId;
      subjects?: string[];
      verifiedDestination?: string;
      verifiedChannel?: OtpChannel;
      deviceId?: string;
      deviceLabel?: string;
    };

    if (
      !fullName?.trim() ||
      !address?.trim() ||
      !nic?.trim() ||
      !whatsapp?.trim() ||
      !mobile?.trim() ||
      !email?.trim() ||
      !schoolName?.trim() ||
      !district?.trim() ||
      !examYear?.trim() ||
      !medium ||
      !password
    ) {
      return res.status(400).json({ error: 'All mandatory student registration and profile fields must be completed.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (!stream || !['science', 'commerce', 'technology', 'arts'].includes(stream)) {
      return res.status(400).json({ error: 'Please select a valid A/L stream.' });
    }
    if (!Array.isArray(subjects) || subjects.length !== 3) {
      return res.status(400).json({ error: 'You must select exactly 3 A/L subjects.' });
    }

    const verKey = normalizeKey(verifiedDestination || email);
    const otpEntry = otpStore.get(verKey);
    if (!otpEntry || !otpEntry.verified) {
      return res.status(400).json({ error: 'Please complete 6-digit OTP verification before finishing registration.' });
    }

    const db = loadDb();
    const duplicateNic = db.students.find((s) => s.nic.trim().toLowerCase() === nic.trim().toLowerCase());
    if (duplicateNic) {
      return res.status(409).json({ error: 'An account with this NIC number already exists. Please use Returning Student Login.' });
    }

    const seq = db.nextStudentSeq++;
    const studentId = `LAV-2027-${seq}`;
    const storedStudent: StoredStudent = {
      studentId,
      fullName: fullName.trim(),
      address: address.trim(),
      nic: nic.trim().toUpperCase(),
      whatsapp: whatsapp.trim(),
      mobile: mobile.trim(),
      email: email.trim().toLowerCase(),
      schoolName: schoolName.trim(),
      district: district.trim(),
      examYear: examYear.trim(),
      medium: ['Sinhala', 'English', 'Tamil'].includes(medium) ? medium : 'Sinhala',
      profilePicDataUrl: typeof profilePicDataUrl === 'string' ? profilePicDataUrl : undefined,
      stream,
      subjects: [...subjects],
      status: 'active',
      verifiedVia: verifiedChannel || otpEntry.channel,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
      boundDeviceId: deviceId ? String(deviceId).slice(0, 120) : undefined,
      boundDeviceLabel: deviceLabel ? String(deviceLabel).slice(0, 140) : undefined,
    };

    db.students.unshift(storedStudent);
    const safeStudent = sanitizeStudent(storedStudent);

    // Immediately trigger Telegram Owner Alert
    const tgResult = await sendTelegramAlert(db.settings, safeStudent);
    db.telegramLogs.unshift({
      id: `tg-${Date.now()}`,
      studentId: safeStudent.studentId,
      studentName: safeStudent.fullName,
      messagePreview: tgResult.messagePreview,
      sentAt: new Date().toISOString(),
      deliveryStatus: tgResult.status,
      detail: tgResult.detail,
    });

    saveDb(db);
    otpStore.delete(verKey);

    const token = signToken({ role: 'student', sub: studentId });
    res.status(201).json({
      student: safeStudent,
      token,
      telegramAlert: tgResult,
    });
  });

  // Student Returning Login (Strict Student ID + Custom Password + 1 Email = 1 Device Limit)
  app.post('/api/auth/student-login', (req, res) => {
    const { studentId, password, deviceId, deviceLabel } = req.body as {
      studentId?: string;
      password?: string;
      deviceId?: string;
      deviceLabel?: string;
    };
    if (!studentId?.trim() || !password) {
      return res.status(400).json({ error: 'Both your App Student ID and Password are required.' });
    }
    const db = loadDb();
    const q = studentId.trim().toUpperCase();
    const student = db.students.find(
      (s) => s.studentId.toUpperCase() === q || s.email.toUpperCase() === q
    );
    if (!student || !verifyPassword(password, student.passwordHash)) {
      return res.status(401).json({ error: 'Invalid Student ID or Password. Please check your credentials.' });
    }
    if (student.status === 'banned') {
      return res.status(403).json({ error: 'Account suspended. Contact the Vault Owner for assistance.' });
    }

    const incomingDevice = deviceId ? String(deviceId).slice(0, 120) : '';
    if (incomingDevice) {
      if (!student.boundDeviceId) {
        // Bind first device automatically
        student.boundDeviceId = incomingDevice;
        student.boundDeviceLabel = deviceLabel ? String(deviceLabel).slice(0, 140) : 'Primary Device';
      } else if (student.boundDeviceId !== incomingDevice) {
        // Block entry and require Owner approval
        return res.status(409).json({
          code: 'DEVICE_VERIFICATION_REQUIRED',
          error: 'Device Verification Required. This account is already bound to another device.',
          studentId: student.studentId,
          studentName: student.fullName,
          email: student.email,
          boundDeviceLabel: student.boundDeviceLabel || 'Registered Device',
        });
      }
    }

    student.lastLoginAt = new Date().toISOString();
    saveDb(db);

    const token = signToken({ role: 'student', sub: student.studentId });
    res.json({
      role: 'student',
      token,
      student: sanitizeStudent(student),
    });
  });

  // Separate Owner Login
  app.post('/api/auth/owner-login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    if (!username?.trim() || !password) {
      return res.status(400).json({ error: 'Owner username and password are required.' });
    }
    if (username.trim().toLowerCase() !== OWNER_USERNAME || !verifyPassword(password, OWNER_PASSWORD_HASH)) {
      return res.status(401).json({ error: 'Invalid Owner credentials.' });
    }
    const token = signToken({ role: 'owner', sub: OWNER_USERNAME });
    res.json({
      role: 'owner',
      token,
      ownerUsername: OWNER_USERNAME,
    });
  });

  const computeLeaderboard = (
    db: VaultDatabase,
    streamFilter: string = 'all',
    subjectFilter: string = 'all'
  ): LeaderboardEntry[] => {
    const attempts = db.taqAttempts || [];
    const activeStudents = db.students.filter((s) => s.status !== 'banned');
    const filteredStudents = activeStudents.filter((s) => {
      if (streamFilter !== 'all' && s.stream !== streamFilter) return false;
      if (subjectFilter !== 'all' && !s.subjects.includes(subjectFilter)) return false;
      return true;
    });

    const entries: LeaderboardEntry[] = filteredStudents.map((s) => {
      const myAttempts = attempts.filter((a) => {
        if (a.studentId !== s.studentId) return false;
        if (subjectFilter !== 'all' && a.subject !== subjectFilter) return false;
        return true;
      });
      const totalAttempted = myAttempts.length;
      const totalCorrect = myAttempts.filter((a) => a.isCorrect).length;
      const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
      const totalPoints = totalCorrect * 10;
      return {
        rank: 0,
        studentId: s.studentId,
        fullName: s.fullName,
        stream: s.stream,
        subjects: s.subjects,
        totalAttempted,
        totalCorrect,
        accuracy,
        totalPoints,
      };
    });

    entries.sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return b.totalAttempted - a.totalAttempted;
    });

    return entries.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  };

  const computeStudentStats = (db: VaultDatabase, studentId: string): TaqStudentStats => {
    const attempts = (db.taqAttempts || []).filter((a) => a.studentId === studentId);
    const totalAttempted = attempts.length;
    const totalCorrect = attempts.filter((a) => a.isCorrect).length;
    const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
    const totalPoints = totalCorrect * 10;
    const bySubject: Record<string, { attempted: number; correct: number; points: number }> = {};

    for (const a of attempts) {
      if (!bySubject[a.subject]) {
        bySubject[a.subject] = { attempted: 0, correct: 0, points: 0 };
      }
      bySubject[a.subject].attempted += 1;
      if (a.isCorrect) {
        bySubject[a.subject].correct += 1;
        bySubject[a.subject].points += 10;
      }
    }

    const overallBoard = computeLeaderboard(db, 'all', 'all');
    const found = overallBoard.find((e) => e.studentId === studentId);

    return {
      totalAttempted,
      totalCorrect,
      accuracy,
      totalPoints,
      rank: found ? found.rank : overallBoard.length + 1,
      totalStudents: overallBoard.length,
      bySubject,
    };
  };

  const taqLockKey = (stream: StreamId, subject: string, medium: Medium, setNumber: number) =>
    `${stream}::${subject}::${medium}::${setNumber}`;

  const legacyTaqLockKey = (subject: string, medium: Medium, setNumber: number) =>
    `${subject}::${medium}::${setNumber}`;

  const isTaqSetUnlocked = (
    db: VaultDatabase,
    stream: StreamId,
    subject: string,
    medium: Medium,
    setNumber: number
  ): boolean => {
    const scopedKey = taqLockKey(stream, subject, medium, setNumber);
    if (db.taqSetLocks && typeof db.taqSetLocks[scopedKey] === 'boolean') {
      return db.taqSetLocks[scopedKey];
    }
    const legacyKey = legacyTaqLockKey(subject, medium, setNumber);
    if (db.taqSetLocks && typeof db.taqSetLocks[legacyKey] === 'boolean') {
      return db.taqSetLocks[legacyKey];
    }
    // Keep all sets locked by default until the Owner checks and unlocks them
    return false;
  };

  const unitLockKey = (subject: string, unit: string) => `${subject}::${unit}`;

  const isUnitUnlocked = (db: VaultDatabase, subject: string, unit: string): boolean => {
    const key = unitLockKey(subject, unit);
    if (db.unitLocks && typeof db.unitLocks[key] === 'boolean') {
      return db.unitLocks[key];
    }
    return true;
  };

  const buildSetSummaries = (
    db: VaultDatabase,
    stream: StreamId,
    subject: string,
    medium: Medium
  ): TaqSetSummary[] => {
    const matching = db.questions.filter(
      (q) =>
        q.type === 'mcq' &&
        q.stream === stream &&
        q.subject === subject &&
        q.medium === medium
    );
    return Array.from({ length: TAQ_SETS_PER_SUBJECT }, (_, i) => {
      const setNumber = i + 1;
      const dbCount = matching.filter((q) => (q.taqSet || 1) === setNumber).length;
      return {
        setNumber,
        label: `Set ${String(setNumber).padStart(2, '0')} · ${getSetUnit(subject, setNumber).split('·')[1]?.trim() || 'Syllabus'}`,
        targetCount: TAQ_MCQS_PER_SET,
        availableCount: Math.max(TAQ_MCQS_PER_SET, dbCount),
        unlocked: isTaqSetUnlocked(db, stream, subject, medium, setNumber),
      };
    });
  };

  const generateTaqMcqsWithGemini = async (params: {
    stream: StreamId;
    subject: string;
    medium: Medium;
    unit: string;
    setNumber: number;
    count: number;
  }): Promise<Array<Omit<QuestionRecord, 'id' | 'createdAt'>>> => {
    const safeCount = Math.max(1, Math.min(20, Math.floor(params.count)));
    const langInstruction =
      params.medium === 'Sinhala'
        ? 'Write EVERY question prompt, all 5 options, and the detailed explanation (විවරණය) strictly in clear, accurate Sinhala Unicode matching official Sri Lankan G.C.E. A/L terminology. Technical symbols/units may use standard notation (e.g., m s⁻², CO₂, mol dm⁻³).'
        : params.medium === 'Tamil'
        ? 'Write EVERY question prompt, all 5 options, and the detailed explanation strictly in clear, accurate Tamil Unicode matching official Sri Lankan G.C.E. A/L terminology.'
        : 'Write EVERY question prompt, all 5 options, and the detailed step-by-step explanation in clear English matching official Sri Lankan G.C.E. A/L past paper style.';

    const prompt = `Generate exactly ${safeCount} unique, exam-standard Sri Lankan G.C.E. Advanced Level (A/L) Paper I multiple-choice questions (5 options each) for:
- Stream: ${params.stream.toUpperCase()}
- Subject: ${params.subject}
- Syllabus Unit: ${params.unit}
- Set Number: ${params.setNumber} of 10 (500-MCQ Bank)
- Medium: ${params.medium}

Rules:
- ${langInstruction}
- Each question MUST have EXACTLY 5 plausible options and a single correctOptionIndex (0, 1, 2, 3, or 4).
- Include a clear, step-by-step student explanation (විවරණය).
- Do NOT use raw LaTeX delimiters ($...$, \\frac, \\sqrt) or markdown code fences. Use plain Unicode symbols (², ³, ×, ÷, →, √, θ, λ, Δ, μ, Ω, ½).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  prompt: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctOptionIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ['prompt', 'options', 'correctOptionIndex', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      questions?: Array<{
        prompt: string;
        options: string[];
        correctOptionIndex: number;
        explanation: string;
      }>;
    };

    const items = Array.isArray(parsed.questions) ? parsed.questions : [];
    return items
      .filter((q) => q.prompt && Array.isArray(q.options) && q.options.length >= 2)
      .map((q) => {
        const opts = q.options.slice(0, 5);
        while (opts.length < 5) opts.push(`Option ${opts.length + 1}`);
        const idx = Math.max(0, Math.min(4, Number(q.correctOptionIndex) || 0));
        return {
          stream: params.stream,
          subject: params.subject,
          unit: params.unit,
          year: 2026,
          medium: params.medium,
          type: 'mcq' as const,
          taqSet: params.setNumber,
          prompt: q.prompt.trim(),
          options: opts.map((o) => String(o).trim()),
          correctOptionIndex: idx,
          explanation: q.explanation.trim(),
        };
      });
  };

  // Strict Stream-Locked Student Workspace (or Unrestricted All-Streams for Owner Preview)
  app.get('/api/student/workspace', (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    const { payload, student, db } = ctx;
    const isOwnerPreview = Boolean(payload.previewFromOwner);

    const papers = isOwnerPreview
      ? db.papers
      : db.papers.filter(
          (p) => p.stream === student.stream && student.subjects.includes(p.subject)
        );
    const questions = isOwnerPreview
      ? db.questions
      : db.questions.filter(
          (q) => q.stream === student.stream && student.subjects.includes(q.subject)
        );
    const taqStats = isOwnerPreview ? null : computeStudentStats(db, student.studentId);
    const answeredMap: Record<string, { selectedOptionIndex: number; isCorrect: boolean }> = {};
    if (!isOwnerPreview) {
      for (const a of db.taqAttempts || []) {
        if (a.studentId === student.studentId) {
          answeredMap[a.questionId] = {
            selectedOptionIndex: a.selectedOptionIndex,
            isCorrect: a.isCorrect,
          };
        }
      }
    }

    const subjectsForUnits = isOwnerPreview ? ALL_STREAMS_SUBJECTS : student.subjects;

    res.json({
      student: sanitizeStudent(student),
      papers,
      questions,
      taqStats,
      answeredMap,
      syllabusUnits: Object.fromEntries(
        subjectsForUnits.map((subj) => [subj, getUnitsForSubject(subj)])
      ),
      unitLocks: db.unitLocks || {},
      examTargetDate: db.settings.examTargetDate || '2027-08-03T08:30:00+05:30',
      sampleAiResponse: buildSampleAiTutorResponse(student.stream, student.subjects[0]),
      previewFromOwner: isOwnerPreview,
    });
  });

  // Guard against Free-Tier 5 req/min 429 quota bursts & duplicate concurrent loads
  let geminiTaqCooldownUntil = 0;
  const inFlightTaqLoads = new Map<string, Promise<QuestionRecord[]>>();

  const extractRetryDelaySeconds = (err: unknown): number => {
    const text = err instanceof Error ? err.message : String(err || '');
    const m = text.match(/retry in\s+(\d+(?:\.\d+)?)s/i) || text.match(/"retryDelay":"(\d+)s"/i);
    if (m) return Math.max(5, Math.min(120, Math.ceil(Number(m[1]))));
    return 40;
  };

  const isRateLimitError = (err: unknown): boolean => {
    const text = err instanceof Error ? err.message : String(err || '');
    return text.includes('429') || text.includes('RESOURCE_EXHAUSTED') || text.toLowerCase().includes('quota');
  };

  // Student: TAQ Seamless Set Loader (Strictly Locked to Student's Stream & 3 Subjects)
  app.post('/api/student/taq/load-set', async (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    const { student, db } = ctx;
    const { subject, medium, unit, setNumber, loadMore } = req.body as {
      subject?: string;
      medium?: Medium;
      unit?: string;
      setNumber?: number;
      loadMore?: boolean;
    };

    if (!subject || !student.subjects.includes(subject)) {
      return res.status(403).json({
        error: 'Access Denied: TAQ is strictly locked to your 3 registered A/L subjects.',
      });
    }
    const validMedium: Medium =
      medium && ['Sinhala', 'English', 'Tamil'].includes(medium) ? medium : 'English';
    const validSet = Math.max(1, Math.min(TAQ_SETS_PER_SUBJECT, Number(setNumber) || 1));
    const resolvedUnit = unit && unit !== 'ALL' ? unit : getSetUnit(subject, validSet);

    if (!isTaqSetUnlocked(db, student.stream, subject, validMedium, validSet)) {
      return res.json({
        locked: true,
        notice: 'Coming Soon — Unlocking Soon by Admin',
        questions: [],
        sets: buildSetSummaries(db, student.stream, subject, validMedium),
      });
    }

    const dbQuestionsInSet = db.questions.filter(
      (q) =>
        q.type === 'mcq' &&
        q.stream === student.stream &&
        q.subject === subject &&
        q.medium === validMedium &&
        (q.taqSet || 1) === validSet &&
        (!unit || unit === 'ALL' || q.unit === unit)
    );

    const dbById = new Map<string, QuestionRecord>();
    const customDbInSet: QuestionRecord[] = [];
    for (const q of dbQuestionsInSet) {
      dbById.set(q.id, q);
      if (!q.id.startsWith('taq-bank::')) {
        customDbInSet.push(q);
      }
    }

    const preloaded50 = buildSet50TaqQuestions(student.stream, subject, validMedium, validSet).filter(
      (q) => !unit || unit === 'ALL' || q.unit === unit
    );
    const existingInSet: QuestionRecord[] = [];
    const seenIds = new Set<string>();
    for (const q of customDbInSet) {
      if (existingInSet.length >= TAQ_MCQS_PER_SET) break;
      if (!seenIds.has(q.id)) {
        existingInSet.push(q);
        seenIds.add(q.id);
      }
    }
    for (const pre of preloaded50) {
      if (existingInSet.length >= TAQ_MCQS_PER_SET) break;
      if (!seenIds.has(pre.id)) {
        existingInSet.push(dbById.get(pre.id) || pre);
        seenIds.add(pre.id);
      }
    }

    // All 50 MCQs per set are pre-loaded — only generate extra if explicitly requested and under cap
    const shouldGenerate = Boolean(loadMore) && dbQuestionsInSet.length < TAQ_MCQS_PER_SET && existingInSet.length < TAQ_MCQS_PER_SET;

    let newlyGenerated = 0;
    let rateLimited = false;
    let retryAfterSeconds = 0;
    let notice: string | undefined;

    if (shouldGenerate) {
      const nowMs = Date.now();
      if (nowMs < geminiTaqCooldownUntil) {
        rateLimited = true;
        retryAfterSeconds = Math.ceil((geminiTaqCooldownUntil - nowMs) / 1000);
        notice = `Live syllabus loader is cooling down to avoid rate limits. Please retry in ${retryAfterSeconds}s.`;
      } else {
        const loadKey = `${student.stream}:${subject}:${validMedium}:${validSet}:${resolvedUnit}`;
        let pending = inFlightTaqLoads.get(loadKey);
        if (!pending) {
          const toGenerate = Math.min(5, TAQ_MCQS_PER_SET - existingInSet.length);
          pending = (async () => {
            const generated = await generateTaqMcqsWithGemini({
              stream: student.stream,
              subject,
              medium: validMedium,
              unit: resolvedUnit,
              setNumber: validSet,
              count: toGenerate,
            });
            const latestDb = loadDb();
            const ts = Date.now();
            const created: QuestionRecord[] = generated.map((item, idx) => ({
              ...item,
              id: `taq-${student.stream}-${ts}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              createdAt: new Date().toISOString(),
            }));
            if (created.length > 0) {
              latestDb.questions.push(...created);
              saveDb(latestDb);
            }
            return created;
          })();
          inFlightTaqLoads.set(loadKey, pending);
        }

        try {
          const created = await pending;
          const seenIds = new Set(existingInSet.map((q) => q.id));
          for (const rec of created) {
            if (!seenIds.has(rec.id)) {
              existingInSet.push(rec);
              newlyGenerated += 1;
            }
          }
        } catch (err) {
          if (isRateLimitError(err)) {
            retryAfterSeconds = extractRetryDelaySeconds(err);
            geminiTaqCooldownUntil = Date.now() + retryAfterSeconds * 1000;
            rateLimited = true;
            notice = `Question bank quota limit reached temporarily. Please retry in ${retryAfterSeconds}s.`;
            console.warn(`[TAQ] Gemini rate limit hit; pausing generation for ${retryAfterSeconds}s.`);
          } else {
            console.warn('[TAQ] Unable to load extra questions right now.');
            notice = 'Additional questions could not be loaded right now. Please try again shortly.';
          }
        } finally {
          inFlightTaqLoads.delete(loadKey);
        }
      }
    }

    const freshDb = loadDb();
    const sets = buildSetSummaries(freshDb, student.stream, subject, validMedium);
    res.json({
      subject,
      medium: validMedium,
      setNumber: validSet,
      unit: resolvedUnit,
      questions: existingInSet,
      sets,
      newlyGenerated,
      rateLimited,
      retryAfterSeconds,
      notice,
      totalCapacity: TAQ_TOTAL_CAPACITY,
    });
  });

  // Student: Record TAQ Answer & Update Live Leaderboard
  app.post('/api/student/taq/answer', (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    const { student, db } = ctx;
    const { questionId, selectedOptionIndex } = req.body as {
      questionId?: string;
      selectedOptionIndex?: number;
    };

    if (!questionId || typeof selectedOptionIndex !== 'number') {
      return res.status(400).json({ error: 'Question ID and selected option are required.' });
    }
    const q =
      db.questions.find((item) => item.id === questionId) ||
      findPreloadedTaqQuestionById(questionId);
    if (!q) {
      return res.status(404).json({ error: 'Question not found.' });
    }
    if (q.stream !== student.stream || !student.subjects.includes(q.subject)) {
      return res.status(403).json({ error: 'Access Denied: Locked to your registered A/L subjects.' });
    }

    const correctIdx = q.correctOptionIndex ?? 0;
    const isCorrect = selectedOptionIndex === correctIdx;

    if (!Array.isArray(db.taqAttempts)) db.taqAttempts = [];
    const existingIdx = db.taqAttempts.findIndex(
      (a) => a.studentId === student.studentId && a.questionId === q.id
    );
    const attempt = {
      studentId: student.studentId,
      questionId: q.id,
      stream: q.stream,
      subject: q.subject,
      medium: q.medium,
      selectedOptionIndex,
      correctOptionIndex: correctIdx,
      isCorrect,
      answeredAt: new Date().toISOString(),
    };

    if (existingIdx === -1) {
      db.taqAttempts.push(attempt);
      saveDb(db);
    }

    const stats = computeStudentStats(db, student.studentId);
    res.json({
      isCorrect,
      correctOptionIndex: correctIdx,
      explanation: q.explanation,
      alreadyAnswered: existingIdx !== -1,
      stats,
    });
  });

  // Student: Update Own App Password (NIC / Stream / Subjects / Student ID remain read-only)
  app.post('/api/student/change-password', (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    const { student, db } = ctx;
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Please enter both your current password and new password.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }
    if (!verifyPassword(currentPassword, student.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    student.passwordHash = hashPassword(newPassword);
    saveDb(db);
    res.json({ updated: true, message: 'Your App Password has been updated securely.' });
  });

  app.post('/api/student/update-profile', (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    const { student, db } = ctx;
    const { profilePicDataUrl } = req.body as { profilePicDataUrl?: string };
    if (typeof profilePicDataUrl === 'string') {
      student.profilePicDataUrl = profilePicDataUrl;
      saveDb(db);
    }
    res.json({ updated: true, student: sanitizeStudent(student) });
  });

  // Live Student Leaderboard (accessible to authenticated students and owner)
  app.get('/api/leaderboard', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const streamFilter = String(req.query.stream || 'all');
    const subjectFilter = String(req.query.subject || 'all');
    const db = loadDb();
    const entries = computeLeaderboard(db, streamFilter, subjectFilter);
    res.json({
      entries,
      myStudentId: payload.role === 'student' ? payload.sub : null,
      streamFilter,
      subjectFilter,
    });
  });

  // Owner-Exclusive: TAQ 500-MCQ Bank Coverage Overview
  app.get('/api/owner/taq/overview', (req, res) => {
    if (!requireOwner(req, res)) return;
    const stream = String(req.query.stream || 'science') as StreamId;
    const subject = String(req.query.subject || 'Physics');
    const medium = String(req.query.medium || 'English') as Medium;
    const db = loadDb();
    const sets = buildSetSummaries(db, stream, subject, medium);
    const totalAvailable = sets.reduce((sum, s) => sum + s.availableCount, 0);
    res.json({
      stream,
      subject,
      medium,
      totalAvailable,
      totalCapacity: TAQ_TOTAL_CAPACITY,
      units: getUnitsForSubject(subject),
      sets,
    });
  });

  // Owner-Exclusive: Preview All 50 MCQs Inside Any TAQ Set (Even While Locked)
  app.get('/api/owner/taq/set-preview', (req, res) => {
    if (!requireOwner(req, res)) return;
    const stream = String(req.query.stream || 'science') as StreamId;
    const subject = String(req.query.subject || 'Physics');
    const medium = String(req.query.medium || 'English') as Medium;
    const validMedium: Medium = ['Sinhala', 'English', 'Tamil'].includes(medium) ? medium : 'English';
    const validSet = Math.max(1, Math.min(TAQ_SETS_PER_SUBJECT, Number(req.query.setNumber) || 1));

    const db = loadDb();
    const dbQuestions = db.questions.filter(
      (q) =>
        q.type === 'mcq' &&
        q.stream === stream &&
        q.subject === subject &&
        q.medium === validMedium &&
        (q.taqSet || 1) === validSet
    );
    const dbById = new Map<string, QuestionRecord>();
    const customDb: QuestionRecord[] = [];
    for (const q of dbQuestions) {
      dbById.set(q.id, q);
      if (!q.id.startsWith('taq-bank::')) {
        customDb.push(q);
      }
    }

    const preloaded50 = buildSet50TaqQuestions(stream, subject, validMedium, validSet);
    const merged: QuestionRecord[] = [];
    const seenIds = new Set<string>();
    for (const q of customDb) {
      if (merged.length >= TAQ_MCQS_PER_SET) break;
      if (!seenIds.has(q.id)) {
        merged.push(q);
        seenIds.add(q.id);
      }
    }
    for (const pre of preloaded50) {
      if (merged.length >= TAQ_MCQS_PER_SET) break;
      if (!seenIds.has(pre.id)) {
        merged.push(dbById.get(pre.id) || pre);
        seenIds.add(pre.id);
      }
    }

    res.json({
      stream,
      subject,
      medium: validMedium,
      setNumber: validSet,
      unit: getSetUnit(subject, validSet),
      unlocked: isTaqSetUnlocked(db, stream, subject, validMedium, validSet),
      questions: merged,
    });
  });

  // Owner-Exclusive: Edit / Upsert Any TAQ Question (including pre-loaded taq-bank:: items)
  app.put('/api/owner/taq/question', (req, res) => {
    if (!requireOwner(req, res)) return;
    const body = req.body as Partial<QuestionRecord>;
    if (!body.id || !body.prompt || !Array.isArray(body.options) || body.options.length < 2) {
      return res.status(400).json({ error: 'Question id, prompt, and options are required.' });
    }
    const db = loadDb();
    const idx = db.questions.findIndex((q) => q.id === body.id);
    const cleanOptions = body.options.map((o) => String(o || '').trim()).slice(0, 5);
    while (cleanOptions.length < 5) cleanOptions.push('');
    const validCorrect = Math.max(0, Math.min(4, Number(body.correctOptionIndex) || 0));

    if (idx !== -1) {
      const existing = db.questions[idx];
      db.questions[idx] = {
        ...existing,
        prompt: String(body.prompt).trim(),
        options: cleanOptions,
        correctOptionIndex: validCorrect,
        explanation: String(body.explanation ?? existing.explanation ?? '').trim(),
      };
      saveDb(db);
      return res.json({ question: db.questions[idx] });
    }

    const base = findPreloadedTaqQuestionById(body.id);
    const newRecord: QuestionRecord = {
      id: body.id,
      stream: (body.stream || base?.stream || 'science') as StreamId,
      subject: body.subject || base?.subject || 'Physics',
      unit: body.unit || base?.unit || 'Unit 01',
      year: Number(body.year || base?.year || 2025),
      medium: (body.medium || base?.medium || 'English') as Medium,
      type: 'mcq',
      taqSet: Number(body.taqSet || base?.taqSet || 1),
      prompt: String(body.prompt).trim(),
      options: cleanOptions,
      correctOptionIndex: validCorrect,
      explanation: String(body.explanation ?? base?.explanation ?? '').trim(),
      createdAt: new Date().toISOString(),
    };
    db.questions.push(newRecord);
    saveDb(db);
    res.json({ question: newRecord });
  });

  // Owner-Exclusive: Lock / Unlock Individual TAQ Set (Set 01..10)
  app.patch('/api/owner/taq/lock', (req, res) => {
    if (!requireOwner(req, res)) return;
    const { stream, subject, medium, setNumber, unlocked } = req.body as {
      stream?: StreamId;
      subject?: string;
      medium?: Medium;
      setNumber?: number;
      unlocked?: boolean;
    };
    if (!subject || !medium || !setNumber) {
      return res.status(400).json({ error: 'Subject, medium, and setNumber are required.' });
    }
    const validStream: StreamId = stream || 'science';
    const validSet = Math.max(1, Math.min(TAQ_SETS_PER_SUBJECT, Number(setNumber)));
    const db = loadDb();
    db.taqSetLocks = db.taqSetLocks || {};
    db.taqSetLocks[taqLockKey(validStream, subject, medium, validSet)] = Boolean(unlocked);
    saveDb(db);
    res.json({
      unlocked: Boolean(unlocked),
      sets: buildSetSummaries(db, validStream, subject, medium),
    });
  });

  // Owner-Exclusive: Lock / Unlock Entire Syllabus Unit
  app.patch('/api/owner/units/lock', (req, res) => {
    if (!requireOwner(req, res)) return;
    const { subject, unit, unlocked } = req.body as {
      subject?: string;
      unit?: string;
      unlocked?: boolean;
    };
    if (!subject || !unit) {
      return res.status(400).json({ error: 'Subject and unit are required.' });
    }
    const db = loadDb();
    db.unitLocks = db.unitLocks || {};
    db.unitLocks[unitLockKey(subject, unit)] = Boolean(unlocked);
    saveDb(db);
    res.json({
      subject,
      unit,
      unlocked: isUnitUnlocked(db, subject, unit),
      unitLocks: db.unitLocks,
    });
  });

  // Owner-Exclusive: Auto-Fill / AI Bulk 500-MCQ Generator (Sinhala / English / Tamil)
  app.post('/api/owner/taq/auto-fill', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const { stream, subject, medium, unit, setNumber, count } = req.body as {
      stream?: StreamId;
      subject?: string;
      medium?: Medium;
      unit?: string;
      setNumber?: number;
      count?: number;
    };

    if (!stream || !subject || !medium) {
      return res.status(400).json({ error: 'Stream, subject, and medium are required.' });
    }
    const validSet = Math.max(1, Math.min(TAQ_SETS_PER_SUBJECT, Number(setNumber) || 1));
    const batchCount = Math.max(1, Math.min(20, Number(count) || 10));
    const targetUnit = unit && unit.trim() ? unit.trim() : getSetUnit(subject, validSet);

    try {
      const generated = await generateTaqMcqsWithGemini({
        stream,
        subject,
        medium,
        unit: targetUnit,
        setNumber: validSet,
        count: batchCount,
      });
      const db = loadDb();
      const now = Date.now();
      const saved: QuestionRecord[] = generated.map((item, idx) => {
        const rec: QuestionRecord = {
          ...item,
          id: `taq-own-${stream}-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        };
        db.questions.unshift(rec);
        return rec;
      });
      saveDb(db);

      const sets = buildSetSummaries(db, stream, subject, medium);
      res.json({
        generatedCount: saved.length,
        questions: saved,
        sets,
        totalAvailable: sets.reduce((sum, s) => sum + s.availableCount, 0),
        totalCapacity: TAQ_TOTAL_CAPACITY,
      });
    } catch (err) {
      console.error('Owner TAQ auto-fill error:', err);
      res.status(502).json({
        error: 'Could not generate MCQs right now. Check GEMINI_API_KEY configuration and retry.',
      });
    }
  });

  // Strict Access Check on Single Paper
  app.get('/api/student/paper/:paperId', (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    const { student, db } = ctx;
    const paper = db.papers.find((p) => p.id === req.params.paperId);
    if (!paper) {
      return res.status(404).json({ error: 'Paper not found.' });
    }
    if (paper.stream !== student.stream || !student.subjects.includes(paper.subject)) {
      return res.status(403).json({
        error: 'Access Denied: Locked to your registered A/L Stream and 3 selected subjects.',
      });
    }
    res.json({ paper });
  });

  // Verify access attempt against locked stream (explicit UI security test)
  app.get('/api/student/stream-check/:streamId', (req, res) => {
    const ctx = requireStudent(req, res);
    if (!ctx) return;
    if (req.params.streamId !== ctx.student.stream) {
      return res.status(403).json({
        allowed: false,
        error: 'Access Denied: Locked to your registered A/L Stream',
      });
    }
    res.json({ allowed: true, stream: ctx.student.stream });
  });

  // AI Visual Tutor ("AI Guru") — Stream-Locked & Zero Raw Code/LaTeX
  app.post('/api/ai/tutor', async (req, res) => {
    const payload = getAuthPayload(req);
    if (!payload) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const db = loadDb();
    let allowedStream: StreamId | null = null;
    let allowedSubjects: string[] = [];

    if (payload.role === 'student') {
      const student = db.students.find((s) => s.studentId === payload.sub);
      if (!student || student.status === 'banned') {
        return res.status(403).json({ error: 'Student account is not active.' });
      }
      allowedStream = student.stream;
      allowedSubjects = student.subjects;
    }

    const { question, subject, language, imageBase64, imageMimeType, streamOverride } = req.body as {
      question?: string;
      subject?: string;
      language?: 'en' | 'si';
      imageBase64?: string;
      imageMimeType?: string;
      streamOverride?: StreamId;
    };

    if (!question?.trim() && !imageBase64) {
      return res.status(400).json({ error: 'Please type a question or upload a photo of a question.' });
    }

    if (payload.role === 'student' && subject && !allowedSubjects.includes(subject)) {
      return res.status(403).json({
        error: 'Access Denied: AI Guru is locked to your registered 3 A/L subjects.',
      });
    }

    const activeStream = allowedStream || streamOverride || 'science';
    const activeSubject = subject || allowedSubjects[0] || 'General A/L';
    const lang = language === 'si' ? 'si' : 'en';

    const systemInstruction = `You are "AI Guru", the official Sri Lankan G.C.E. Advanced Level (A/L) Visual Tutor inside Lanka A/L Vault.

CRITICAL SUBJECT LOCK:
- Active Stream: ${activeStream.toUpperCase()}
- Allowed Subjects ONLY: ${payload.role === 'student' ? allowedSubjects.join(', ') : 'All 4 A/L streams (Owner mode)'}
- If a student asks about a topic clearly outside their allowed 3 subjects, politely refuse and remind them that AI Guru is locked to their registered A/L subjects.

CRITICAL ZERO-RAW-CODE & ZERO-RAW-LATEX RULE:
- NEVER output raw programming code, HTML tags in prose, or raw LaTeX syntax (no dollar signs, no \\frac, no \\sqrt, no \\theta).
- Write ALL mathematical equations, physics formulas, and chemical expressions using clean readable Unicode characters: ½, ¼, ², ³, ⁴, ⁻¹, ⁻², √, θ, α, β, Δ, λ, μ, π, →, ⇌, ≤, ≥, ×, ÷, and subscript digits ₀₁₂₃₄₅₆₇₈₉.

VISUAL DIAGRAM RULE:
- Whenever a diagram, graph, free-body diagram, logic gate, flowchart, supply-demand curve, or concept map helps explain the answer, include a clean, self-contained inline SVG in the "svgDiagram" field (viewBox="0 0 420 220", dark slate background "#0F172A", crisp readable text labels, colors #3B82F6 blue, #10B981 emerald, #F59E0B amber, #E2E8F0 text). Never include <script> tags or event handlers inside the SVG.

LANGUAGE:
- Respond in ${lang === 'si' ? 'clear, natural Sinhala (සිංහල) with standard English scientific symbols where helpful' : 'clear, simple, student-friendly English aligned with the Sri Lankan A/L marking scheme'}.`;

    try {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (imageBase64 && imageMimeType) {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: cleanBase64,
          },
        });
      }
      parts.push({
        text: `Subject: ${activeSubject}\nStudent question: ${question?.trim() || 'Please solve and explain the uploaded question photo step by step with a visual diagram.'}`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: 'Concise 1-2 sentence key answer summary without LaTeX.' },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Simple step-by-step syllabus-aligned explanation without raw code or LaTeX.',
              },
              diagramTitle: { type: Type.STRING, description: 'Short title for the SVG diagram, or empty string if none.' },
              svgDiagram: { type: Type.STRING, description: 'Clean inline <svg viewBox="0 0 420 220">...</svg> diagram, or empty string if not helpful.' },
              followUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Two short suggested follow-up study questions.',
              },
            },
            required: ['summary', 'steps', 'followUps'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary?: string;
        steps?: string[];
        diagramTitle?: string;
        svgDiagram?: string;
        followUps?: string[];
      };

      const cleanSvg = sanitizeSvg(parsed.svgDiagram);

      res.json({
        response: {
          summary: parsed.summary || 'Here is your step-by-step explanation.',
          steps: Array.isArray(parsed.steps) && parsed.steps.length > 0 ? parsed.steps : ['Review the key formula and apply the given values step by step.'],
          svgDiagram: cleanSvg,
          diagramTitle: cleanSvg ? (parsed.diagramTitle || `${activeSubject} Visual Diagram`) : null,
          subjectTag: activeSubject,
          language: lang,
          followUps: Array.isArray(parsed.followUps) ? parsed.followUps.slice(0, 3) : [],
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Guru right now.';
      console.error('AI Guru error:', msg);
      res.status(502).json({
        error: 'AI Guru could not complete this request right now. Please verify the Gemini API key in Settings > Secrets and try again.',
      });
    }
  });

  // Owner: Full Dashboard Data
  app.get('/api/owner/overview', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const { secretStatus } = resolveEffectiveSettings(db.settings);
    res.json({
      students: db.students.map(sanitizeStudent),
      papers: db.papers,
      questions: db.questions,
      settings: db.settings,
      telegramLogs: db.telegramLogs,
      unitLocks: db.unitLocks || {},
      taqSetLocks: db.taqSetLocks || {},
      syllabusUnits: Object.fromEntries(
        Array.from(
          new Set([
            'Combined Maths', 'Physics', 'Chemistry', 'Biology', 'ICT',
            'Accounting', 'Economics', 'Business Studies',
            'Engineering Tech', 'Bio Systems Tech', 'Science for Tech',
            'Sinhala', 'Political Science', 'Geography', 'History',
            'Buddhist Civilization', 'Media', 'Logic',
          ])
        ).map((subj) => [subj, getUnitsForSubject(subj)])
      ),
      secretStatus,
    });
  });

  // --- Trilingual Academic Translation Helper (Sinhala -> English & Tamil via gemini-2.5-flash) ---
  interface TrilingualTranslation {
    english: {
      prompt: string;
      options?: string[];
      structuredAnswer?: string;
      explanation?: string;
    };
    tamil: {
      prompt: string;
      options?: string[];
      structuredAnswer?: string;
      explanation?: string;
    };
  }

  async function translateSinhalaQuestionTrilingual(q: {
    prompt: string;
    options?: string[];
    structuredAnswer?: string;
    explanation: string;
    subject: string;
    unit: string;
    type: string;
  }): Promise<TrilingualTranslation | null> {
    try {
      const prompt = `Trilingual A/L Exam Translation Task:
Translate the following Sri Lankan G.C.E. Advanced Level (A/L) examination question from Sinhala into both standard A/L English Medium and standard A/L Tamil Medium.

Subject: ${q.subject}
Unit: ${q.unit}
Question Type: ${q.type}

Question Prompt (Sinhala):
${q.prompt}

${q.options && q.options.length > 0 ? `MCQ Options (Sinhala):\n${q.options.map((opt, i) => `(${i + 1}) ${opt}`).join('\n')}` : ''}

${q.structuredAnswer ? `Structured/Essay Answer (Sinhala):\n${q.structuredAnswer}` : ''}

${q.explanation ? `Explanation / Marking Scheme (Sinhala):\n${q.explanation}` : ''}

Strict Academic Translation Rules:
1. Provide accurate, professional Sri Lankan A/L textbook-standard translations for both English and Tamil.
2. Preserve all scientific terms, chemical formulas (e.g. H₂SO₄, CO₂, KMnO₄), mathematical notations (e.g. dy/dx, ∫, √, ², ³, θ, λ, π, Δ), SI units (e.g. m s⁻¹, kg, N, J, W, mol dm⁻³), and numbers exactly.
3. For MCQ options, translate each option in the exact same index order (1)-(5).
4. Translate the explanation / marking scheme answer accurately.
5. Return strict valid JSON matching the schema.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an authoritative Sri Lankan G.C.E. A/L bilingual examination translator and proofreader. Translate accurately from Sinhala to English and Tamil, preserving all scientific symbols, chemical formulas, equations, and option order.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              english: {
                type: Type.OBJECT,
                properties: {
                  prompt: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  structuredAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['prompt', 'explanation'],
              },
              tamil: {
                type: Type.OBJECT,
                properties: {
                  prompt: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  structuredAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['prompt', 'explanation'],
              },
            },
            required: ['english', 'tamil'],
          },
        },
      });

      const text = response.text?.trim();
      if (!text) return null;
      return JSON.parse(text) as TrilingualTranslation;
    } catch (err) {
      console.error('[Trilingual Translation Error]', err);
      return null;
    }
  }

  // Owner: Add Question (saves only in selected medium; allows image-only Sinhala questions without auto-translating)
  app.post('/api/owner/questions', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const body = req.body as Partial<QuestionRecord>;
    const cleanPrompt = String(body.prompt || '').trim();
    const cleanExplanation = String(body.explanation || '').trim();
    const cleanDiagramImg = body.diagramImageUrl ? String(body.diagramImageUrl).trim() : undefined;
    const rawMedium = (body.medium || 'English') as Medium;

    if (!body.stream || !body.subject || !body.unit || !body.type) {
      return res.status(400).json({ error: 'Stream, subject, unit, and type are required.' });
    }
    if (!cleanPrompt && !cleanDiagramImg) {
      return res.status(400).json({ error: 'Please provide either a question prompt or upload a question image.' });
    }
    if (rawMedium !== 'Sinhala' && !cleanPrompt) {
      return res.status(400).json({ error: 'Question prompt is required.' });
    }
    if (!cleanDiagramImg && !cleanExplanation) {
      return res.status(400).json({ error: 'Explanation is required when no question image is uploaded.' });
    }

    const db = loadDb();
    const cleanOptions =
      body.type === 'mcq'
        ? (body.options || ['', '', '', '', '']).slice(0, 5).map((o) => String(o || '').trim())
        : undefined;
    const cleanAnswer =
      body.type === 'structured' || body.type === 'essay'
        ? String(body.structuredAnswer || '').trim()
        : undefined;

    const newQ: QuestionRecord = {
      id: `q-${Date.now()}-${crypto.randomInt(100, 999)}`,
      stream: body.stream,
      subject: body.subject,
      unit: body.unit,
      year: Number(body.year) || 2025,
      medium: rawMedium,
      type: body.type,
      prompt: cleanPrompt,
      options: cleanOptions,
      correctOptionIndex: body.type === 'mcq' ? Number(body.correctOptionIndex ?? 0) : undefined,
      structuredAnswer: cleanAnswer,
      explanation: cleanExplanation,
      diagramImageUrl: cleanDiagramImg || undefined,
      diagramSvg: sanitizeSvg(body.diagramSvg) || undefined,
      explanationDiagramSvg: sanitizeSvg(body.explanationDiagramSvg) || undefined,
      paperPart: body.paperPart || undefined,
      isPastPaper: body.isPastPaper ?? true,
      createdAt: new Date().toISOString(),
    };

    db.questions.unshift(newQ);
    saveDb(db);
    res.status(201).json({
      question: newQ,
      createdCount: 1,
      questions: [newQ],
      trilingual: false,
    });
  });

  // Owner: Translate a saved Sinhala question (using AI vision on its image when available) into English or Tamil and save it
  app.post('/api/owner/questions/:id/translate', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const { targetLanguage } = (req.body || {}) as { targetLanguage?: 'English' | 'Tamil' };
    if (targetLanguage !== 'English' && targetLanguage !== 'Tamil') {
      return res.status(400).json({ error: 'targetLanguage must be "English" or "Tamil".' });
    }

    const db = loadDb();
    const sourceQ = db.questions.find((q) => q.id === req.params.id);
    if (!sourceQ) {
      return res.status(404).json({ error: 'Question not found.' });
    }

    if (!sourceQ.diagramImageUrl && !sourceQ.prompt?.trim()) {
      return res.status(400).json({ error: 'This question has neither an image nor text to translate.' });
    }

    const contentParts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (sourceQ.diagramImageUrl) {
      const dataUrlMatch = sourceQ.diagramImageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (dataUrlMatch) {
        contentParts.push({
          inlineData: {
            mimeType: dataUrlMatch[1],
            data: dataUrlMatch[2],
          },
        });
      } else {
        return res.status(400).json({ error: 'Unsupported question image format. Please upload a JPG, PNG, or WebP image.' });
      }
    }

    const hasImage = contentParts.length > 0;
    const textContextParts: string[] = [];
    if (sourceQ.prompt?.trim()) {
      textContextParts.push(`Existing Question Text (Sinhala):\n${sourceQ.prompt.trim()}`);
    }
    if (sourceQ.options && sourceQ.options.some((o) => o.trim())) {
      textContextParts.push(
        `Existing MCQ Options (Sinhala):\n${sourceQ.options.map((o, i) => `(${i + 1}) ${o}`).join('\n')}`
      );
    }
    if (sourceQ.explanation?.trim()) {
      textContextParts.push(`Existing Explanation (Sinhala):\n${sourceQ.explanation.trim()}`);
    }

    const instruction = `Sri Lankan G.C.E. A/L Exam Vision & Translation Task:
${hasImage
  ? `Carefully read the Sinhala question and all 5 MCQ options (1)-(5) shown in the attached image.`
  : `Read the Sinhala question and options below.`}
Translate the question text and all 5 options accurately into standard Sri Lankan G.C.E. A/L **${targetLanguage}** Medium.

Subject: ${sourceQ.subject}
Unit: ${sourceQ.unit}
Question Type: ${sourceQ.type}
${textContextParts.length > 0 ? `\n${textContextParts.join('\n\n')}` : ''}

Strict Rules:
1. Extract and translate the full question prompt faithfully into ${targetLanguage}.
2. For MCQ questions, extract and translate all 5 options in the exact order (1) to (5) as an array of 5 strings. Do NOT include "(1)"/"1." prefixes inside the option strings.
3. Preserve all numbers, symbols, units, chemical formulas (e.g., H₂SO₄, CO₂), and mathematical notations accurately.
4. If an explanation or marking note is provided, translate it into ${targetLanguage}; otherwise return an empty string for explanation.
5. Return strict valid JSON matching the schema.`;

    contentParts.push({ text: instruction });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts: contentParts }],
        config: {
          systemInstruction:
            `You are an authoritative Sri Lankan G.C.E. A/L examiner and translator specializing in reading Sinhala exam paper images and translating them accurately into ${targetLanguage}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              explanation: { type: Type.STRING },
            },
            required: ['prompt', 'options'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: `AI returned an empty response while translating to ${targetLanguage}.` });
      }

      const parsed = JSON.parse(rawText) as {
        prompt?: string;
        options?: string[];
        explanation?: string;
      };

      const translatedPrompt = String(parsed.prompt || '').trim();
      const rawOptions = Array.isArray(parsed.options)
        ? parsed.options.map((o) => String(o || '').trim())
        : [];
      const translatedOptions =
        sourceQ.type === 'mcq'
          ? Array.from({ length: 5 }, (_, i) => rawOptions[i] || '')
          : undefined;
      const translatedExplanation = String(parsed.explanation || '').trim();

      if (!translatedPrompt) {
        return res.status(502).json({ error: `Could not read the question text from the image for ${targetLanguage}.` });
      }

      const existingIdx = db.questions.findIndex(
        (q) => q.sourceQuestionId === sourceQ.id && q.medium === targetLanguage
      );
      const nowIso = new Date().toISOString();

      let savedQ: QuestionRecord;
      let updated = false;

      if (existingIdx !== -1) {
        savedQ = {
          ...db.questions[existingIdx],
          stream: sourceQ.stream,
          subject: sourceQ.subject,
          unit: sourceQ.unit,
          year: sourceQ.year,
          type: sourceQ.type,
          prompt: translatedPrompt,
          options: translatedOptions,
          correctOptionIndex: sourceQ.correctOptionIndex,
          explanation: translatedExplanation || db.questions[existingIdx].explanation || '',
          diagramImageUrl: sourceQ.diagramImageUrl,
        };
        db.questions[existingIdx] = savedQ;
        updated = true;
      } else {
        const suffix = targetLanguage === 'English' ? 'en' : 'ta';
        savedQ = {
          ...sourceQ,
          id: `q-${Date.now()}-${crypto.randomInt(100, 999)}-${suffix}`,
          medium: targetLanguage,
          prompt: translatedPrompt,
          options: translatedOptions,
          explanation: translatedExplanation,
          sourceQuestionId: sourceQ.id,
          createdAt: nowIso,
        };
        db.questions.unshift(savedQ);
      }

      saveDb(db);
      return res.status(updated ? 200 : 201).json({ question: savedQ, updated });
    } catch (err) {
      console.error(`[Vision Translate to ${targetLanguage} Error]`, err);
      const message = err instanceof Error ? err.message : 'Translation failed.';
      return res.status(500).json({ error: `Failed to translate question to ${targetLanguage}: ${message}` });
    }
  });

  // Owner: Bulk Publish Verified Questions into Syllabus Units (with Trilingual Auto-Translation for Sinhala questions)
  app.post('/api/owner/questions/bulk', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const { questions } = req.body as { questions?: Array<Partial<QuestionRecord>> };
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'No questions provided to publish.' });
    }
    const db = loadDb();
    const nowIso = new Date().toISOString();
    const saved: QuestionRecord[] = [];

    const sinhalaIndexes: number[] = [];
    const createdPrimary: QuestionRecord[] = [];

    for (let i = 0; i < questions.length; i += 1) {
      const body = questions[i];
      if (!body || !body.prompt || !body.subject || !body.unit) continue;
      const qMed = (body.medium || 'English') as Medium;
      const newQ: QuestionRecord = {
        id: `q-${crypto.randomBytes(5).toString('hex')}-${i}`,
        stream: (body.stream || 'science') as StreamId,
        subject: body.subject,
        unit: body.unit,
        year: Number(body.year) || 2025,
        medium: qMed,
        type: body.type === 'essay' ? 'essay' : body.type === 'structured' ? 'structured' : 'mcq',
        taqSet: body.taqSet ? Number(body.taqSet) : undefined,
        prompt: String(body.prompt).trim(),
        options:
          body.type === 'mcq' && Array.isArray(body.options)
            ? body.options.slice(0, 5).map((o) => String(o || '').trim())
            : undefined,
        correctOptionIndex:
          body.type === 'mcq'
            ? Math.max(0, Math.min(4, Number(body.correctOptionIndex ?? 0)))
            : undefined,
        structuredAnswer:
          body.type === 'structured' || body.type === 'essay'
            ? String(body.structuredAnswer || body.explanation || '').trim()
            : undefined,
        explanation: String(body.explanation || '').trim(),
        diagramImageUrl: body.diagramImageUrl || undefined,
        diagramSvg: sanitizeSvg(body.diagramSvg) || undefined,
        explanationDiagramSvg: sanitizeSvg(body.explanationDiagramSvg) || undefined,
        paperPart: body.paperPart,
        isPastPaper: true,
        createdAt: nowIso,
      };

      createdPrimary.push(newQ);
      if (qMed === 'Sinhala') {
        sinhalaIndexes.push(createdPrimary.length - 1);
      }
    }

    // Auto-translate Sinhala questions into English & Tamil in parallel chunks
    const translatedVariants: QuestionRecord[] = [];
    if (sinhalaIndexes.length > 0) {
      const CONCURRENCY = 3;
      for (let s = 0; s < sinhalaIndexes.length; s += CONCURRENCY) {
        const sliceIdxs = sinhalaIndexes.slice(s, s + CONCURRENCY);
        await Promise.allSettled(
          sliceIdxs.map(async (pIdx) => {
            const baseQ = createdPrimary[pIdx];
            try {
              const trilingual = await translateSinhalaQuestionTrilingual({
                prompt: baseQ.prompt,
                options: baseQ.options,
                structuredAnswer: baseQ.structuredAnswer,
                explanation: baseQ.explanation,
                subject: baseQ.subject,
                unit: baseQ.unit,
                type: baseQ.type,
              });

              if (trilingual) {
                const enQ: QuestionRecord = {
                  ...baseQ,
                  id: `q-${crypto.randomBytes(5).toString('hex')}-${pIdx}-en`,
                  medium: 'English',
                  prompt: trilingual.english.prompt || baseQ.prompt,
                  options:
                    baseQ.options && trilingual.english.options && trilingual.english.options.length > 0
                      ? trilingual.english.options
                      : baseQ.options,
                  structuredAnswer: trilingual.english.structuredAnswer || baseQ.structuredAnswer,
                  explanation: trilingual.english.explanation || baseQ.explanation,
                  createdAt: new Date().toISOString(),
                };

                const taQ: QuestionRecord = {
                  ...baseQ,
                  id: `q-${crypto.randomBytes(5).toString('hex')}-${pIdx}-ta`,
                  medium: 'Tamil',
                  prompt: trilingual.tamil.prompt || baseQ.prompt,
                  options:
                    baseQ.options && trilingual.tamil.options && trilingual.tamil.options.length > 0
                      ? trilingual.tamil.options
                      : baseQ.options,
                  structuredAnswer: trilingual.tamil.structuredAnswer || baseQ.structuredAnswer,
                  explanation: trilingual.tamil.explanation || baseQ.explanation,
                  createdAt: new Date().toISOString(),
                };

                translatedVariants.push(enQ, taQ);
              }
            } catch (tErr) {
              console.error(`[Trilingual Bulk Translation Error on question ${baseQ.id}]`, tErr);
            }
          })
        );
      }
    }

    const allToSave = [...createdPrimary, ...translatedVariants];
    for (const q of allToSave) {
      db.questions.unshift(q);
      saved.push(q);
    }

    saveDb(db);
    res.status(201).json({
      savedCount: saved.length,
      questions: saved,
      trilingualCount: translatedVariants.length,
      primaryCount: createdPrimary.length,
    });
  });

  // Owner: Edit Question
  app.put('/api/owner/questions/:id', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const idx = db.questions.findIndex((q) => q.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Question not found.' });
    }
    const body = req.body as Partial<QuestionRecord>;
    const existing = db.questions[idx];
    db.questions[idx] = {
      ...existing,
      ...body,
      id: existing.id,
      diagramSvg: body.diagramSvg !== undefined ? (sanitizeSvg(body.diagramSvg) || undefined) : existing.diagramSvg,
      explanationDiagramSvg:
        body.explanationDiagramSvg !== undefined
          ? (sanitizeSvg(body.explanationDiagramSvg) || undefined)
          : existing.explanationDiagramSvg,
    };
    saveDb(db);
    res.json({ question: db.questions[idx] });
  });

  // Owner: Delete Question
  app.delete('/api/owner/questions/:id', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const before = db.questions.length;
    db.questions = db.questions.filter((q) => q.id !== req.params.id);
    if (db.questions.length === before) {
      return res.status(404).json({ error: 'Question not found.' });
    }
    saveDb(db);
    res.json({ deleted: true });
  });

  // Owner: Toggle Paper Download Lock/Unlock
  app.patch('/api/owner/papers/:id/download', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const paper = db.papers.find((p) => p.id === req.params.id);
    if (!paper) {
      return res.status(404).json({ error: 'Paper not found.' });
    }
    paper.downloadAllowed = Boolean(req.body?.downloadAllowed);
    saveDb(db);
    res.json({ paper });
  });

  // Owner: Upload Past Paper PDF Record
  app.post('/api/owner/papers', (req, res) => {
    if (!requireOwner(req, res)) return;
    const { title, stream, subject, year, medium, category, pdfDataUrl, downloadAllowed } = req.body as {
      title?: string;
      stream?: StreamId;
      subject?: string;
      year?: number;
      medium?: 'English' | 'Sinhala' | 'Tamil';
      category?: 'Paper I (MCQ)' | 'Paper II (Structured & Essay)' | 'Marking Scheme';
      pdfDataUrl?: string;
      downloadAllowed?: boolean;
    };
    if (!title?.trim() || !stream || !subject) {
      return res.status(400).json({ error: 'Paper title, stream, and subject are required.' });
    }
    const db = loadDb();
    const newPaper = {
      id: `paper-${Date.now()}`,
      title: title.trim(),
      stream,
      subject,
      year: Number(year) || 2025,
      medium: medium || 'English',
      category: category || 'Paper I (MCQ)',
      durationMinutes: category === 'Marking Scheme' ? 0 : 120,
      totalMarks: category === 'Paper I (MCQ)' ? 50 : 100,
      downloadAllowed: Boolean(downloadAllowed ?? db.settings.defaultDownloadAllowed),
      uploadedAt: new Date().toISOString().slice(0, 10),
      pdfDataUrl: pdfDataUrl || undefined,
      pages: [
        {
          heading: title.trim(),
          body: [
            pdfDataUrl
              ? 'PDF document uploaded and protected with dynamic Student ID & NIC watermarks.'
              : 'Text archive saved for stream-locked access.',
          ],
        },
      ],
    };
    db.papers.unshift(newPaper);
    saveDb(db);
    res.status(201).json({ paper: newPaper });
  });

  // Owner: Ban/Unban Student
  app.patch('/api/owner/students/:studentId/status', (req, res) => {
    if (!requireOwner(req, res)) return;
    const { status } = req.body as { status?: 'active' | 'banned' };
    if (status !== 'active' && status !== 'banned') {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const db = loadDb();
    const student = db.students.find((s) => s.studentId === req.params.studentId);
    if (!student) {
      return res.status(404).json({ error: 'Student not found.' });
    }
    student.status = status;
    saveDb(db);
    res.json({ student: sanitizeStudent(student) });
  });

  // Owner: Save Integration Settings
  app.put('/api/owner/settings', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const incoming = req.body as Partial<AdminSettings>;
    db.settings = {
      ...db.settings,
      ...incoming,
    };
    saveDb(db);
    res.json({ settings: db.settings });
  });

  // Owner: Test Telegram Alert
  app.post('/api/owner/settings/test-telegram', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const sample = db.students[0] ? sanitizeStudent(db.students[0]) : {
      studentId: 'LAV-2027-TEST',
      fullName: 'Test Student',
      address: 'Colombo 07',
      nic: '200700000001',
      whatsapp: '0770000000',
      mobile: '0770000000',
      email: 'test@lankaalvault.lk',
      schoolName: 'Royal College Colombo',
      district: 'Colombo',
      examYear: '2027 A/L',
      medium: 'Sinhala' as Medium,
      stream: 'science' as StreamId,
      subjects: ['Combined Maths', 'Physics', 'Chemistry'],
      status: 'active' as const,
      verifiedVia: 'telegram' as OtpChannel,
      createdAt: new Date().toISOString(),
    };
    const result = await sendTelegramAlert(db.settings, sample);
    db.telegramLogs.unshift({
      id: `tg-test-${Date.now()}`,
      studentId: sample.studentId,
      studentName: `${sample.fullName} (Connection Test)`,
      messagePreview: result.messagePreview,
      sentAt: new Date().toISOString(),
      deliveryStatus: result.status,
      detail: result.detail,
    });
    saveDb(db);
    res.json({ result, logs: db.telegramLogs });
  });

  // Owner: Test EmailJS OTP
  app.post('/api/owner/settings/test-emailjs', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const { testEmail } = req.body as { testEmail?: string };
    const db = loadDb();
    const { effective } = resolveEffectiveSettings(db.settings);
    if (!effective.emailJsServiceId || !effective.emailJsTemplateId || !effective.emailJsPublicKey) {
      return res.json({
        status: 'simulated',
        detail: 'EmailJS Service ID, Template ID, or Public Key not yet configured in Secrets or Admin Settings.',
      });
    }
    const target = (testEmail || effective.smtpFromEmail || 'owner@lankaalvault.lk').trim();
    const code = String(crypto.randomInt(100000, 999999));
    try {
      const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: effective.emailJsServiceId,
          template_id: effective.emailJsTemplateId,
          user_id: effective.emailJsPublicKey,
          template_params: {
            to_name: 'Vault Owner (Test)',
            to_email: target,
            otp_code: code,
          },
        }),
      });
      if (resp.ok) {
        return res.json({ status: 'delivered', detail: `Test OTP (${code}) delivered to ${target} via EmailJS.` });
      }
      const errText = await resp.text();
      return res.json({ status: 'failed', detail: `EmailJS HTTP ${resp.status}: ${errText.slice(0, 160)}` });
    } catch (err) {
      return res.json({
        status: 'failed',
        detail: err instanceof Error ? err.message : 'Network error calling EmailJS.',
      });
    }
  });

  // Owner: AI Auto-Parser (Gemini API — supports raw text AND uploaded PDF base64)
  app.post('/api/admin/ai-parse', async (req, res) => {
    if (!requireOwner(req, res)) return;
    const { rawText, pdfBase64, stream, subject, year, medium, paperPart } = req.body as {
      rawText?: string;
      pdfBase64?: string;
      stream?: StreamId;
      subject?: string;
      year?: number;
      medium?: 'English' | 'Sinhala' | 'Tamil';
      paperPart?: 'Paper I - 50 MCQs' | 'Paper II - Part A Structured' | 'Paper II - Part B Essay';
    };
    if (!rawText?.trim() && !pdfBase64) {
      return res.status(400).json({ error: 'Please upload a past paper PDF or paste raw text to extract questions.' });
    }

    try {
      const examYear = Number(year) || 2025;
      const targetSubject = subject || 'Physics';
      const targetMedium = medium || 'English';
      const targetPaperPart = paperPart || 'Paper I - 50 MCQs';
      const expectedType =
        targetPaperPart === 'Paper II - Part B Essay'
          ? 'essay'
          : targetPaperPart === 'Paper II - Part A Structured'
          ? 'structured'
          : 'mcq';
      const officialUnits = getUnitsForSubject(targetSubject);

      const cleanTextbookText = (input: string | undefined): string => {
        if (!input) return '';
        const subMap: Record<string, string> = {
          '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
          '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
        };
        const supMap: Record<string, string> = {
          '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
          '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
          '-': '⁻', '+': '⁺',
        };
        return input
          .replace(/```[\s\S]*?```/g, '')
          .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
          .replace(/\$([^$]+)\$/g, '$1')
          .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 / $2)')
          .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
          .replace(/\\rightleftharpoons|\\equilibrium/g, '⇌')
          .replace(/\\rightarrow|\\to/g, '→')
          .replace(/\\leftarrow/g, '←')
          .replace(/\\times/g, '×')
          .replace(/\\div/g, '÷')
          .replace(/\\theta/g, 'θ')
          .replace(/\\lambda/g, 'λ')
          .replace(/\\Delta/g, 'Δ')
          .replace(/\\mu/g, 'μ')
          .replace(/\\Omega/g, 'Ω')
          .replace(/\\pi/g, 'π')
          .replace(/\\alpha/g, 'α')
          .replace(/\\beta/g, 'β')
          .replace(/\\le|\\leq/g, '≤')
          .replace(/\\ge|\\geq/g, '≥')
          .replace(/\^\{?([-+0-9]+)\}?/g, (_, g: string) =>
            g.split('').map((ch) => supMap[ch] || ch).join('')
          )
          .replace(/([A-Za-z)\]])_\{?([0-9]+)\}?/g, (_, pre: string, g: string) =>
            pre + g.split('').map((ch) => subMap[ch] || ch).join('')
          )
          .replace(/<[^>]+>/g, '')
          .trim();
      };

      const safeSvgOrUndefined = (rawSvg?: string): string | undefined => {
        if (!rawSvg || !rawSvg.includes('<svg')) return undefined;
        return sanitizeSvg(rawSvg) || undefined;
      };

      const yearTag = `[${examYear} A/L]`;
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (pdfBase64) {
        const cleanBase64 = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64;
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: cleanBase64,
          },
        });
      }
      parts.push({
        text: `Fast extraction task: Read this Sri Lankan G.C.E. A/L ${targetSubject} (${examYear}, ${targetMedium} medium, ${targetPaperPart}) ${pdfBase64 ? 'PDF document' : 'raw text'}.

Official Syllabus Units for ${targetSubject} (assign each question to the EXACT matching string from this list):
${officialUnits.map((u) => `- ${u}`).join('\n')}

Strict Rules:
1. Extract ALL questions present in this ${targetPaperPart} paper quickly in one pass (with questionNumber, full prompt text, options (1)-(5) array for MCQs, 0-based correctOptionIndex for MCQs, structuredAnswer for Structured/Essay, and a concise explanation).
2. Set "type" to "${expectedType}".
3. Match each question to its EXACT official Syllabus Unit string from the list above.
4. Keep clean Unicode textbook notation (H₂SO₄, x², ⁻¹, √, ×, ÷, →, ⇌, ΔH, θ, λ, μ, Ω). ZERO raw LaTeX ($, $$, \\frac, \\sqrt) or HTML tags.
5. Keep each explanation ultra-concise (1 short sentence max) in ${targetMedium} language so all 50 questions extract rapidly in a single pass. Do NOT generate SVG markup.
${rawText?.trim() ? `\n\nRaw Text:\n${rawText.slice(0, 12000)}` : ''}`,
      });

      const systemInstruction =
        'You are an expert Sri Lankan G.C.E. A/L examiner. Extract ALL questions accurately in one fast pass, assign each to its exact official syllabus unit, provide accurate marking-scheme answers and 1-sentence concise explanations in the paper language, and return valid strict JSON only.';

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionNumber: { type: Type.INTEGER },
                unit: { type: Type.STRING },
                type: { type: Type.STRING, description: 'mcq, structured, or essay' },
                prompt: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctOptionIndex: { type: Type.INTEGER },
                structuredAnswer: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['unit', 'type', 'prompt'],
            },
          },
        },
        required: ['questions'],
      };

      const callWithTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error('PDF extraction timed out after 55 seconds. Please try a smaller PDF or retry.')),
            ms
          );
          promise
            .then((val) => {
              clearTimeout(timer);
              resolve(val);
            })
            .catch((err) => {
              clearTimeout(timer);
              reject(err);
            });
        });

      let response;
      try {
        response = await callWithTimeout(
          ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              maxOutputTokens: 65536,
            },
          }),
          55000
        );
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isNotFound = msg.includes('404') || msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('not supported');
        if (!isNotFound) throw primaryErr;
        // Fallback to fast low-latency Gemini 4 Hydrogen if 2.5-flash is unavailable
        response = await callWithTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
          55000
        );
      }

      type RawExtractedItem = {
        questionNumber?: number;
        unit: string;
        type: string;
        prompt: string;
        options?: string[];
        correctOptionIndex?: number;
        structuredAnswer?: string;
        explanation?: string;
      };

      const safeParseExtractedQuestions = (raw: string): { questions: RawExtractedItem[] } => {
        const cleaned = raw
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
          .trim();

        const tryParse = (candidate: string): { questions?: RawExtractedItem[] } | null => {
          try {
            const fixed = candidate.replace(/,\s*([}\]])/g, '$1');
            const obj = JSON.parse(fixed) as { questions?: RawExtractedItem[] };
            if (obj && Array.isArray(obj.questions)) return obj;
            if (Array.isArray(obj)) return { questions: obj as unknown as RawExtractedItem[] };
            return null;
          } catch {
            return null;
          }
        };

        // 1. Direct parse
        const direct = tryParse(cleaned);
        if (direct?.questions) return { questions: direct.questions };

        // 2. Slice from first '{' to last '}'
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          const sliced = tryParse(cleaned.slice(firstBrace, lastBrace + 1));
          if (sliced?.questions) return { questions: sliced.questions };
        }

        // 3. Partial-array recovery if truncated mid-response
        const arrStart = cleaned.indexOf('[');
        if (arrStart !== -1) {
          let searchFrom = cleaned.length - 1;
          while (searchFrom > arrStart) {
            const objEnd = cleaned.lastIndexOf('}', searchFrom);
            if (objEnd <= arrStart) break;
            const candidate = `{"questions":${cleaned.slice(arrStart, objEnd + 1)}]}`;
            const recovered = tryParse(candidate);
            if (recovered?.questions && recovered.questions.length > 0) {
              return { questions: recovered.questions };
            }
            searchFrom = objEnd - 1;
          }
        }

        return { questions: [] };
      };

      const parsed = safeParseExtractedQuestions(response.text ?? '{"questions":[]}');

      const extracted = (parsed.questions || []).map((item, idx) => {
        const cleanedPrompt = cleanTextbookText(item.prompt);
        const qNumPrefix =
          item.questionNumber && !cleanedPrompt.startsWith(`${item.questionNumber}.`)
            ? ''
            : '';
        const taggedPrompt = cleanedPrompt.includes(yearTag)
          ? `${qNumPrefix}${cleanedPrompt}`
          : `${qNumPrefix}${cleanedPrompt} ${yearTag}`;

        const rawUnitLower = (item.unit || '').trim().toLowerCase();
        const unitMatch =
          officialUnits.find((u) => u.toLowerCase() === rawUnitLower) ||
          officialUnits.find((u) => rawUnitLower.includes(u.split('·')[0].trim().toLowerCase())) ||
          officialUnits.find((u) => {
            const title = (u.split('·')[1] || '').trim().toLowerCase();
            return title.length > 3 && rawUnitLower.includes(title.split(' ')[0]);
          }) ||
          officialUnits[idx % officialUnits.length] ||
          'Unit 01 · General';

        const normalizedType: 'mcq' | 'structured' | 'essay' =
          item.type === 'essay'
            ? 'essay'
            : item.type === 'structured'
            ? 'structured'
            : expectedType;

        return {
          stream: stream || 'science',
          subject: targetSubject,
          unit: unitMatch,
          year: examYear,
          medium: targetMedium,
          type: normalizedType,
          paperPart: targetPaperPart,
          isPastPaper: true,
          prompt: taggedPrompt,
          options:
            normalizedType === 'mcq'
              ? (item.options || []).slice(0, 5).map((opt) => cleanTextbookText(opt))
              : undefined,
          correctOptionIndex:
            normalizedType === 'mcq'
              ? Math.min(4, Math.max(0, Number(item.correctOptionIndex ?? 0)))
              : undefined,
          structuredAnswer:
            normalizedType === 'structured' || normalizedType === 'essay'
              ? cleanTextbookText(item.structuredAnswer || item.explanation || '')
              : undefined,
          explanation: cleanTextbookText(item.explanation || ''),
        };
      });

      res.json({ questions: extracted, units: officialUnits, yearTag, paperPart: targetPaperPart });
    } catch (err) {
      if (isRateLimitError(err)) {
        return res.status(429).json({
          error: 'Gemini quota limit reached temporarily. Please wait ~35 seconds and retry PDF extraction.',
        });
      }
      const errMsg = err instanceof Error ? err.message : 'parse failed';
      console.warn('AI Parser error:', errMsg);
      res.status(502).json({
        error: errMsg.includes('timed out')
          ? errMsg
          : 'AI Auto-Parser could not process the file right now. Please verify the Gemini API key in Settings > Secrets.',
      });
    }
  });

  // Self-Healing AI Error Diagnosis endpoint (server-side Gemini call)
  app.post('/api/health/diagnose', async (req, res) => {
    const { errorMessage, stack, source } = req.body as {
      errorMessage?: string;
      stack?: string;
      source?: string;
    };
    const msg = String(errorMessage || 'Unknown error').slice(0, 400);
    const stk = String(stack || '').slice(0, 400);
    const src = String(source || 'app').slice(0, 60);

    const fallback = {
      diagnosisEn: 'A temporary runtime issue occurred. Local cache integrity was verified and you can safely resume.',
      diagnosisSi: 'තාවකාලික දෝෂයක් ඇතිවිය. දත්ත පරීක්ෂා කර ඇති අතර ඔබට ආරක්ෂිතව නැවත ආරම්භ කළ හැක.',
      action: 'reset_view',
    };

    if (!process.env.GEMINI_API_KEY) {
      return res.json(fallback);
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Diagnose this web app error briefly for a student/teacher.\nSource: ${src}\nError: ${msg}\nStack snippet: ${stk}`,
        config: {
          systemInstruction:
            'Return strict JSON only with diagnosisEn (1 plain sentence in English), diagnosisSi (1 plain sentence in Sinhala), and action (one of: clear_corrupt_storage, reset_view, retry_request).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosisEn: { type: Type.STRING },
              diagnosisSi: { type: Type.STRING },
              action: { type: Type.STRING },
            },
            required: ['diagnosisEn', 'diagnosisSi', 'action'],
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        diagnosisEn?: string;
        diagnosisSi?: string;
        action?: string;
      };
      return res.json({
        diagnosisEn: parsed.diagnosisEn || fallback.diagnosisEn,
        diagnosisSi: parsed.diagnosisSi || fallback.diagnosisSi,
        action:
          parsed.action === 'clear_corrupt_storage' || parsed.action === 'retry_request'
            ? parsed.action
            : 'reset_view',
      });
    } catch {
      return res.json(fallback);
    }
  });

  // Owner-Exclusive: 1-Click Server Database & Secrets Integrity Scan + Auto-Repair
  app.get('/api/owner/health-scan', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const checks: Array<{ label: string; status: 'ok' | 'fixed' | 'warn'; detail: string }> = [];
    let repairedCount = 0;
    let dirty = false;

    if (!db.taqSetLocks || typeof db.taqSetLocks !== 'object') {
      db.taqSetLocks = {};
      dirty = true;
      repairedCount += 1;
      checks.push({ label: 'TAQ Lock Registry', status: 'fixed', detail: 'Initialized missing TAQ lock map.' });
    } else {
      checks.push({
        label: 'TAQ Lock Registry',
        status: 'ok',
        detail: `${Object.keys(db.taqSetLocks).length} set lock rule(s) active.`,
      });
    }

    if (!db.unitLocks || typeof db.unitLocks !== 'object') {
      db.unitLocks = {};
      dirty = true;
      repairedCount += 1;
      checks.push({ label: 'Unit Lock Registry', status: 'fixed', detail: 'Initialized missing Unit lock map.' });
    } else {
      checks.push({
        label: 'Unit Lock Registry',
        status: 'ok',
        detail: `${Object.keys(db.unitLocks).length} unit lock rule(s) active.`,
      });
    }

    const beforeQ = db.questions.length;
    db.questions = db.questions.filter((q) => q && typeof q.id === 'string' && typeof q.prompt === 'string');
    if (db.questions.length < beforeQ) {
      dirty = true;
      repairedCount += beforeQ - db.questions.length;
      checks.push({
        label: 'Server Question Bank',
        status: 'fixed',
        detail: `Removed ${beforeQ - db.questions.length} malformed record(s).`,
      });
    } else {
      checks.push({
        label: 'Server Question Bank',
        status: 'ok',
        detail: `${db.questions.length} stored question record(s) verified.`,
      });
    }

    checks.push({
      label: 'Gemini AI API Key',
      status: process.env.GEMINI_API_KEY ? 'ok' : 'warn',
      detail: process.env.GEMINI_API_KEY
        ? 'Connected server-side (ready for PDF extraction & AI diagnosis).'
        : 'Missing GEMINI_API_KEY in Settings > Secrets.',
    });

    if (dirty) saveDb(db);
    res.json({ healthy: checks.every((c) => c.status !== 'warn'), checks, repairedCount });
  });

  // Owner-Exclusive: Instant Switch to Student App Preview (Real Owner Identity, All Streams Unlocked)
  app.post('/api/owner/preview-student-session', (req, res) => {
    const ownerPayload = requireOwner(req, res);
    if (!ownerPayload) return;
    const ownerDisplayName = ownerPayload.sub || OWNER_USERNAME || 'Owner';
    const previewStudent = buildOwnerPreviewStoredStudent(ownerDisplayName);
    const token = signToken({
      role: 'student',
      sub: ownerDisplayName,
      previewFromOwner: true,
    });
    res.json({
      role: 'student',
      token,
      student: sanitizeStudent(previewStudent),
      previewFromOwner: true,
    });
  });

  // Comments & Discussion (Unit & TAQ Set)
  app.get('/api/comments', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const scopeType = String(req.query.scopeType || 'unit');
    const scopeId = String(req.query.scopeId || '');
    const db = loadDb();
    const all = db.comments || [];
    const filtered = all
      .filter((c) => c.scopeType === scopeType && (!scopeId || c.scopeId === scopeId))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    res.json({ comments: filtered });
  });

  app.post('/api/comments', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const { scopeType, scopeId, parentId, text } = req.body as {
      scopeType?: 'unit' | 'taq';
      scopeId?: string;
      parentId?: string;
      text?: string;
    };
    if (!scopeId || !text || !text.trim()) {
      return res.status(400).json({ error: 'Comment text and scope are required.' });
    }

    const db = loadDb();
    db.comments = db.comments || [];

    let authorName = 'Admin / Owner';
    let authorBadge = 'Admin / Owner (Official)';
    let authorRole: 'student' | 'owner' = 'owner';

    if (payload.role === 'student') {
      const stu = db.students.find((s) => s.studentId === payload.sub);
      authorName = stu?.fullName || 'Student';
      const streamLabel = stu?.stream ? `${stu.stream.charAt(0).toUpperCase()}${stu.stream.slice(1)} Stream` : 'A/L Student';
      authorBadge = streamLabel;
      authorRole = 'student';
    }

    const newComment = {
      id: `cmt-${crypto.randomBytes(5).toString('hex')}`,
      scopeType: scopeType === 'taq' ? ('taq' as const) : ('unit' as const),
      scopeId: String(scopeId),
      parentId: parentId ? String(parentId) : undefined,
      authorId: payload.sub,
      authorName,
      authorRole,
      authorBadge,
      text: String(text).trim().slice(0, 1200),
      likes: [] as string[],
      createdAt: new Date().toISOString(),
    };
    db.comments.push(newComment);
    saveDb(db);
    res.status(201).json({ comment: newComment });
  });

  app.post('/api/comments/:id/like', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const db = loadDb();
    db.comments = db.comments || [];
    const target = db.comments.find((c) => c.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Comment not found.' });

    const has = target.likes.includes(payload.sub);
    target.likes = has
      ? target.likes.filter((id) => id !== payload.sub)
      : [...target.likes, payload.sub];
    saveDb(db);
    res.json({ comment: target });
  });

  app.get('/api/owner/comments', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const list = [...(db.comments || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ comments: list });
  });

  app.delete('/api/owner/comments/:id', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const before = (db.comments || []).length;
    db.comments = (db.comments || []).filter(
      (c) => c.id !== req.params.id && c.parentId !== req.params.id
    );
    if (db.comments.length === before) return res.status(404).json({ error: 'Comment not found.' });
    saveDb(db);
    res.json({ deleted: true });
  });

  // Unit-by-Unit Short Notes (Shared between Owner & Students)
  app.get('/api/short-notes', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const subject = String(req.query.subject || '');
    const unit = String(req.query.unit || '');
    const db = loadDb();
    const list = (db.shortNotes || [])
      .filter((n) => (!subject || n.subject === subject) && (!unit || n.unit === unit))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ notes: list });
  });

  app.post('/api/short-notes', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const { subject, unit, title, contentType, textContent, fileDataUrl, fileName } = req.body as {
      subject?: string;
      unit?: string;
      title?: string;
      contentType?: 'pdf' | 'image' | 'text';
      textContent?: string;
      fileDataUrl?: string;
      fileName?: string;
    };
    if (!subject || !unit || !title || !title.trim()) {
      return res.status(400).json({ error: 'Subject, unit, and title are required.' });
    }
    if (!textContent?.trim() && !fileDataUrl) {
      return res.status(400).json({ error: 'Please add note text or attach a PDF/image file.' });
    }

    const db = loadDb();
    db.shortNotes = db.shortNotes || [];

    let uploaderName = 'Admin / Owner (Official)';
    let uploaderRole: 'student' | 'owner' = 'owner';
    if (payload.role === 'student') {
      const stu = db.students.find((s) => s.studentId === payload.sub);
      uploaderName = stu?.fullName || 'Student';
      uploaderRole = 'student';
    }

    const newNote = {
      id: `note-${crypto.randomBytes(5).toString('hex')}`,
      subject: String(subject),
      unit: String(unit),
      title: String(title).trim().slice(0, 140),
      contentType: contentType === 'pdf' || contentType === 'image' ? contentType : ('text' as const),
      textContent: textContent ? String(textContent).trim().slice(0, 8000) : undefined,
      fileDataUrl: fileDataUrl && typeof fileDataUrl === 'string' ? fileDataUrl : undefined,
      fileName: fileName ? String(fileName).slice(0, 120) : undefined,
      uploaderId: payload.sub,
      uploaderName,
      uploaderRole,
      likes: [] as string[],
      createdAt: new Date().toISOString(),
    };
    db.shortNotes.unshift(newNote);
    saveDb(db);
    res.status(201).json({ note: newNote });
  });

  app.post('/api/short-notes/:id/like', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const db = loadDb();
    db.shortNotes = db.shortNotes || [];
    const target = db.shortNotes.find((n) => n.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Short note not found.' });

    const has = target.likes.includes(payload.sub);
    target.likes = has
      ? target.likes.filter((id) => id !== payload.sub)
      : [...target.likes, payload.sub];
    saveDb(db);
    res.json({ note: target });
  });

  app.delete('/api/owner/short-notes/:id', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const before = (db.shortNotes || []).length;
    db.shortNotes = (db.shortNotes || []).filter((n) => n.id !== req.params.id);
    if (db.shortNotes.length === before) return res.status(404).json({ error: 'Short note not found.' });
    saveDb(db);
    res.json({ deleted: true });
  });

  // ── 1 Email = 1 Device Change Requests & Telegram Owner Approval ──
  app.post('/api/auth/device-request', async (req, res) => {
    const { studentId, reason, newDeviceId, newDeviceLabel } = req.body as {
      studentId?: string;
      reason?: string;
      newDeviceId?: string;
      newDeviceLabel?: string;
    };
    if (!studentId || !reason?.trim() || !newDeviceId) {
      return res.status(400).json({ error: 'Student ID, device ID, and reason are required.' });
    }
    const db = loadDb();
    const student = db.students.find((s) => s.studentId === studentId);
    if (!student) return res.status(404).json({ error: 'Student account not found.' });

    db.deviceChangeRequests = db.deviceChangeRequests || [];
    const reqObj = {
      id: `devreq-${crypto.randomBytes(5).toString('hex')}`,
      studentId: student.studentId,
      studentName: student.fullName,
      email: student.email,
      newDeviceId: String(newDeviceId).slice(0, 120),
      newDeviceLabel: String(newDeviceLabel || 'New Device').slice(0, 140),
      reason: String(reason).trim().slice(0, 400),
      status: 'pending' as const,
      requestedAt: new Date().toISOString(),
    };
    db.deviceChangeRequests.unshift(reqObj);

    const { effective } = resolveEffectiveSettings(db.settings);
    const alertText = [
      '🔐 Lanka A/L Vault — New Device Login Request',
      `Student: ${student.fullName} (${student.studentId})`,
      `Email: ${student.email}`,
      `New Device: ${reqObj.newDeviceLabel}`,
      `Reason: ${reqObj.reason}`,
      '',
      'Approve or Reject from Owner Dashboard → Students & Security.',
    ].join('\n');

    let deliveryStatus: 'delivered' | 'simulated' | 'failed' = 'simulated';
    let detail = 'Telegram not configured — request saved inside Owner Dashboard.';
    if (effective.telegramBotToken && effective.ownerTelegramChatId) {
      try {
        const tgResp = await fetch(
          `https://api.telegram.org/bot${effective.telegramBotToken}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: effective.ownerTelegramChatId,
              text: alertText,
              reply_markup: {
                inline_keyboard: [
                  [
                    { text: 'Approve Device', callback_data: `approve:${reqObj.id}` },
                    { text: 'Reject', callback_data: `reject:${reqObj.id}` },
                  ],
                ],
              },
            }),
          }
        );
        if (tgResp.ok) {
          deliveryStatus = 'delivered';
          detail = `Sent device approval alert to Owner Telegram (${effective.ownerTelegramChatId})`;
        } else {
          deliveryStatus = 'failed';
          detail = `Telegram HTTP ${tgResp.status}`;
        }
      } catch (err) {
        deliveryStatus = 'failed';
        detail = err instanceof Error ? err.message : 'Telegram request error';
      }
    }

    db.telegramLogs.unshift({
      id: `tg-dev-${Date.now()}`,
      studentId: student.studentId,
      studentName: student.fullName,
      messagePreview: `Device Change Request: ${reqObj.reason.slice(0, 80)}`,
      sentAt: new Date().toISOString(),
      deliveryStatus,
      detail,
    });

    saveDb(db);
    res.status(201).json({ request: reqObj, telegramStatus: deliveryStatus });
  });

  app.get('/api/auth/device-request-status/:id', (req, res) => {
    const db = loadDb();
    const reqObj = (db.deviceChangeRequests || []).find((r) => r.id === req.params.id);
    if (!reqObj) return res.status(404).json({ error: 'Device request not found.' });

    if (reqObj.status === 'approved') {
      const student = db.students.find((s) => s.studentId === reqObj.studentId);
      if (student && student.status !== 'banned') {
        const token = signToken({ role: 'student', sub: student.studentId });
        return res.json({
          status: 'approved',
          token,
          student: sanitizeStudent(student),
        });
      }
    }
    res.json({ status: reqObj.status });
  });

  app.get('/api/owner/device-requests', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    res.json({ requests: db.deviceChangeRequests || [] });
  });

  app.post('/api/owner/device-requests/:id/resolve', (req, res) => {
    if (!requireOwner(req, res)) return;
    const { action } = req.body as { action?: 'approve' | 'reject' };
    const db = loadDb();
    const list = db.deviceChangeRequests || [];
    const reqObj = list.find((r) => r.id === req.params.id);
    if (!reqObj) return res.status(404).json({ error: 'Device request not found.' });

    reqObj.status = action === 'reject' ? 'rejected' : 'approved';
    reqObj.resolvedAt = new Date().toISOString();

    if (reqObj.status === 'approved') {
      const student = db.students.find((s) => s.studentId === reqObj.studentId);
      if (student) {
        student.boundDeviceId = reqObj.newDeviceId;
        student.boundDeviceLabel = reqObj.newDeviceLabel;
      }
    }
    saveDb(db);
    res.json({ request: reqObj });
  });

  // ── Biology-Only NIE Resource Books (PDF) ──
  app.get('/api/resource-books', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const db = loadDb();
    if (payload.role === 'student' && !payload.previewFromOwner) {
      const student = db.students.find((s) => s.studentId === payload.sub);
      if (!student || !student.subjects.includes('Biology')) {
        return res.status(403).json({ error: 'Biology Resource Books are restricted to Biology students.' });
      }
    }
    res.json({ books: db.resourceBooks || [] });
  });

  app.post('/api/owner/resource-books', (req, res) => {
    if (!requireOwner(req, res)) return;
    const { title, grade, unit, medium, fileDataUrl, fileName, sizeLabel } = req.body as {
      title?: string;
      grade?: 'Grade 12' | 'Grade 13' | 'Full Syllabus';
      unit?: string;
      medium?: Medium;
      fileDataUrl?: string;
      fileName?: string;
      sizeLabel?: string;
    };
    if (!title?.trim()) return res.status(400).json({ error: 'Resource book title is required.' });
    const db = loadDb();
    db.resourceBooks = db.resourceBooks || [];
    const book = {
      id: `rb-${crypto.randomBytes(5).toString('hex')}`,
      title: String(title).trim().slice(0, 160),
      grade: grade === 'Grade 13' || grade === 'Full Syllabus' ? grade : ('Grade 12' as const),
      unit: String(unit || 'All Units').trim().slice(0, 120),
      medium: medium === 'Sinhala' || medium === 'Tamil' ? medium : ('English' as const),
      fileDataUrl: typeof fileDataUrl === 'string' ? fileDataUrl : undefined,
      fileName: fileName ? String(fileName).slice(0, 140) : undefined,
      sizeLabel: sizeLabel ? String(sizeLabel).slice(0, 32) : undefined,
      uploadedAt: new Date().toISOString(),
    };
    db.resourceBooks.unshift(book);
    saveDb(db);
    res.status(201).json({ book });
  });

  app.delete('/api/owner/resource-books/:id', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const before = (db.resourceBooks || []).length;
    db.resourceBooks = (db.resourceBooks || []).filter((b) => b.id !== req.params.id);
    if (db.resourceBooks.length === before) return res.status(404).json({ error: 'Resource book not found.' });
    saveDb(db);
    res.json({ deleted: true });
  });

  // ── Full A/L Past Papers & Marking Schemes Library (Side-by-Side) ──
  app.get('/api/full-paper-pairs', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Authentication required.' });

    const db = loadDb();
    let list = db.fullPaperPairs || [];
    if (payload.role === 'student' && !payload.previewFromOwner) {
      const student = db.students.find((s) => s.studentId === payload.sub);
      if (student) {
        list = list.filter((p) => student.subjects.includes(p.subject));
      }
    }
    res.json({ pairs: list });
  });

  app.post('/api/owner/full-paper-pairs', (req, res) => {
    if (!requireOwner(req, res)) return;
    const {
      subject,
      year,
      paperPart,
      medium,
      title,
      paperPdfDataUrl,
      paperFileName,
      markingPdfDataUrl,
      markingFileName,
    } = req.body as {
      subject?: string;
      year?: number;
      paperPart?: 'Paper I' | 'Paper II' | 'Paper I & II';
      medium?: Medium;
      title?: string;
      paperPdfDataUrl?: string;
      paperFileName?: string;
      markingPdfDataUrl?: string;
      markingFileName?: string;
    };
    if (!subject || !year) {
      return res.status(400).json({ error: 'Subject and exam year are required.' });
    }
    if (!paperPdfDataUrl && !markingPdfDataUrl) {
      return res.status(400).json({ error: 'Please attach at least the Past Paper PDF or Marking Scheme PDF.' });
    }
    const db = loadDb();
    db.fullPaperPairs = db.fullPaperPairs || [];
    const safePart = paperPart === 'Paper II' || paperPart === 'Paper I & II' ? paperPart : 'Paper I';
    const pair = {
      id: `pair-${crypto.randomBytes(5).toString('hex')}`,
      subject: String(subject),
      year: Math.min(2026, Math.max(2011, Number(year))),
      paperPart: safePart as 'Paper I' | 'Paper II' | 'Paper I & II',
      medium: medium === 'Sinhala' || medium === 'Tamil' ? medium : ('English' as const),
      title: (title || `${subject} ${year} — ${safePart}`).trim().slice(0, 160),
      paperPdfDataUrl: typeof paperPdfDataUrl === 'string' ? paperPdfDataUrl : undefined,
      paperFileName: paperFileName ? String(paperFileName).slice(0, 140) : undefined,
      markingPdfDataUrl: typeof markingPdfDataUrl === 'string' ? markingPdfDataUrl : undefined,
      markingFileName: markingFileName ? String(markingFileName).slice(0, 140) : undefined,
      uploadedAt: new Date().toISOString(),
    };
    db.fullPaperPairs.unshift(pair);
    saveDb(db);
    res.status(201).json({ pair });
  });

  app.delete('/api/owner/full-paper-pairs/:id', (req, res) => {
    if (!requireOwner(req, res)) return;
    const db = loadDb();
    const before = (db.fullPaperPairs || []).length;
    db.fullPaperPairs = (db.fullPaperPairs || []).filter((p) => p.id !== req.params.id);
    if (db.fullPaperPairs.length === before) return res.status(404).json({ error: 'Paper pair not found.' });
    saveDb(db);
    res.json({ deleted: true });
  });

  // Mount Vite middleware in dev or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lanka A/L Vault server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
