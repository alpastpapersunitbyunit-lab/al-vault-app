export type StreamId = 'science' | 'commerce' | 'technology' | 'arts';
export type Medium = 'Sinhala' | 'English' | 'Tamil';
export type PaperCategory = 'Paper I (MCQ)' | 'Paper II (Structured & Essay)' | 'Marking Scheme';
export type PaperPart =
  | 'Paper I - 50 MCQs'
  | 'Paper II - Part A Structured'
  | 'Paper II - Part B Essay';
export type QuestionType = 'mcq' | 'structured' | 'essay';
export type UserRole = 'student' | 'owner';
export type OtpChannel = 'whatsapp' | 'email' | 'telegram';

export interface StreamDefinition {
  id: StreamId;
  name: string;
  shortName: string;
  sinhalaName: string;
  description: string;
  subjects: string[];
  accentColor: string;
}

export const STREAMS: StreamDefinition[] = [
  {
    id: 'science',
    name: 'Science (Bio / Maths)',
    shortName: 'Science',
    sinhalaName: 'විද්‍යා අංශය',
    description: 'Physical Science & Biological Science syllabus streams',
    subjects: ['Combined Maths', 'Physics', 'Chemistry', 'Biology', 'ICT'],
    accentColor: 'blue',
  },
  {
    id: 'commerce',
    name: 'Commerce',
    shortName: 'Commerce',
    sinhalaName: 'වාණිජ අංශය',
    description: 'Accounting, Economics, Business Studies & ICT',
    subjects: ['Accounting', 'Economics', 'Business Studies', 'ICT'],
    accentColor: 'emerald',
  },
  {
    id: 'technology',
    name: 'Technology (ET / BST)',
    shortName: 'Technology',
    sinhalaName: 'තාක්ෂණවේද අංශය',
    description: 'Engineering Technology & Bio Systems Technology',
    subjects: ['Engineering Tech', 'Bio Systems Tech', 'Science for Tech', 'ICT'],
    accentColor: 'cyan',
  },
  {
    id: 'arts',
    name: 'Arts',
    shortName: 'Arts',
    sinhalaName: 'කලා අංශය',
    description: 'Humanities, Social Sciences, Languages & Logic',
    subjects: [
      'Sinhala',
      'Political Science',
      'Geography',
      'History',
      'Economics',
      'Buddhist Civilization',
      'Media',
      'Logic',
    ],
    accentColor: 'amber',
  },
];

export const EXAM_YEARS = [2028, 2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015, 2014, 2013, 2012, 2011];
export const MEDIUMS: Medium[] = ['Sinhala', 'English', 'Tamil'];

export const SRI_LANKA_DISTRICTS = [
  'Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Matale', 'Nuwara Eliya',
  'Galle', 'Matara', 'Hambantota', 'Jaffna', 'Kilinochchi', 'Mannar',
  'Vavuniya', 'Mullaitivu', 'Batticaloa', 'Ampara', 'Trincomalee',
  'Kurunegala', 'Puttalam', 'Anuradhapura', 'Polonnaruwa', 'Badulla',
  'Monaragala', 'Ratnapura', 'Kegalle',
];

export interface StudentRecord {
  studentId: string; // e.g., LAV-2027-1001
  fullName: string;
  address: string;
  nic: string;
  whatsapp: string;
  mobile: string;
  email: string;
  schoolName: string;
  district: string;
  examYear: string; // e.g., "2027 A/L"
  medium: Medium;
  profilePicDataUrl?: string;
  stream: StreamId;
  subjects: string[]; // exactly 3
  status: 'active' | 'banned';
  verifiedVia: OtpChannel;
  createdAt: string;
  lastLoginAt?: string;
  boundDeviceId?: string;
  boundDeviceLabel?: string;
}

export interface PaperPage {
  heading: string;
  body: string[];
  formulaNote?: string;
}

export interface PaperRecord {
  id: string;
  title: string;
  stream: StreamId;
  subject: string;
  year: number;
  medium: Medium;
  category: PaperCategory;
  durationMinutes: number;
  totalMarks: number;
  downloadAllowed: boolean;
  uploadedAt: string;
  pdfDataUrl?: string;
  pages: PaperPage[];
}

export interface QuestionRecord {
  id: string;
  stream: StreamId;
  subject: string;
  unit: string;
  year: number;
  medium: Medium;
  type: QuestionType;
  prompt: string;
  options?: string[]; // 5 options for MCQ
  correctOptionIndex?: number; // 0..4
  structuredAnswer?: string;
  explanation: string;
  diagramImageUrl?: string;
  diagramSvg?: string;
  explanationDiagramSvg?: string;
  taqSet?: number; // 1..10 (50 MCQs per set = 500 per subject per medium)
  paperPart?: PaperPart;
  isPastPaper?: boolean;
  sourceQuestionId?: string;
  createdAt: string;
}

export interface TaqAttempt {
  studentId: string;
  questionId: string;
  stream: StreamId;
  subject: string;
  medium: Medium;
  selectedOptionIndex: number;
  correctOptionIndex: number;
  isCorrect: boolean;
  answeredAt: string;
}

export interface TaqSubjectStats {
  attempted: number;
  correct: number;
  points: number;
}

export interface TaqStudentStats {
  totalAttempted: number;
  totalCorrect: number;
  accuracy: number;
  totalPoints: number;
  rank: number;
  totalStudents: number;
  bySubject: Record<string, TaqSubjectStats>;
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  fullName: string;
  stream: StreamId;
  subjects: string[];
  totalAttempted: number;
  totalCorrect: number;
  accuracy: number;
  totalPoints: number;
}

export interface TaqSetSummary {
  setNumber: number;
  label: string;
  targetCount: number;
  availableCount: number;
  unlocked?: boolean;
}

export interface AiTutorResponse {
  summary: string;
  steps: string[];
  svgDiagram: string | null;
  diagramTitle: string | null;
  subjectTag: string;
  language: 'en' | 'si';
  followUps: string[];
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  subject?: string;
  timestamp: string;
  structured?: AiTutorResponse;
  error?: boolean;
}

export type WhatsAppProvider = 'ultramsg' | 'meta' | 'custom';

export interface AdminSettings {
  telegramBotToken: string;
  ownerTelegramChatId: string;
  telegramBotUsername: string;
  whatsappProvider: WhatsAppProvider;
  whatsappApiUrl: string;
  whatsappApiToken: string;
  emailJsServiceId: string;
  emailJsTemplateId: string;
  emailJsPublicKey: string;
  smtpHost: string;
  smtpUser: string;
  smtpFromEmail: string;
  firebaseConfigJson: string;
  defaultDownloadAllowed: boolean;
  examTargetDate: string; // ISO date string for A/L countdown
  demoOtpMode: boolean;
}

export interface TelegramAlertLog {
  id: string;
  studentId: string;
  studentName: string;
  messagePreview: string;
  sentAt: string;
  deliveryStatus: 'delivered' | 'simulated' | 'failed';
  detail: string;
}

export interface AuthSession {
  role: UserRole;
  token: string;
  student?: StudentRecord;
  ownerUsername?: string;
  previewFromOwner?: boolean;
}

export interface CommentRecord {
  id: string;
  scopeType: 'unit' | 'taq';
  scopeId: string; // e.g., "Chemistry::Unit 01 · Atomic Structure" or "Physics::Set 01"
  parentId?: string;
  authorId: string;
  authorName: string;
  authorRole: 'student' | 'owner';
  authorBadge: string; // e.g., "Science Stream" or "Admin / Owner"
  text: string;
  likes: string[]; // array of user IDs
  createdAt: string;
}

export interface ShortNoteRecord {
  id: string;
  subject: string;
  unit: string;
  title: string;
  contentType: 'pdf' | 'image' | 'text';
  textContent?: string;
  fileDataUrl?: string;
  fileName?: string;
  uploaderId: string;
  uploaderName: string;
  uploaderRole: 'student' | 'owner';
  likes: string[]; // array of user IDs
  createdAt: string;
}

export interface DeviceChangeRequest {
  id: string;
  studentId: string;
  studentName: string;
  email: string;
  newDeviceId: string;
  newDeviceLabel: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  resolvedAt?: string;
}

export interface ResourceBookRecord {
  id: string;
  title: string;
  grade: 'Grade 12' | 'Grade 13' | 'Full Syllabus';
  unit: string;
  medium: Medium;
  fileDataUrl?: string;
  fileName?: string;
  sizeLabel?: string;
  uploadedAt: string;
}

export interface FullPastPaperPairRecord {
  id: string;
  subject: string;
  year: number;
  paperPart: 'Paper I' | 'Paper II' | 'Paper I & II';
  medium: Medium;
  title: string;
  paperPdfDataUrl?: string;
  paperFileName?: string;
  markingPdfDataUrl?: string;
  markingFileName?: string;
  uploadedAt: string;
}
