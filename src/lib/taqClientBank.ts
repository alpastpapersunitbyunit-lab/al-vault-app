import { getClientUnitsForSubject } from './syllabusUnits.ts';
import type { Medium, QuestionRecord, StreamId } from '../types/vault.ts';

export const TAQ_MCQS_PER_SET = 50;
const PRELOADED_YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016];

export const TAQ_LOCAL_EDITS_KEY = 'lav_taq_question_edits_v1';

export function readLocalTaqEdits(): Record<string, QuestionRecord> {
  try {
    const raw = window.localStorage.getItem(TAQ_LOCAL_EDITS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, QuestionRecord>) : {};
  } catch {
    return {};
  }
}

export function saveLocalTaqEdit(question: QuestionRecord): Record<string, QuestionRecord> {
  const current = readLocalTaqEdits();
  const next = { ...current, [question.id]: question };
  try {
    window.localStorage.setItem(TAQ_LOCAL_EDITS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function getSetUnitClient(subject: string, setNumber: number): string {
  const units = getClientUnitsForSubject(subject);
  const idx = Math.max(0, Math.min(units.length - 1, (setNumber - 1) % units.length));
  return units[idx];
}

interface QuestionTemplate {
  en: { prompt: string; correct: string; distractors: string[]; explanation: string };
  si: { prompt: string; correct: string; distractors: string[]; explanation: string };
  ta: { prompt: string; correct: string; distractors: string[]; explanation: string };
}

function getTemplates(subject: string, unitTopic: string, year: number, qNum: number): QuestionTemplate[] {
  return [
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
        prompt: `In a practical or graphical evaluation of ${unitTopic} (Set problem #${qNum}), how is the key parameter or trend most reliably verified?`,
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
        prompt: `${unitTopic} ඒකකයේ ප්‍රායෝගික හෝ ප්‍රස්ථාරික ඇගයීමකදී (ප්‍රශ්න අංක ${qNum}), ප්‍රධාන පරාමිතියක් හෝ ප්‍රවණතාවක් වඩාත් විශ්වාසදායක ලෙස තහවුරු කරගන්නේ කෙසේද?`,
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
        prompt: `${unitTopic} அலகின் செய்முறை அல்லது வரைபட மதிப்பீட்டில் (வினா #${qNum}), முக்கிய அளவுருவை அல்லது போக்கை மிக நம்பகமான முறையில் எவ்வாறு உறுதிப்படுத்தலாம்?`,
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
}

export function buildClientPreloadedTaqQuestion(
  stream: StreamId,
  subject: string,
  medium: Medium,
  setNumber: number,
  qIndex: number
): QuestionRecord {
  const safeSet = Math.max(1, Math.min(10, setNumber));
  const safeQ = Math.max(1, Math.min(TAQ_MCQS_PER_SET, qIndex));
  const unit = getSetUnitClient(subject, safeSet);
  const unitTopic = unit.split('·')[1]?.trim() || unit;
  const year = PRELOADED_YEARS[(safeQ + safeSet) % PRELOADED_YEARS.length];
  const correctOptionIndex = (safeSet + safeQ) % 5;
  const encodedSubject = encodeURIComponent(subject);
  const id = `taq-bank::${stream}::${encodedSubject}::${medium}::${safeSet}::${safeQ}`;

  const templates = getTemplates(subject, unitTopic, year, safeQ);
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
    type: 'mcq',
    taqSet: safeSet,
    prompt: langBlock.prompt,
    options,
    correctOptionIndex,
    explanation: langBlock.explanation,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

export function buildClientSet50TaqQuestions(
  stream: StreamId,
  subject: string,
  medium: Medium,
  setNumber: number
): QuestionRecord[] {
  return Array.from({ length: TAQ_MCQS_PER_SET }, (_, i) =>
    buildClientPreloadedTaqQuestion(stream, subject, medium, setNumber, i + 1)
  );
}

/**
 * Guarantees exactly 50 unique MCQs for the selected Stream, Subject, Medium, and Set,
 * applying any server DB questions and local owner edits cleanly without ever returning an empty array.
 */
export function ensureFull50TaqQuestions(
  stream: StreamId,
  subject: string,
  medium: Medium,
  setNumber: number,
  apiQuestions: QuestionRecord[] = [],
  localEdits: Record<string, QuestionRecord> = {}
): QuestionRecord[] {
  const base50 = buildClientSet50TaqQuestions(stream, subject, medium, setNumber);
  const byId = new Map<string, QuestionRecord>();

  // Put server questions that belong to this exact set first (overrides matching IDs)
  for (const q of apiQuestions) {
    if (q && q.id) {
      byId.set(q.id, q);
    }
  }

  // Merge: keep all 50 deterministic slots in order, substituting any saved override by ID
  const result: QuestionRecord[] = [];
  const usedIds = new Set<string>();

  // Include any custom non-taq-bank DB questions uploaded for this set at the top
  for (const q of apiQuestions) {
    if (!q || !q.id) continue;
    if (!q.id.startsWith('taq-bank::') && !usedIds.has(q.id) && result.length < TAQ_MCQS_PER_SET) {
      result.push(localEdits[q.id] || q);
      usedIds.add(q.id);
    }
  }

  // Fill remaining slots up to 50 from base50 (applying server DB override, then local edit override)
  for (const base of base50) {
    if (result.length >= TAQ_MCQS_PER_SET) break;
    if (usedIds.has(base.id)) continue;
    const merged = localEdits[base.id] || byId.get(base.id) || base;
    result.push(merged);
    usedIds.add(base.id);
  }

  return result;
}
