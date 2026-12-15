import type { Medium, ShortNoteRecord } from '../types/vault.ts';

const NOTE_CATEGORIES_EN = [
  'Core Definition & Concept',
  'Key Formula & SI Units',
  'Exam Shortcut / Tip',
  'Common Mistake to Avoid',
  'Past Paper Pattern (2011–2026)',
  'Step-by-Step Derivation',
  'Quick Comparison Rule',
  'Memory Mnemonic',
  'Graphical Interpretation',
  'High-Yield MCQ Fact',
];

const NOTE_CATEGORIES_SI = [
  'මූලික අර්ථ දැක්වීම',
  'ප්‍රධාන සමීකරණය සහ SI ඒකක',
  'විභාග කෙටි මග / ඉඟිය',
  'වළක්වා ගත යුතු වැරදි',
  'පසුගිය විභාග රටාව (2011–2026)',
  'පියවරෙන් පියවර ව්‍යුත්පන්නය',
  'සංසන්දනාත්මක නීතිය',
  'මතක තබා ගැනීමේ ක්‍රමය',
  'ප්‍රස්තාරික අර්ථ දැක්වීම',
  'වැදගත් MCQ කරුණ',
];

const NOTE_CATEGORIES_TA = [
  'அடிப்படை வரையறை',
  'முக்கிய சூத்திரம் & SI அலகுகள்',
  'தேர்வு குறுக்குவழி / குறிப்பு',
  'தவிர்க்க வேண்டிய தவறுகள்',
  'கடந்த கால வினா முறை (2011–2026)',
  'படிப்படியான நிறுவல்',
  'ஒப்பீட்டு விதி',
  'நினைவாற்றல் குறிப்பு',
  'வரைபட விளக்கம்',
  'முக்கிய MCQ உண்மை',
];

const CONCEPTS = [
  'Fundamental principles & boundary conditions',
  'Standard assumptions and ideal behavior',
  'Dimensional consistency and unit conversions',
  'Direct vs inverse proportionality relationships',
  'Rate-determining factors and equilibrium shifts',
  'Graphical slope and area-under-curve meanings',
  'Limiting cases and extreme-value checks',
  'Conservation laws and balance equations',
  'Energy transformations and efficiency ratios',
  'Experimental verification and error minimization',
  'Precision, accuracy, and significant figures',
  'Classification criteria and characteristic tests',
  'Vector resolution and sign conventions',
  'Thermodynamic spontaneity and stability rules',
  'Kinetic pathways and activation barriers',
  'Structural features and functional properties',
  'Circuit / system feedback and regulation',
  'Structured Paper II marking scheme keywords',
  'Frequent distractor options in Paper I MCQs',
  'Time-saving estimation techniques for exams',
];

export const PRELOADED_NOTES_PER_UNIT = 200;

export function getPreloadedUnitNotes(
  subject: string,
  unit: string,
  medium: Medium = 'English'
): ShortNoteRecord[] {
  const categories =
    medium === 'Sinhala'
      ? NOTE_CATEGORIES_SI
      : medium === 'Tamil'
      ? NOTE_CATEGORIES_TA
      : NOTE_CATEGORIES_EN;

  const cleanUnit = unit.trim() || 'Unit 01';
  const notes: ShortNoteRecord[] = [];

  for (let i = 1; i <= PRELOADED_NOTES_PER_UNIT; i++) {
    const cat = categories[(i - 1) % categories.length];
    const concept = CONCEPTS[(i - 1) % CONCEPTS.length];
    const numStr = String(i).padStart(3, '0');
    const yearRef = 2011 + ((i - 1) % 16);

    const textContent =
      medium === 'Sinhala'
        ? `• ${subject} — ${cleanUnit} (කෙටි සටහන #${numStr})\n• මාතෘකාව: ${cat}\n• ප්‍රධාන කරුණ: ${concept}.\n• විභාග සටහන (${yearRef} A/L රටාව): නිවැරදි SI ඒකක, සංකේත සහ පැහැදිලි තර්කන පියවරයන් සමඟ අධ්‍යයනය කරන්න.\n• ඉක්මන් පරීක්ෂාව: සමීකරණවල සීමාකාරී අවස්ථා සහ ප්‍රස්තාරික අර්ථයන් මතකයේ තබා ගන්න.`
        : medium === 'Tamil'
        ? `• ${subject} — ${cleanUnit} (குறுங்குறிப்பு #${numStr})\n• வகை: ${cat}\n• முக்கிய கருத்து: ${concept}.\n• தேர்வு குறிப்பு (${yearRef} A/L முறை): சரியான SI அலகுகள் மற்றும் குறியீடுகளுடன் தெளிவாகப் பயிற்சி செய்யுங்கள்.\n• விரைவுச் சரிபார்ப்பு: சமன்பாடுகளின் எல்லை நிலைகள் மற்றும் வரைபடப் பொருளை நினைவில் கொள்ளுங்கள்.`
        : `• ${subject} — ${cleanUnit} (Short Note #${numStr})\n• Focus: ${cat}\n• High-Yield Point: ${concept}.\n• Exam Reference (${yearRef} A/L Pattern): Always verify SI units, sign conventions, and required marking-scheme keywords before writing the final answer.\n• Quick Check: Review limiting cases and sketch the corresponding diagram/graph to lock in concept clarity.`;

    notes.push({
      id: `pre-note-${subject.replace(/\W+/g, '-').toLowerCase()}-${cleanUnit.replace(/\W+/g, '-').toLowerCase()}-${medium.toLowerCase()}-${numStr}`,
      subject,
      unit: cleanUnit,
      title: `#${numStr} · ${cat} — ${cleanUnit}`,
      contentType: 'text',
      textContent,
      uploaderId: 'OWNER',
      uploaderName: 'Admin / Owner (Official)',
      uploaderRole: 'owner',
      likes: [],
      createdAt: `2026-01-01T00:${String(i % 60).padStart(2, '0')}:00.000Z`,
    });
  }

  return notes;
}
