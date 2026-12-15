import type {
  AdminSettings,
  AiTutorResponse,
  CommentRecord,
  DeviceChangeRequest,
  FullPastPaperPairRecord,
  PaperRecord,
  QuestionRecord,
  ResourceBookRecord,
  ShortNoteRecord,
  StreamId,
  StudentRecord,
  TaqAttempt,
  TelegramAlertLog,
} from '../src/types/vault.ts';

export interface StoredStudent extends StudentRecord {
  passwordHash: string;
}

export interface VaultDatabase {
  students: StoredStudent[];
  papers: PaperRecord[];
  questions: QuestionRecord[];
  taqAttempts: TaqAttempt[];
  settings: AdminSettings;
  telegramLogs: TelegramAlertLog[];
  nextStudentSeq: number;
  samplePapersCleared?: boolean;
  dummyUnitPastPapersCleared?: boolean;
  taqPrePopulated?: boolean;
  taqSetLocks?: Record<string, boolean>; // key: `${stream}::${subject}::${medium}::${setNumber}` (true = unlocked)
  unitLocks?: Record<string, boolean>; // key: `${subject}::${unit}` (true = unlocked)
  comments?: CommentRecord[];
  shortNotes?: ShortNoteRecord[];
  deviceChangeRequests?: DeviceChangeRequest[];
  resourceBooks?: ResourceBookRecord[];
  fullPaperPairs?: FullPastPaperPairRecord[];
}

export const SAMPLE_DIAGRAM_SVGS: Record<StreamId, { title: string; subject: string; summary: string; steps: string[]; svg: string; followUps: string[] }> = {
  science: {
    title: 'Free-Body Diagram: Block on a Smooth Inclined Plane (30°)',
    subject: 'Physics',
    summary: 'Resolve the weight mg into components parallel (mg sin θ) and perpendicular (mg cos θ) to the inclined plane.',
    steps: [
      'Draw the weight force W = mg acting vertically downward from the center of mass.',
      'Draw the normal reaction force N perpendicular to the inclined surface.',
      'Set the x-axis along the slope and resolve mg into mg sin 30° = ½ mg down the slope, and mg cos 30° = (√3 / 2) mg perpendicular to the slope.',
      'Since there is no motion perpendicular to the slope: N = mg cos 30°.',
      'Apply Newton’s Second Law along the slope: F = ma → mg sin 30° = ma → a = g sin 30° = 5.0 m s⁻².',
    ],
    svg: `<svg viewBox="0 0 420 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Free-body diagram of a block on an inclined plane">
      <defs>
        <marker id="arrBlue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#3B82F6"/></marker>
        <marker id="arrGreen" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#10B981"/></marker>
        <marker id="arrAmber" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#F59E0B"/></marker>
      </defs>
      <rect width="420" height="230" rx="12" fill="#0F172A"/>
      <polygon points="40,190 360,190 360,60" fill="#1E293B" stroke="#475569" stroke-width="2"/>
      <text x="86" y="182" fill="#94A3B8" font-size="13" font-family="sans-serif">θ = 30°</text>
      <g transform="translate(215, 118) rotate(-22)">
        <rect x="-28" y="-22" width="56" height="44" rx="6" fill="#1D4ED8" fill-opacity="0.35" stroke="#60A5FA" stroke-width="2"/>
        <circle cx="0" cy="0" r="3" fill="#F8FAFC"/>
        <line x1="0" y1="0" x2="0" y2="-70" stroke="#10B981" stroke-width="2.5" marker-end="url(#arrGreen)"/>
        <text x="8" y="-58" fill="#34D399" font-size="12" font-weight="600" font-family="sans-serif">N = mg cos 30°</text>
        <line x1="0" y1="0" x2="-68" y2="0" stroke="#3B82F6" stroke-width="2.5" marker-end="url(#arrBlue)"/>
        <text x="-112" y="-10" fill="#60A5FA" font-size="12" font-weight="600" font-family="sans-serif">mg sin 30°</text>
        <line x1="0" y1="0" x2="0" y2="62" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="4,3"/>
        <text x="6" y="54" fill="#94A3B8" font-size="11" font-family="sans-serif">mg cos 30°</text>
      </g>
      <line x1="215" y1="118" x2="215" y2="205" stroke="#F59E0B" stroke-width="2.5" marker-end="url(#arrAmber)"/>
      <text x="223" y="206" fill="#FBBF24" font-size="12" font-weight="600" font-family="sans-serif">W = mg</text>
      <text x="20" y="26" fill="#E2E8F0" font-size="13" font-weight="600" font-family="sans-serif">Smooth Inclined Plane Force Resolution</text>
    </svg>`,
    followUps: [
      'How does friction μN change this acceleration?',
      'Calculate the speed after 4 seconds starting from rest.',
    ],
  },
  commerce: {
    title: 'Supply & Demand Equilibrium Shift (Increase in Demand)',
    subject: 'Economics',
    summary: 'When consumer income rises for a normal good, the demand curve shifts right from D₁ to D₂, raising both equilibrium price and quantity.',
    steps: [
      'Start at the initial equilibrium E₁ where demand D₁ intersects supply S₁ at price P₁ and quantity Q₁.',
      'An increase in demand shifts the entire demand curve rightward to D₂.',
      'At the old price P₁, quantity demanded now exceeds quantity supplied, creating excess demand (shortage).',
      'Upward pressure pushes the market price up until a new equilibrium E₂ is reached at higher price P₂ and higher quantity Q₂.',
    ],
    svg: `<svg viewBox="0 0 420 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Supply and demand curve equilibrium shift">
      <rect width="420" height="230" rx="12" fill="#0F172A"/>
      <line x1="60" y1="35" x2="60" y2="195" stroke="#64748B" stroke-width="2"/>
      <line x1="60" y1="195" x2="380" y2="195" stroke="#64748B" stroke-width="2"/>
      <text x="22" y="45" fill="#CBD5E1" font-size="12" font-family="sans-serif">Price</text>
      <text x="328" y="216" fill="#CBD5E1" font-size="12" font-family="sans-serif">Quantity</text>
      <line x1="85" y1="175" x2="335" y2="45" stroke="#10B981" stroke-width="2.5"/>
      <text x="340" y="50" fill="#34D399" font-size="12" font-weight="600" font-family="sans-serif">S</text>
      <line x1="95" y1="55" x2="265" y2="180" stroke="#60A5FA" stroke-width="2.5"/>
      <text x="270" y="182" fill="#60A5FA" font-size="12" font-weight="600" font-family="sans-serif">D₁</text>
      <line x1="155" y1="50" x2="325" y2="175" stroke="#3B82F6" stroke-width="2.5" stroke-dasharray="6,4"/>
      <text x="330" y="177" fill="#3B82F6" font-size="12" font-weight="600" font-family="sans-serif">D₂</text>
      <circle cx="190" cy="123" r="5" fill="#F59E0B"/>
      <text x="166" y="114" fill="#FBBF24" font-size="11" font-weight="600" font-family="sans-serif">E₁</text>
      <circle cx="232" cy="100" r="5" fill="#10B981"/>
      <text x="239" y="96" fill="#34D399" font-size="11" font-weight="600" font-family="sans-serif">E₂</text>
      <line x1="60" y1="123" x2="190" y2="123" stroke="#475569" stroke-dasharray="3,3"/>
      <line x1="190" y1="123" x2="190" y2="195" stroke="#475569" stroke-dasharray="3,3"/>
      <line x1="60" y1="100" x2="232" y2="100" stroke="#475569" stroke-dasharray="3,3"/>
      <line x1="232" y1="100" x2="232" y2="195" stroke="#475569" stroke-dasharray="3,3"/>
      <text x="36" y="127" fill="#94A3B8" font-size="11" font-family="sans-serif">P₁</text>
      <text x="36" y="104" fill="#34D399" font-size="11" font-family="sans-serif">P₂</text>
      <text x="183" y="211" fill="#94A3B8" font-size="11" font-family="sans-serif">Q₁</text>
      <text x="225" y="211" fill="#34D399" font-size="11" font-family="sans-serif">Q₂</text>
      <text x="18" y="24" fill="#E2E8F0" font-size="13" font-weight="600" font-family="sans-serif">Market Equilibrium Adjustment (D₁ → D₂)</text>
    </svg>`,
    followUps: [
      'What happens if supply decreases at the same time?',
      'Distinguish between a movement along D₁ and a shift to D₂.',
    ],
  },
  technology: {
    title: 'Logic Gate Truth Flow: NAND Equivalent of AND + NOT',
    subject: 'ICT',
    summary: 'A NAND gate outputs LOW (0) only when all inputs are HIGH (1). It is a universal gate used to build any digital logic circuit.',
    steps: [
      'First feed inputs A and B into the AND stage: output X = A · B.',
      'Pass X through the inverter (NOT stage): final output Y = ¬(A · B).',
      'Check all 4 binary pairs: (0,0) → 1, (0,1) → 1, (1,0) → 1, (1,1) → 0.',
      'Remember for A/L exams: connecting both inputs of a NAND gate together creates a NOT gate.',
    ],
    svg: `<svg viewBox="0 0 420 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="NAND logic gate diagram">
      <rect width="420" height="200" rx="12" fill="#0F172A"/>
      <text x="20" y="28" fill="#E2E8F0" font-size="13" font-weight="600" font-family="sans-serif">NAND Logic Gate Flow: Y = NOT (A AND B)</text>
      <line x1="65" y1="84" x2="145" y2="84" stroke="#60A5FA" stroke-width="2.5"/>
      <line x1="65" y1="128" x2="145" y2="128" stroke="#60A5FA" stroke-width="2.5"/>
      <text x="42" y="88" fill="#93C5FD" font-size="13" font-weight="600" font-family="monospace">A</text>
      <text x="42" y="132" fill="#93C5FD" font-size="13" font-weight="600" font-family="monospace">B</text>
      <path d="M145,66 L205,66 A40,40 0 0,1 205,146 L145,146 Z" fill="#1E293B" stroke="#3B82F6" stroke-width="2.5"/>
      <circle cx="255" cy="106" r="8" fill="#0F172A" stroke="#10B981" stroke-width="2.5"/>
      <line x1="263" y1="106" x2="345" y2="106" stroke="#10B981" stroke-width="2.5"/>
      <text x="355" y="110" fill="#34D399" font-size="13" font-weight="600" font-family="monospace">Y</text>
      <rect x="112" y="162" width="196" height="24" rx="6" fill="#1E293B"/>
      <text x="128" y="178" fill="#CBD5E1" font-size="11" font-family="monospace">0,0→1 · 0,1→1 · 1,0→1 · 1,1→0</text>
    </svg>`,
    followUps: [
      'Show how to build an OR gate using only NAND gates.',
      'Apply De Morgan’s Theorem to simplify NOT(A AND B).',
    ],
  },
  arts: {
    title: 'Separation of Powers in a Democratic State',
    subject: 'Political Science',
    summary: 'Montesquieu’s principle separates state authority into three independent branches—Legislature, Executive, and Judiciary—to prevent abuse of power.',
    steps: [
      'Legislature (Parliament): Makes, amends, and repeals laws and approves national budgets.',
      'Executive (President / Cabinet): Implements laws, directs public administration, and manages foreign affairs.',
      'Judiciary (Courts): Interprets laws independently and protects citizens’ fundamental rights.',
      'Checks & Balances ensure no single branch dominates the others (e.g., judicial review and parliamentary oversight).',
    ],
    svg: `<svg viewBox="0 0 420 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Separation of powers triangle diagram">
      <rect width="420" height="220" rx="12" fill="#0F172A"/>
      <text x="20" y="26" fill="#E2E8F0" font-size="13" font-weight="600" font-family="sans-serif">Checks &amp; Balances Between Three Branches</text>
      <polygon points="210,66 95,168 325,168" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="5,4"/>
      <rect x="148" y="44" width="124" height="40" rx="8" fill="#1E3A8A" fill-opacity="0.6" stroke="#3B82F6" stroke-width="1.5"/>
      <text x="210" y="69" text-anchor="middle" fill="#EFF6FF" font-size="12" font-weight="600" font-family="sans-serif">Legislature</text>
      <rect x="36" y="150" width="122" height="40" rx="8" fill="#064E3B" fill-opacity="0.6" stroke="#10B981" stroke-width="1.5"/>
      <text x="97" y="175" text-anchor="middle" fill="#ECFDF5" font-size="12" font-weight="600" font-family="sans-serif">Executive</text>
      <rect x="262" y="150" width="122" height="40" rx="8" fill="#78350F" fill-opacity="0.6" stroke="#F59E0B" stroke-width="1.5"/>
      <text x="323" y="175" text-anchor="middle" fill="#FEF3C7" font-size="12" font-weight="600" font-family="sans-serif">Judiciary</text>
      <text x="210" y="138" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="sans-serif">Rule of Law</text>
      <text x="210" y="153" text-anchor="middle" fill="#94A3B8" font-size="10" font-family="sans-serif">&amp; Accountability</text>
    </svg>`,
    followUps: [
      'Compare parliamentary vs. presidential executive systems.',
      'Give two examples of checks and balances in Sri Lanka.',
    ],
  },
};

export function buildSampleAiTutorResponse(stream: StreamId, subject?: string): AiTutorResponse {
  const sample = SAMPLE_DIAGRAM_SVGS[stream];
  return {
    summary: sample.summary,
    steps: sample.steps,
    svgDiagram: sample.svg,
    diagramTitle: sample.title,
    subjectTag: subject || sample.subject,
    language: 'en',
    followUps: sample.followUps,
  };
}

export function createInitialSeedDatabase(studentPasswordHash: string): VaultDatabase {
  return {
    nextStudentSeq: 1004,
    students: [
      {
        studentId: 'LAV-2027-1001',
        fullName: 'Kasun Jayawardena',
        address: '42 Galle Road, Colombo 03',
        nic: '200718402391',
        whatsapp: '0774123456',
        mobile: '0714123456',
        email: 'kasun.j@example.lk',
        schoolName: 'Royal College Colombo',
        district: 'Colombo',
        examYear: '2027 A/L',
        medium: 'Sinhala',
        stream: 'science',
        subjects: ['Combined Maths', 'Physics', 'Chemistry'],
        status: 'active',
        verifiedVia: 'whatsapp',
        createdAt: '2026-10-12T08:30:00.000Z',
        lastLoginAt: '2026-12-13T18:10:00.000Z',
        passwordHash: studentPasswordHash,
      },
      {
        studentId: 'LAV-2027-1002',
        fullName: 'Nethmi Perera',
        address: '18 Peradeniya Road, Kandy',
        nic: '200765201448',
        whatsapp: '0768899112',
        mobile: '0768899112',
        email: 'nethmi.p@example.lk',
        schoolName: 'Mahamaya Girls College Kandy',
        district: 'Kandy',
        examYear: '2027 A/L',
        medium: 'English',
        stream: 'commerce',
        subjects: ['Accounting', 'Economics', 'Business Studies'],
        status: 'active',
        verifiedVia: 'email',
        createdAt: '2026-10-19T10:15:00.000Z',
        passwordHash: studentPasswordHash,
      },
      {
        studentId: 'LAV-2027-1003',
        fullName: 'Sahan Bandara',
        address: '95 Matara Road, Galle',
        nic: '200731109274',
        whatsapp: '0705566778',
        mobile: '0705566778',
        email: 'sahan.b@example.lk',
        schoolName: 'Richmond College Galle',
        district: 'Galle',
        examYear: '2027 A/L',
        medium: 'Sinhala',
        stream: 'technology',
        subjects: ['Engineering Tech', 'Science for Tech', 'ICT'],
        status: 'active',
        verifiedVia: 'telegram',
        createdAt: '2026-11-02T14:40:00.000Z',
        passwordHash: studentPasswordHash,
      },
    ],
    papers: [],
    resourceBooks: [],
    fullPaperPairs: [],
    questions: [
      // Arts - Political Science (TAQ Seed)
      {
        id: 'q-arts-pol-1',
        stream: 'arts',
        subject: 'Political Science',
        unit: 'Unit 01 · Organs of Government',
        year: 2025,
        medium: 'English',
        type: 'mcq',
        taqSet: 1,
        prompt: 'Which political philosopher formally articulated the modern doctrine of Separation of Powers into Legislature, Executive, and Judiciary?',
        options: ['Aristotle', 'Montesquieu', 'Jean-Jacques Rousseau', 'John Locke', 'Thomas Hobbes'],
        correctOptionIndex: 1,
        explanation: 'Baron de Montesquieu formalized the tripartite separation of powers in "The Spirit of the Laws" (1748) to safeguard liberty through mutual checks and balances.',
        diagramSvg: SAMPLE_DIAGRAM_SVGS.arts.svg,
        createdAt: '2026-01-23T10:00:00Z',
      },
      // Sinhala TAQ Seed — Physics
      {
        id: 'q-sci-phy-si-1',
        stream: 'science',
        subject: 'Physics',
        unit: 'Unit 01 · Measurement & Dimensions',
        year: 2025,
        medium: 'Sinhala',
        type: 'mcq',
        taqSet: 1,
        prompt: 'පහත සඳහන් කුමන භෞතික රාශියට ගම්‍යතාවයට (Momentum) සමාන මාන පවතීද?',
        options: ['පීඩනය (Pressure)', 'ශක්තිය (Energy)', 'ආවේගය (Impulse)', 'ක්ෂමතාවය (Power)', 'පෘෂ්ඨික ආතතිය (Surface tension)'],
        correctOptionIndex: 2,
        explanation: 'ආවේගය (Impulse) = බලය × කාලය = F × t. නිව්ටන්ගේ දෙවන නියමය අනුව එය ගම්‍යතාවයේ වෙනසට සමාන වේ. එබැවින් දෙකෙහිම මාන [M L T⁻¹] වේ.',
        createdAt: '2026-02-01T10:00:00Z',
      },
      // Tamil TAQ Seed — Physics
      {
        id: 'q-sci-phy-ta-1',
        stream: 'science',
        subject: 'Physics',
        unit: 'Unit 01 · Measurement & Dimensions',
        year: 2025,
        medium: 'Tamil',
        type: 'mcq',
        taqSet: 1,
        prompt: 'கணத்தாக்கம் (Impulse) என்பதற்குச் சமமான பரிமாண வாய்பாட்டைக் கொண்ட பௌதிகக் கணியம் எது?',
        options: ['அமுக்கம் (Pressure)', 'சக்தி (Energy)', 'உந்தம் (Momentum)', 'வலு (Power)', 'மேற்பரப்பு இழுவிசை (Surface tension)'],
        correctOptionIndex: 2,
        explanation: 'கணத்தாக்கம் = விசை × நேரம் = உந்த மாற்றம். எனவே கணத்தாக்கமும் உந்தமும் ஒரே பரிமாண வாய்பாட்டை [M L T⁻¹] கொண்டுள்ளன.',
        createdAt: '2026-02-01T10:05:00Z',
      },
      // Sinhala TAQ Seed — Chemistry
      {
        id: 'q-sci-chem-si-1',
        stream: 'science',
        subject: 'Chemistry',
        unit: 'Unit 02 · Structure & Bonding',
        year: 2025,
        medium: 'Sinhala',
        type: 'mcq',
        taqSet: 1,
        prompt: 'පහත සඳහන් අණු අතුරෙන් රේඛීය (Linear) හැඩයක් ඇත්තේ කුමක්ද?',
        options: ['H₂O', 'SO₂', 'CO₂', 'NH₃', 'BF₃'],
        correctOptionIndex: 2,
        explanation: 'CO₂ අණුවේ මධ්‍යම කාබන් පරමාණුව වටා එකසර ඉලෙක්ට්‍රෝන යුගල් නොමැති අතර ද්විත්ව බන්ධන යුගල් දෙකක් ඇත. එබැවින් බන්ධන කෝණය 180° වී රේඛීය හැඩයක් ගනී.',
        createdAt: '2026-02-02T10:00:00Z',
      },
      // Sinhala TAQ Seed — Combined Maths
      {
        id: 'q-sci-cm-si-1',
        stream: 'science',
        subject: 'Combined Maths',
        unit: 'Unit 01 · Algebra & Polynomials',
        year: 2025,
        medium: 'Sinhala',
        type: 'mcq',
        taqSet: 1,
        prompt: 'f(x) = x³ − 2x² + 5x − 4 බහුපදය (x − 1) න් බෙදූ විට ලැබෙන ශේෂය කුමක්ද?',
        options: ['−2', '0', '1', '2', '4'],
        correctOptionIndex: 1,
        explanation: 'ශේෂ ප්‍රමේයය අනුව (x − 1) න් බෙදූ විට ශේෂය f(1) වේ. f(1) = 1 − 2 + 5 − 4 = 0 වේ.',
        createdAt: '2026-02-03T10:00:00Z',
      },
    ],
    taqAttempts: [
      { studentId: 'LAV-2027-1001', questionId: 'seed-att-1', stream: 'science', subject: 'Physics', medium: 'English', selectedOptionIndex: 2, correctOptionIndex: 2, isCorrect: true, answeredAt: '2026-12-10T10:00:00Z' },
      { studentId: 'LAV-2027-1001', questionId: 'seed-att-2', stream: 'science', subject: 'Physics', medium: 'English', selectedOptionIndex: 1, correctOptionIndex: 1, isCorrect: true, answeredAt: '2026-12-10T10:05:00Z' },
      { studentId: 'LAV-2027-1001', questionId: 'seed-att-3', stream: 'science', subject: 'Chemistry', medium: 'English', selectedOptionIndex: 2, correctOptionIndex: 2, isCorrect: true, answeredAt: '2026-12-10T10:10:00Z' },
      { studentId: 'LAV-2027-1001', questionId: 'seed-att-4', stream: 'science', subject: 'Combined Maths', medium: 'English', selectedOptionIndex: 0, correctOptionIndex: 1, isCorrect: false, answeredAt: '2026-12-10T10:15:00Z' },
      { studentId: 'LAV-2027-1002', questionId: 'seed-att-5', stream: 'commerce', subject: 'Accounting', medium: 'English', selectedOptionIndex: 2, correctOptionIndex: 2, isCorrect: true, answeredAt: '2026-12-11T09:00:00Z' },
      { studentId: 'LAV-2027-1002', questionId: 'seed-att-6', stream: 'commerce', subject: 'Economics', medium: 'English', selectedOptionIndex: 1, correctOptionIndex: 1, isCorrect: true, answeredAt: '2026-12-11T09:05:00Z' },
      { studentId: 'LAV-2027-1002', questionId: 'seed-att-7', stream: 'commerce', subject: 'Business Studies', medium: 'English', selectedOptionIndex: 0, correctOptionIndex: 0, isCorrect: true, answeredAt: '2026-12-11T09:10:00Z' },
      { studentId: 'LAV-2027-1002', questionId: 'seed-att-8', stream: 'commerce', subject: 'Accounting', medium: 'English', selectedOptionIndex: 3, correctOptionIndex: 3, isCorrect: true, answeredAt: '2026-12-11T09:15:00Z' },
      { studentId: 'LAV-2027-1002', questionId: 'seed-att-9', stream: 'commerce', subject: 'Economics', medium: 'English', selectedOptionIndex: 2, correctOptionIndex: 2, isCorrect: true, answeredAt: '2026-12-11T09:20:00Z' },
      { studentId: 'LAV-2027-1003', questionId: 'seed-att-10', stream: 'technology', subject: 'ICT', medium: 'English', selectedOptionIndex: 2, correctOptionIndex: 2, isCorrect: true, answeredAt: '2026-12-12T11:00:00Z' },
      { studentId: 'LAV-2027-1003', questionId: 'seed-att-11', stream: 'technology', subject: 'Engineering Tech', medium: 'English', selectedOptionIndex: 1, correctOptionIndex: 1, isCorrect: true, answeredAt: '2026-12-12T11:05:00Z' },
      { studentId: 'LAV-2027-1003', questionId: 'seed-att-12', stream: 'technology', subject: 'Science for Tech', medium: 'English', selectedOptionIndex: 0, correctOptionIndex: 2, isCorrect: false, answeredAt: '2026-12-12T11:10:00Z' },
    ],
    samplePapersCleared: true,
    settings: {
      telegramBotToken: '',
      ownerTelegramChatId: '',
      telegramBotUsername: '',
      whatsappProvider: 'ultramsg',
      whatsappApiUrl: '',
      whatsappApiToken: '',
      emailJsServiceId: '',
      emailJsTemplateId: '',
      emailJsPublicKey: '',
      smtpHost: '',
      smtpUser: '',
      smtpFromEmail: 'noreply@lankaalvault.lk',
      firebaseConfigJson: '',
      defaultDownloadAllowed: false,
      examTargetDate: '2027-08-03T08:30:00+05:30',
      demoOtpMode: true,
    },
    telegramLogs: [
      {
        id: 'tg-seed-1',
        studentId: 'LAV-2027-1001',
        studentName: 'Kasun Jayawardena',
        messagePreview: 'New Student Alert · LAV-2027-1001 · Science (Combined Maths, Physics, Chemistry)',
        sentAt: '2026-10-12T08:30:05.000Z',
        deliveryStatus: 'simulated',
        detail: 'Pre-seeded sample registration log (configure Telegram Bot Token in Settings for live alerts).',
      },
    ],
  };
}
