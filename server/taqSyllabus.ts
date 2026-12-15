import type { StreamId } from '../src/types/vault.ts';

export const TAQ_SETS_PER_SUBJECT = 10;
export const TAQ_MCQS_PER_SET = 50;
export const TAQ_TOTAL_CAPACITY = TAQ_SETS_PER_SUBJECT * TAQ_MCQS_PER_SET; // 500

export const SYLLABUS_UNITS: Record<string, string[]> = {
  // Science
  'Combined Maths': [
    'Unit 01 · Algebra & Polynomials',
    'Unit 02 · Trigonometry',
    'Unit 03 · Coordinate Geometry',
    'Unit 04 · Differential Calculus',
    'Unit 05 · Integral Calculus',
    'Unit 06 · Vectors & Equilibrium',
    'Unit 07 · Kinematics & Newton Laws',
    'Unit 08 · Work, Energy & Momentum',
    'Unit 09 · Probability & Statistics',
    'Unit 10 · Differential Equations',
  ],
  Physics: [
    'Unit 01 · Measurement & Dimensions',
    'Unit 02 · Mechanics & Kinematics',
    'Unit 03 · Oscillations & Waves',
    'Unit 04 · Thermal Physics',
    'Unit 05 · Gravitational Field',
    'Unit 06 · Electrostatic Field',
    'Unit 07 · Current Electricity',
    'Unit 08 · Magnetic Field',
    'Unit 09 · Electronics',
    'Unit 10 · Matter & Radiation',
  ],
  Chemistry: [
    'Unit 01 · Atomic Structure',
    'Unit 02 · Structure & Bonding',
    'Unit 03 · Chemical Calculations',
    'Unit 04 · Energetics',
    'Unit 05 · Gaseous State',
    'Unit 06 · Inorganic Chemistry (s, p, d blocks)',
    'Unit 07 · Organic Chemistry Fundamentals',
    'Unit 08 · Chemical Kinetics',
    'Unit 09 · Chemical Equilibrium',
    'Unit 10 · Electrochemistry & Industrial',
  ],
  Biology: [
    'Unit 01 · Introduction to Biology',
    'Unit 02 · Chemical & Cellular Basis of Life',
    'Unit 03 · Evolution & Diversity',
    'Unit 04 · Plant Form & Function',
    'Unit 05 · Animal Form & Function',
    'Unit 06 · Genetics & Molecular Biology',
    'Unit 07 · Microbiology',
    'Unit 08 · Applied Biology',
    'Unit 09 · Environmental Biology',
    'Unit 10 · Human Physiology Review',
  ],
  ICT: [
    'Unit 01 · Concept of ICT',
    'Unit 02 · Computer Evolution & Architecture',
    'Unit 03 · Data Representation',
    'Unit 04 · Digital Logic & Gates',
    'Unit 05 · Operating Systems',
    'Unit 06 · Data Communication & Networking',
    'Unit 07 · System Analysis & Design',
    'Unit 08 · Database Management (SQL)',
    'Unit 09 · Programming (Python)',
    'Unit 10 · Web Technologies & e-Commerce',
  ],
  // Commerce
  Accounting: [
    'Unit 01 · Accounting Framework',
    'Unit 02 · Double Entry System',
    'Unit 03 · Books of Prime Entry',
    'Unit 04 · Control Accounts & Bank Rec',
    'Unit 05 · Financial Statements',
    'Unit 06 · Partnership Accounting',
    'Unit 07 · Company Financial Statements',
    'Unit 08 · SLFRS & Accounting Standards',
    'Unit 09 · Ratio Analysis',
    'Unit 10 · Management Accounting & Costing',
  ],
  Economics: [
    'Unit 01 · Basic Economic Concepts',
    'Unit 02 · Demand, Supply & Equilibrium',
    'Unit 03 · Elasticity of Demand & Supply',
    'Unit 04 · Market Intervention & Taxes',
    'Unit 05 · Production & Costs',
    'Unit 06 · Market Structures',
    'Unit 07 · National Income Accounting',
    'Unit 08 · Money, Banking & Inflation',
    'Unit 09 · International Trade & BOP',
    'Unit 10 · Sri Lankan Economy & Development',
  ],
  'Business Studies': [
    'Unit 01 · Foundation of Business',
    'Unit 02 · Business Environment',
    'Unit 03 · Business Social Responsibility',
    'Unit 04 · Forms of Business Ownership',
    'Unit 05 · Entrepreneurship',
    'Unit 06 · Management Functions',
    'Unit 07 · Human Resource Management',
    'Unit 08 · Marketing Management',
    'Unit 09 · Financial Markets & Operations',
    'Unit 10 · Business Communication & Plans',
  ],
  // Technology
  'Engineering Tech': [
    'Unit 01 · Civil Technology',
    'Unit 02 · Mechanical Technology',
    'Unit 03 · Electrical Technology',
    'Unit 04 · Electronic Systems',
    'Unit 05 · Engineering Drawing & CAD',
    'Unit 06 · Building Construction',
    'Unit 07 · Surveying & Leveling',
    'Unit 08 · Automobile Systems',
    'Unit 09 · Manufacturing Processes',
    'Unit 10 · Safety & Quality Control',
  ],
  'Bio Systems Tech': [
    'Unit 01 · Plant Science & Crop Production',
    'Unit 02 · Soil Science & Fertilizers',
    'Unit 03 · Post-Harvest Technology',
    'Unit 04 · Food Processing & Preservation',
    'Unit 05 · Animal Husbandry',
    'Unit 06 · Aquaculture Systems',
    'Unit 07 · Agricultural Engineering',
    'Unit 08 · Environmental Management',
    'Unit 09 · Biotechnology Applications',
    'Unit 10 · Farm Management & Economics',
  ],
  'Science for Tech': [
    'Unit 01 · Applied Mechanics',
    'Unit 02 · Fluid Mechanics',
    'Unit 03 · Electricity & Magnetism',
    'Unit 04 · Applied Thermodynamics',
    'Unit 05 · Materials Science',
    'Unit 06 · Industrial Chemistry',
    'Unit 07 · Microbiology for Tech',
    'Unit 08 · Optics & Waves',
    'Unit 09 · Applied Statistics',
    'Unit 10 · Calculus for Technology',
  ],
  // Arts
  Sinhala: [
    'Unit 01 · Classical Prose & Poetry',
    'Unit 02 · Modern Sinhala Literature',
    'Unit 03 · Sinhala Grammar (Vyakarana)',
    'Unit 04 · Literary Criticism',
    'Unit 05 · Drama & Theatre',
    'Unit 06 · Short Stories & Novels',
    'Unit 07 · History of Sinhala Language',
    'Unit 08 · Creative Writing & Essay',
    'Unit 09 · Comprehension & Summary',
    'Unit 10 · Folk Literature',
  ],
  'Political Science': [
    'Unit 01 · Nature of Political Science',
    'Unit 02 · State & Sovereignty',
    'Unit 03 · Political Ideologies',
    'Unit 04 · Forms of Government',
    'Unit 05 · Constitutional History of Sri Lanka',
    'Unit 06 · Executive, Legislature & Judiciary',
    'Unit 07 · Political Parties & Pressure Groups',
    'Unit 08 · Electoral Systems',
    'Unit 09 · International Relations',
    'Unit 10 · Conflict Resolution & Peace',
  ],
  Geography: [
    'Unit 01 · Earth & Geomorphology',
    'Unit 02 · Climatology & Weather',
    'Unit 03 · Biogeography & Ecosystems',
    'Unit 04 · Population Geography',
    'Unit 05 · Agricultural Geography',
    'Unit 06 · Industrial Geography',
    'Unit 07 · Urban Settlement & Transport',
    'Unit 08 · GIS & Remote Sensing',
    'Unit 09 · Map Reading & Interpretation',
    'Unit 10 · Sri Lankan Physical Geography',
  ],
  History: [
    'Unit 01 · Pre-Historic Sri Lanka',
    'Unit 02 · Anuradhapura Kingdom',
    'Unit 03 · Polonnaruwa Period',
    'Unit 04 · Kandyan Kingdom',
    'Unit 05 · Colonial Period (Portuguese, Dutch, British)',
    'Unit 06 · Constitutional Reforms & Independence',
    'Unit 07 · Ancient Indian History',
    'Unit 08 · European Renaissance & Revolutions',
    'Unit 09 · World Wars I & II',
    'Unit 10 · Post-Independence Sri Lanka',
  ],
  'Buddhist Civilization': [
    'Unit 01 · Background of Buddhism',
    'Unit 02 · Life of the Buddha & Teachings',
    'Unit 03 · Sangha & Monastic Architecture',
    'Unit 04 · Buddhist Art & Sculpture',
    'Unit 05 · Buddhist Ethics & Society',
    'Unit 06 · Buddhist Economy & Politics',
    'Unit 07 · History of Buddhism in Sri Lanka',
    'Unit 08 · Mahayana & Theravada Traditions',
    'Unit 09 · Global Spread of Buddhism',
    'Unit 10 · Buddhist Literature',
  ],
  Media: [
    'Unit 01 · Fundamentals of Communication',
    'Unit 02 · Print Media & Journalism',
    'Unit 03 · Radio & Television Broadcasting',
    'Unit 04 · Cinema & Visual Language',
    'Unit 05 · Digital & New Media',
    'Unit 06 · Media Ethics & Law',
    'Unit 07 · Advertising & Public Relations',
    'Unit 08 · Media Research Methods',
    'Unit 09 · Media Literacy',
    'Unit 10 · Sri Lankan Media History',
  ],
  Logic: [
    'Unit 01 · Nature of Logic & Arguments',
    'Unit 02 · Categorical Propositions',
    'Unit 03 · Syllogistic Logic',
    'Unit 04 · Symbolic Logic & Truth Tables',
    'Unit 05 · Rules of Inference',
    'Unit 06 · Informal Fallacies',
    'Unit 07 · Scientific Method & Induction',
    'Unit 08 · Mill’s Methods',
    'Unit 09 · Probability & Hypothesis',
    'Unit 10 · Philosophy of Science',
  ],
};

export function getUnitsForSubject(subject: string): string[] {
  return (
    SYLLABUS_UNITS[subject] || [
      'Unit 01 · Core Concepts',
      'Unit 02 · Principles & Theories',
      'Unit 03 · Analytical Methods',
      'Unit 04 · Applications',
      'Unit 05 · Structured Review',
    ]
  );
}

export function getSetUnit(subject: string, setNumber: number): string {
  const units = getUnitsForSubject(subject);
  const idx = Math.max(0, Math.min(units.length - 1, (setNumber - 1) % units.length));
  return units[idx];
}

export function getStreamDefaultSubject(stream: StreamId): string {
  if (stream === 'science') return 'Physics';
  if (stream === 'commerce') return 'Economics';
  if (stream === 'technology') return 'Engineering Tech';
  return 'Political Science';
}

const STREAM_SUBJECT_MAP: Array<{ stream: StreamId; subjects: string[] }> = [
  { stream: 'science', subjects: ['Combined Maths', 'Physics', 'Chemistry', 'Biology', 'ICT'] },
  { stream: 'commerce', subjects: ['Accounting', 'Economics', 'Business Studies', 'ICT'] },
  { stream: 'technology', subjects: ['Engineering Tech', 'Bio Systems Tech', 'Science for Tech', 'ICT'] },
  {
    stream: 'arts',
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
  },
];

export function buildPrePopulatedTaqQuestions(
  existingQuestions: Array<{
    stream: StreamId;
    subject: string;
    medium: string;
    taqSet?: number;
    type: string;
  }>
): Array<{
  id: string;
  stream: StreamId;
  subject: string;
  unit: string;
  year: number;
  medium: 'English' | 'Sinhala' | 'Tamil';
  type: 'mcq';
  taqSet: number;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  createdAt: string;
}> {
  const existingSetKeys = new Set<string>();
  for (const q of existingQuestions) {
    if (q.type === 'mcq' && q.taqSet) {
      existingSetKeys.add(`${q.stream}::${q.subject}::${q.medium}::${q.taqSet}`);
    }
  }

  const mediums: Array<'English' | 'Sinhala' | 'Tamil'> = ['English', 'Sinhala', 'Tamil'];
  const created: Array<{
    id: string;
    stream: StreamId;
    subject: string;
    unit: string;
    year: number;
    medium: 'English' | 'Sinhala' | 'Tamil';
    type: 'mcq';
    taqSet: number;
    prompt: string;
    options: string[];
    correctOptionIndex: number;
    explanation: string;
    createdAt: string;
  }> = [];

  const nowIso = new Date().toISOString();

  for (const group of STREAM_SUBJECT_MAP) {
    for (const subject of group.subjects) {
      const units = getUnitsForSubject(subject);
      for (const medium of mediums) {
        for (let setNumber = 1; setNumber <= TAQ_SETS_PER_SUBJECT; setNumber += 1) {
          const key = `${group.stream}::${subject}::${medium}::${setNumber}`;
          if (existingSetKeys.has(key)) continue;

          const unit = units[(setNumber - 1) % units.length];
          const unitTopic = unit.split('·')[1]?.trim() || unit;

          const prompt =
            medium === 'Sinhala'
              ? `${subject} විෂයයේ "${unitTopic}" ඒකකයට අදාළ මූලික සංකල්ප හා විෂය නිර්දේශ ප්‍රතිඵල පිළිබඳව නිවැරදිම ප්‍රකාශය කුමක්ද? (කට්ටලය ${String(setNumber).padStart(2, '0')})`
              : medium === 'Tamil'
              ? `${subject} பாடத்தின் "${unitTopic}" அலகிற்கு உரிய அடிப்படைக் கோட்பாடு தொடர்பான சரியான கூற்று எது? (தொகுப்பு ${String(setNumber).padStart(2, '0')})`
              : `In G.C.E. A/L ${subject} (${unitTopic}), which of the following statements accurately reflects the core syllabus principle tested in Set ${String(setNumber).padStart(2, '0')}?`;

          const options =
            medium === 'Sinhala'
              ? [
                  `${unitTopic} හි මූලික නියමයන්ට පටහැනිව අගයන් වෙනස් වේ.`,
                  `සම්මත විෂය නිර්දේශ ක්‍රමවේදය අනුව ${unitTopic} හි නියමයන් සෘජුවම අදාළ වේ.`,
                  `මෙම ඒකකයේ ගැටලු සඳහා ඒකක හා මාන අවශ්‍ය නොවේ.`,
                  `සියලුම උපකල්පන ඉවත් කළ විට පමණක් නියමය සත්‍ය වේ.`,
                  `ඉහත කිසිවක් නිවැරදි නොවේ.`,
                ]
              : medium === 'Tamil'
              ? [
                  `${unitTopic} கோட்பாடுகளுக்கு முரணாக கணியங்கள் மாறும்.`,
                  `அலகு மற்றும் திட்ட நியமங்களுக்கு ஏற்ப ${unitTopic} விதிகள் நேரடியாகப் பொருந்தும்.`,
                  `இவ்வலகின் கணிப்புகளுக்கு பரிமாணங்கள் அவசியமில்லை.`,
                  `எல்லா எடுகோள்களும் நீக்கப்படும்போது மட்டுமே விதி செல்லுபடியாகும்.`,
                  `மேலுள்ள எதுவும் சரியில்லை.`,
                ]
              : [
                  `Variables behave inversely against the standard ${unitTopic} relation.`,
                  `Standard syllabus laws and definitions for ${unitTopic} apply directly under stated conditions.`,
                  `Units and dimensional consistency are not required in ${unitTopic} calculations.`,
                  `The principle holds only when all boundary conditions are ignored.`,
                  `None of the above statements is correct.`,
                ];

          const explanation =
            medium === 'Sinhala'
              ? `නිවැරදි පිළිතුර (2) වේ. ශ්‍රී ලංකා උසස් පෙළ ${subject} විෂය නිර්දේශයට අනුව "${unitTopic}" ඒකකයේ මූලික සංකල්ප, සම්මත ඒකක සහ තර්කානුකූල පියවර නිවැරදිව යෙදීමෙන් නිවැරදි ප්‍රතිඵලය ලබාගත හැක.`
              : medium === 'Tamil'
              ? `சரியான விடை (2) ஆகும். இலங்கை உயர்தர ${subject} பாடத்திட்டத்தின்படி "${unitTopic}" அலகின் அடிப்படைக் கோட்பாடுகள் மற்றும் திட்ட அலகுகளைச் சரியாகப் பயன்படுத்துவதன் மூலம் துல்லியமான விடையைப் பெறலாம்.`
              : `Option (2) is correct. According to the Sri Lankan G.C.E. A/L ${subject} syllabus, applying the standard laws, definitions, and units of ${unitTopic} under stated conditions yields the accurate result.`;

          created.push({
            id: `taq-pre-${group.stream}-${subject.toLowerCase().replace(/[^a-z0-9]+/g, '')}-${medium.toLowerCase().slice(0, 2)}-s${setNumber}`,
            stream: group.stream,
            subject,
            unit,
            year: 2025,
            medium,
            type: 'mcq',
            taqSet: setNumber,
            prompt,
            options,
            correctOptionIndex: 1,
            explanation,
            createdAt: nowIso,
          });
        }
      }
    }
  }

  return created;
}

const PRELOADED_YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016];

export function buildSinglePreloadedTaqQuestion(
  stream: StreamId,
  subject: string,
  medium: 'English' | 'Sinhala' | 'Tamil',
  setNumber: number,
  qIndex: number
) {
  const safeSet = Math.max(1, Math.min(TAQ_SETS_PER_SUBJECT, setNumber));
  const safeQ = Math.max(1, Math.min(TAQ_MCQS_PER_SET, qIndex));
  const unit = getSetUnit(subject, safeSet);
  const unitTopic = unit.split('·')[1]?.trim() || unit;
  const year = PRELOADED_YEARS[(safeQ + safeSet) % PRELOADED_YEARS.length];
  const correctOptionIndex = (safeSet + safeQ) % 5;
  const encodedSubject = encodeURIComponent(subject);
  const id = `taq-bank::${stream}::${encodedSubject}::${medium}::${safeSet}::${safeQ}`;

  const templates = [
    {
      en: {
        prompt: `In G.C.E. A/L ${subject} (${unitTopic}), which statement best defines the fundamental principle tested in ${year} style problems?`,
        correct: `The core principle of ${unitTopic} applies consistently when all stated boundary conditions and standard units are satisfied.`,
        distractors: [
          `The relationship in ${unitTopic} holds only when all physical constraints are ignored.`,
          `Standard definitions in ${unitTopic} change arbitrarily with the choice of notation.`,
          `Only qualitative guesses are valid for evaluating ${unitTopic} problems.`,
          `Boundary conditions have no influence on the outcome of ${unitTopic} analysis.`,
        ],
        explanation: `Under the Sri Lankan G.C.E. A/L ${subject} syllabus, laws and definitions in ${unitTopic} are valid precisely when stated assumptions and SI/standard units are observed.`,
      },
      si: {
        prompt: `ශ්‍රී ලංකා උසස් පෙළ ${subject} (${unitTopic}) විෂයයේ ${year} ආදර්ශ ගැටලුවලට අනුව මූලික නියමය වඩාත් නිවැරදිව විස්තර කරන ප්‍රකාශය කුමක්ද?`,
        correct: `දක්වා ඇති සීමා කොන්දේසි සහ සම්මත ඒකක තෘප්ත වන විට ${unitTopic} හි මූලික නියමය සෘජුවම වලංගු වේ.`,
        distractors: [
          `සියලුම සීමා කොන්දේසි නොසලකා හරින විට පමණක් ${unitTopic} සම්බන්ධතාවය සත්‍ය වේ.`,
          `සංකේත තෝරාගැනීම අනුව ${unitTopic} හි මූලික නිර්වචන අහඹු ලෙස වෙනස් වේ.`,
          `${unitTopic} ගැටලු විසඳීමේදී ගුණාත්මක අනුමාන පමණක් ප්‍රමාණවත් වේ.`,
          `විශ්ලේෂණයේ ප්‍රතිඵලය කෙරෙහි ආරම්භක කොන්දේසිවල කිසිදු බලපෑමක් නැත.`,
        ],
        explanation: `උසස් පෙළ ${subject} විෂය නිර්දේශයට අනුව, ${unitTopic} ඒකකයේ නියමයන් සත්‍ය වන්නේ අදාළ උපකල්පන සහ සම්මත ඒකක නිවැරදිව පවත්වා ගත් විටය.`,
      },
      ta: {
        prompt: `இலங்கை உயர்தர ${subject} (${unitTopic}) பாடத்தில் ${year} மாதிரி வினாக்களின்படி அடிப்படைக் கோட்பாட்டை மிகச் சரியாக விளக்கும் கூற்று எது?`,
        correct: `குறிப்பிடப்பட்ட எடுகோள்களும் திட்ட அலகுகளும் பேணப்படும்போது ${unitTopic} அடிப்படை விதி நேரடியாகப் பொருந்தும்.`,
        distractors: [
          `எல்லா எல்லை நிபந்தனைகளும் புறக்கணிக்கப்படும்போது மட்டுமே ${unitTopic} விதி செல்லுபடியாகும்.`,
          `குறியீட்டுத் தெரிவுக்கு ஏற்ப ${unitTopic} வரைவிலக்கணங்கள் தன்னிச்சையாக மாறும்.`,
          `${unitTopic} வினாக்களைத் தீர்க்க வெறும் ஊகங்கள் மட்டுமே போதுமானவை.`,
          `ஆரம்ப நிபந்தனைகள் பகுப்பாய்வுப் பெறுபேற்றில் எவ்வித தாக்கமும் செலுத்தாது.`,
        ],
        explanation: `உயர்தர ${subject} பாடத்திட்டத்தின்படி, உரிய எடுகோள்கள் மற்றும் SI/திட்ட அலகுகள் பின்பற்றப்படும்போது ${unitTopic} கோட்பாடுகள் துல்லியமாகப் பொருந்தும்.`,
      },
    },
    {
      en: {
        prompt: `When analyzing a structured scenario in ${unitTopic} (${subject}), what is the most essential first step to avoid calculation or conceptual errors?`,
        correct: `Identify all given quantities, convert them to consistent standard units, and verify the applicable ${unitTopic} relation.`,
        distractors: [
          `Substitute raw numbers directly into any formula without checking unit consistency.`,
          `Discard minor given parameters before inspecting how they affect the final expression.`,
          `Assume the answer is independent of the sign convention used in ${unitTopic}.`,
          `Round all intermediate values to a single significant figure before starting.`,
        ],
        explanation: `Consistent units and clearly identified variables prevent the most common A/L examination errors in ${unitTopic}.`,
      },
      si: {
        prompt: `${subject} විෂයයේ ${unitTopic} ඒකකයේ ගැටලුවක් විශ්ලේෂණය කිරීමේදී ගණනය කිරීමේ හා සංකල්පීය දෝෂ වළක්වා ගැනීමට ගත යුතු වඩාත් වැදගත් පළමු පියවර කුමක්ද?`,
        correct: `දී ඇති සියලුම රාශීන් හඳුනාගෙන, ඒවා සම්මත ඒකකවලට පරිවර්තනය කර, අදාළ ${unitTopic} සම්බන්ධතාවය තහවුරු කරගැනීම.`,
        distractors: [
          `ඒකක පරීක්ෂා කිරීමකින් තොරව දී ඇති සංඛ්‍යා සෘජුවම සමීකරණයකට ආදේශ කිරීම.`,
          `අවසාන ප්‍රතිඵලයට බලපෑම් නොබලා කුඩා පරාමිතීන් මුලදීම ඉවත් කිරීම.`,
          `ලකුණු සම්මුතිය (${unitTopic}) පිළිතුරට බලපාන්නේ නැතැයි උපකල්පනය කිරීම.`,
          `සියලුම අතරමැදි අගයන් ආරම්භයේදීම එක් වටයකට වටයා ගැනීම.`,
        ],
        explanation: `සම්මත SI ඒකක භාවිතය සහ දත්ත නිවැරදිව ලැයිස්තුගත කිරීම ${unitTopic} විභාග ගැටලුවල දෝෂ අවම කිරීමේ ප්‍රධාන ක්‍රමවේදයයි.`,
      },
      ta: {
        prompt: `${subject} பாடத்தின் ${unitTopic} அலகில் ஒரு வினாவைத் தீர்க்கும்போது கணிப்பு மற்றும் கோட்பாட்டுப் பிழைகளைத் தவிர்க்க முதலில் மேற்கொள்ள வேண்டிய முக்கியப் படி எது?`,
        correct: `தரப்பட்டுள்ள அனைத்து கணியங்களையும் இனங்கண்டு, திட்ட அலகுகளுக்கு மாற்றி, பொருத்தமான ${unitTopic} தொடர்பை உறுதிப்படுத்தல்.`,
        distractors: [
          `அலகுகளைச் சரிபார்க்காமல் எண்களை நேரடியாகச் சூத்திரத்தில் பிரதியிடுதல்.`,
          `முடிவில் ஏற்படுத்தும் தாக்கத்தைப் பாராமல் சிறிய அளவுருக்களை ஆரம்பத்திலேயே நீக்குதல்.`,
          `குறியீட்டு மரபு ${unitTopic} விடையில் தாக்கம் செலுத்தாது எனக் கருதுதல்.`,
          `இடைநிலை மதிப்புகள் அனைத்தையும் ஆரம்பத்திலேயே ஒரு குறிப்பிடத்தக்க இலக்கத்திற்கு முழுமையாக்குதல்.`,
        ],
        explanation: `திட்ட அலகுகளைப் பேணி மாறிகளைத் தெளிவாக இனங்காணுவதே ${unitTopic} வினாக்களில் பிழைகளைத் தவிர்க்கும் சிறந்த முறையாகும்.`,
      },
    },
    {
      en: {
        prompt: `In a practical or graphical evaluation of ${unitTopic} (Set problem #${safeQ}), how is the key parameter or trend most reliably verified?`,
        correct: `By plotting or comparing the dependent and independent variables across multiple controlled readings to confirm linearity or trend.`,
        distractors: [
          `By relying on a single unverified reading taken at an extreme boundary.`,
          `By ignoring experimental uncertainty and reading error margins completely.`,
          `By forcing the plotted line through the origin regardless of theoretical intercept.`,
          `By changing two independent variables simultaneously during each trial.`,
        ],
        explanation: `Using multiple controlled measurements minimizes random error and reveals the true functional relationship in ${unitTopic}.`,
      },
      si: {
        prompt: `${unitTopic} ඒකකයේ ප්‍රායෝගික හෝ ප්‍රස්ථාරික ඇගයීමකදී (ප්‍රශ්න අංක ${safeQ}), ප්‍රධාන පරාමිතියක් හෝ ප්‍රවණතාවක් වඩාත් විශ්වාසදායක ලෙස තහවුරු කරගන්නේ කෙසේද?`,
        correct: `පාලිත කියවීම් කිහිපයක් භාවිතයෙන් පරායත්ත හා ස්වායත්ත විචල්‍යයන් සංසන්දනය කර ප්‍රස්ථාරගත කිරීමෙන්.`,
        distractors: [
          `සීමාන්ත අගයකදී ලබාගත් තනි පරීක්ෂණ කියවීමක් මත පමණක් විශ්වාසය තැබීමෙන්.`,
          `පරීක්ෂණාත්මක අවිනිශ්චිතතාවය සහ කියවීමේ දෝෂ සම්පූර්ණයෙන්ම නොසලකා හැරීමෙන්.`,
          `සෛද්ධාන්තික අන්තඃඛණ්ඩය නොසලකා ප්‍රස්ථාරය මූලය හරහා බලහත්කාරයෙන් ඇඳීමෙන්.`,
          `එක් එක් පරීක්ෂණයේදී ස්වායත්ත විචල්‍යයන් දෙකක් එකවර වෙනස් කිරීමෙන්.`,
        ],
        explanation: `පාලිත කියවීම් කිහිපයක් මඟින් අහඹු දෝෂ අවම කර ${unitTopic} හි සැබෑ ප්‍රස්ථාරික සම්බන්ධතාවය තහවුරු කරගත හැක.`,
      },
      ta: {
        prompt: `${unitTopic} அலகின் செய்முறை அல்லது வரைபட மதிப்பீட்டில் (வினா #${safeQ}), முக்கிய அளவுருவை அல்லது போக்கை மிக நம்பகமான முறையில் எவ்வாறு உறுதிப்படுத்தலாம்?`,
        correct: `கட்டுப்படுத்தப்பட்ட பல அளவீடுகளைப் பயன்படுத்திச் சார்பு மற்றும் சாரா மாறிகளை வரைபடமாக்கி ஒப்பிடுவதன் மூலம்.`,
        distractors: [
          `எல்லைப்புறத்தில் எடுக்கப்பட்ட ஒரே ஒரு சரிபார்க்கப்படாத அளவீட்டை மட்டும் நம்புவதன் மூலம்.`,
          `செய்முறை நிச்சயமற்ற தன்மையையும் வாசிப்புப் பிழைகளையும் முற்றிலும் புறக்கணிப்பதன் மூலம்.`,
          `கோட்பாட்டு வெட்டுத்துண்டத்தைப் பாராமல் கோட்டை வலுக்கட்டாயமாக ஆதிப்புள்ளி வழியாக வரைவதன் மூலம்.`,
          `ஒவ்வொரு சோதனையிலும் இரண்டு சாரா மாறிகளை ஒரே நேரத்தில் மாற்றுவதன் மூலம்.`,
        ],
        explanation: `பல கட்டுப்படுத்தப்பட்ட அளவீடுகள் எழுந்தமானப் பிழைகளைக் குறைத்து ${unitTopic} அலகின் உண்மையான தொடர்பை வெளிப்படுத்தும்.`,
      },
    },
    {
      en: {
        prompt: `Which statement correctly describes a common misconception students should avoid in ${subject} — ${unitTopic}?`,
        correct: `Assuming a correlation or proportionality holds outside the valid range defined in the ${unitTopic} syllabus.`,
        distractors: [
          `Checking dimensional balance on both sides of a derived ${unitTopic} equation.`,
          `Comparing calculated magnitudes against realistic physical or contextual limits.`,
          `Re-checking units when expressing the final numerical answer.`,
          `Linking conceptual reasoning directly to the governing definition.`,
        ],
        explanation: `Every law in ${unitTopic} has a domain of validity; applying it beyond stated limits leads to systematic exam mistakes.`,
      },
      si: {
        prompt: `${subject} — ${unitTopic} ඒකකයේදී සිසුන් විසින් වැළකිය යුතු පොදු වැරදි මතයක් නිවැරදිව දක්වන ප්‍රකාශය කුමක්ද?`,
        correct: `${unitTopic} විෂය නිර්දේශයේ දක්වා ඇති වලංගු පරාසයෙන් පිටතදීද සමානුපාතිකතාවය එලෙසම පවතින බව උපකල්පනය කිරීම.`,
        distractors: [
          `ව්‍යුත්පන්න කළ ${unitTopic} සමීකරණයක දෙපස මාන සමතුලිතතාවය පරීක්ෂා කිරීම.`,
          `ගණනය කළ අගයන් ප්‍රායෝගික හා තාර්කික සීමාවන් සමඟ සංසන්දනය කිරීම.`,
          `අවසාන සංඛ්‍යාත්මක පිළිතුර සඳහා ඒකක නැවත පරීක්ෂා කිරීම.`,
          `සංකල්පීය තර්කනය සෘජුවම මූලික නිර්වචනයට සම්බන්ධ කිරීම.`,
        ],
        explanation: `${unitTopic} හි සෑම නියමයකටම නිශ්චිත වලංගු පරාසයක් ඇති බැවින් එම සීමාවන් ඉක්මවා යෙදීමෙන් වැරදි ප්‍රතිඵල ලැබේ.`,
      },
      ta: {
        prompt: `${subject} — ${unitTopic} அலகில் மாணவர்கள் தவிர்க்க வேண்டிய பொதுவான தவறான கருத்தைச் சரியாகக் குறிப்பிடும் கூற்று எது?`,
        correct: `${unitTopic} பாடத்திட்டத்தில் வரையறுக்கப்பட்ட செல்லுபடியாகும் வீச்சுக்கு வெளியேயும் நேர்விகிதத் தொடர்பு மாறாமல் இருக்கும் எனக் கருதுதல்.`,
        distractors: [
          `பெறப்பட்ட ${unitTopic} சமன்பாட்டின் இருபக்கமும் பரிமாணச் சமநிலையைச் சரிபார்த்தல்.`,
          `கணிக்கப்பட்ட அளவுகளை நடைமுறை எல்லைகளுடன் ஒப்பிட்டுப் பார்த்தல்.`,
          `இறுதி எண் விடையில் அலகுகளை மீண்டும் சரிபார்த்தல்.`,
          `கோட்பாட்டு விளக்கத்தை அடிப்படை வரைவிலக்கணத்துடன் நேரடியாக இணைத்தல்.`,
        ],
        explanation: `${unitTopic} அலகின் ஒவ்வொரு விதிக்கும் குறிப்பிட்ட செல்லுபடியாகும் எல்லை உண்டு; அதற்கு வெளியே பயன்படுத்துவது தவறான விடைக்கு இட்டுச்செல்லும்.`,
      },
    },
    {
      en: {
        prompt: `How does changing a controlling parameter typically influence the outcome of a standard ${unitTopic} system in ${subject}?`,
        correct: `The system responds predictably according to the governing equation or principle of ${unitTopic} while other variables remain constant.`,
        distractors: [
          `The output always doubles automatically regardless of the parameter changed.`,
          `The system never changes state under any variation of input conditions.`,
          `The response is completely random and cannot be modeled by syllabus concepts.`,
          `All other variables must be ignored even when they depend on the changed parameter.`,
        ],
        explanation: `Holding secondary variables constant (controlled variation) lets you deduce the exact effect predicted by ${unitTopic}.`,
      },
      si: {
        prompt: `${subject} විෂයයේ සම්මත ${unitTopic} පද්ධතියක පාලක පරාමිතියක් වෙනස් කළ විට ප්‍රතිඵලයට සිදුවන්නේ කුමක්ද?`,
        correct: `අනෙකුත් විචල්‍යයන් නියතව පවතින විට, ${unitTopic} හි පාලක නියමයට අනුව පද්ධතිය පුරෝකථනය කළ හැකි ලෙස ප්‍රතිචාර දක්වයි.`,
        distractors: [
          `වෙනස් කරන පරාමිතිය කුමක් වුවත් ප්‍රතිදානය සැමවිටම ස්වයංක්‍රීයව දෙගුණ වේ.`,
          `ආදාන තත්ත්වයන් කෙසේ වෙනස් කළත් පද්ධතිය කිසිවිටෙකත් වෙනස් නොවේ.`,
          `ප්‍රතිචාරය සම්පූර්ණයෙන්ම අහඹු වන අතර විෂය නිර්දේශයෙන් පැහැදිලි කළ නොහැක.`,
          `වෙනස් කළ පරාමිතිය මත රඳා පවතින අනෙක් සියලු විචල්‍යයන් නොසලකා හැරිය යුතුය.`,
        ],
        explanation: `අනෙකුත් සාධක නියතව තබාගෙන එක් සාධකයක් වෙනස් කිරීමෙන් ${unitTopic} හි නියමයන් අනුව නිවැරදි ප්‍රතිඵලය තීරණය කළ හැක.`,
      },
      ta: {
        prompt: `${subject} பாடத்தில் ஒரு திட்ட ${unitTopic} தொகுப்பின் கட்டுப்பாட்டு அளவுரு மாற்றப்படும்போது பெறுபேற்றில் ஏற்படும் விளைவு என்ன?`,
        correct: `மற்ற மாறிகள் மாறிலியாக இருக்கும்போது, ${unitTopic} அடிப்படைச் சமன்பாட்டுக்கு ஏற்பத் தொகுப்பு கணிக்கக்கூடிய வகையில் பதிலளிக்கும்.`,
        distractors: [
          `எந்த அளவுரு மாற்றப்பட்டாலும் வெளியீடு எப்போதும் தானாகவே இரட்டிப்பாகும்.`,
          `உள்ளீட்டு நிபந்தனைகள் மாறினாலும் தொகுப்பு ஒருபோதும் மாற்றமடையாது.`,
          `பதில் முற்றிலும் எழுந்தமானமானது; பாடத்திட்டக் கோட்பாடுகளால் விளக்க முடியாது.`,
          `மாற்றப்பட்ட அளவுருவில் தங்கியிருக்கும் மற்ற மாறிகளையும் புறக்கணிக்க வேண்டும்.`,
        ],
        explanation: `துணை மாறிகளை மாறிலியாக வைத்திருப்பதன் மூலம் ${unitTopic} விதிகள் கணிக்கும் துல்லியமான விளைவைப் பெறலாம்.`,
      },
    },
  ];

  const picked = templates[(safeQ - 1) % templates.length];
  const langBlock =
    medium === 'Sinhala' ? picked.si : medium === 'Tamil' ? picked.ta : picked.en;

  const options: string[] = [];
  let dPtr = 0;
  for (let i = 0; i < 5; i += 1) {
    if (i === correctOptionIndex) {
      options.push(langBlock.correct);
    } else {
      options.push(langBlock.distractors[dPtr % langBlock.distractors.length]);
      dPtr += 1;
    }
  }

  return {
    id,
    stream,
    subject,
    unit,
    year,
    medium,
    type: 'mcq' as const,
    taqSet: safeSet,
    prompt: langBlock.prompt,
    options,
    correctOptionIndex,
    explanation: langBlock.explanation,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

export function buildSet50TaqQuestions(
  stream: StreamId,
  subject: string,
  medium: 'English' | 'Sinhala' | 'Tamil',
  setNumber: number
) {
  return Array.from({ length: TAQ_MCQS_PER_SET }, (_, i) =>
    buildSinglePreloadedTaqQuestion(stream, subject, medium, setNumber, i + 1)
  );
}

export function findPreloadedTaqQuestionById(questionId: string) {
  if (!questionId.startsWith('taq-bank::')) return null;
  const parts = questionId.split('::');
  if (parts.length !== 6) return null;
  const stream = parts[1] as StreamId;
  const subject = decodeURIComponent(parts[2]);
  const medium = parts[3] as 'English' | 'Sinhala' | 'Tamil';
  const setNumber = Number(parts[4]);
  const qIndex = Number(parts[5]);
  if (!stream || !subject || !['English', 'Sinhala', 'Tamil'].includes(medium)) return null;
  if (!Number.isFinite(setNumber) || !Number.isFinite(qIndex)) return null;
  return buildSinglePreloadedTaqQuestion(stream, subject, medium, setNumber, qIndex);
}
