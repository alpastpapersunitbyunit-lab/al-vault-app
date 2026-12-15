import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Globe } from 'lucide-react';

export type UiLang = 'si' | 'en' | 'ta';

const LANG_STORAGE_KEY = 'lav_ui_lang_v1';

const DICT: Record<UiLang, Record<string, string>> = {
  en: {
    appName: 'Lanka A/L Vault',
    ownerTitle: 'Lanka A/L Vault — Owner Control Center',
    navDashboard: 'Dashboard',
    navTaq: 'TAQ Practice',
    navPastPapers: 'Unit-Wise Past Papers',
    navShortNotes: 'Short Notes',
    navPdfPapers: 'Past Paper PDFs',
    navLeaderboard: 'Leaderboard',
    navAiTutor: 'AI Visual Tutor',
    navProfile: 'Profile',
    signOut: 'Sign Out',
    previewStudent: 'Preview Student App',
    backToOwner: '← Back to Owner Dashboard',
    systemHealthy: 'System Healthy',
    autoRepaired: 'Auto-Repaired',
    commentsTitle: 'Comments & Discussion',
    commentsPlaceholder: 'Ask a question, share a tip, or discuss this topic...',
    postComment: 'Post Comment',
    reply: 'Reply',
    writeReply: 'Write a reply...',
    sendReply: 'Send Reply',
    noComments: 'No comments yet. Start the discussion!',
    shortNotesTitle: 'Short Notes (Unit by Unit)',
    shortNotesSubtitle: 'Official admin notes and student-shared summaries for every unit.',
    uploadShortNote: 'Upload Short Note',
    noteTitle: 'Note Title',
    noteTextPlaceholder: 'Write a concise short note summary, key formulas, or tips...',
    publishNote: 'Publish Short Note',
    downloadNote: 'View / Download',
    uploadedByStudent: 'Student',
    uploadedByOwner: 'Admin / Owner (Official)',
    delete: 'Delete',
    like: 'Like',
    tabParser: 'Upload Full PDF (AI)',
    tabTaq: 'TAQ Manager',
    tabPapers: 'Past Papers & Units',
    tabNotes: 'Short Notes & Moderation',
    tabQa: 'Q&A Builder',
    tabStudents: 'Students & Security',
    tabSettings: 'Setup & API Integrations',
    allYearsRange: 'All Years (2011–2026)',
    allMediums: 'All Mediums',
  },
  si: {
    appName: 'ලංකා උසස් පෙළ වෝල්ට්',
    ownerTitle: 'ලංකා උසස් පෙළ වෝල්ට් — පාලන මධ්‍යස්ථානය',
    navDashboard: 'ප්‍රධාන පුවරුව',
    navTaq: 'TAQ පුහුණුව',
    navPastPapers: 'ඒකක වශයෙන් පසුගිය ප්‍රශ්න',
    navShortNotes: 'කෙටි සටහන්',
    navPdfPapers: 'PDF ප්‍රශ්න පත්‍ර',
    navLeaderboard: 'ලකුණු පුවරුව',
    navAiTutor: 'AI ගුරුවරයා',
    navProfile: 'ගිණුම',
    signOut: 'ඉවත් වන්න',
    previewStudent: 'ශිෂ්‍ය දසුන බලන්න',
    backToOwner: '← පාලන පුවරුවට යන්න',
    systemHealthy: 'පද්ධතිය නිරෝගීයි',
    autoRepaired: 'ස්වයංක්‍රීයව සැකසුණි',
    commentsTitle: 'අදහස් සහ සාකච්ඡා',
    commentsPlaceholder: 'ප්‍රශ්නයක් අසන්න, ඉඟියක් බෙදාගන්න හෝ සාකච්ඡා කරන්න...',
    postComment: 'අදහස පළ කරන්න',
    reply: 'පිළිතුරු දෙන්න',
    writeReply: 'පිළිතුරක් ලියන්න...',
    sendReply: 'යවන්න',
    noComments: 'තවම අදහස් නොමැත. පළමු අදහස ඔබ එක් කරන්න!',
    shortNotesTitle: 'කෙටි සටහන් (ඒකකයෙන් ඒකකයට)',
    shortNotesSubtitle: 'නිල ගුරු සටහන් සහ සිසුන් විසින් බෙදාගත් කෙටි සටහන්.',
    uploadShortNote: 'කෙටි සටහනක් එක් කරන්න',
    noteTitle: 'සටහනේ මාතෘකාව',
    noteTextPlaceholder: 'කෙටි සටහන්, වැදගත් සමීකරණ හෝ ඉඟි මෙහි ලියන්න...',
    publishNote: 'සටහන පළ කරන්න',
    downloadNote: 'බලන්න / බාගන්න',
    uploadedByStudent: 'ශිෂ්‍යයා',
    uploadedByOwner: 'Admin / හිමිකරු (නිල)',
    delete: 'මකන්න',
    like: 'කැමතියි',
    tabParser: 'PDF උඩුගත (AI)',
    tabTaq: 'TAQ කළමනාකරු',
    tabPapers: 'ප්‍රශ්න පත්‍ර සහ ඒකක',
    tabNotes: 'කෙටි සටහන් සහ අදහස්',
    tabQa: 'ප්‍රශ්න සාදන්නා',
    tabStudents: 'සිසුන් සහ ආරක්ෂාව',
    tabSettings: 'සැකසුම් සහ API',
    allYearsRange: 'සියලු වසර (2011–2026)',
    allMediums: 'සියලු මාධ්‍ය',
  },
  ta: {
    appName: 'இலங்கை உயர்தர வோல்ட்',
    ownerTitle: 'இலங்கை உயர்தர வோல்ட் — கட்டுப்பாட்டு மையம்',
    navDashboard: 'முகப்பு',
    navTaq: 'TAQ பயிற்சி',
    navPastPapers: 'அலகுவாரி கடந்த கால வினாக்கள்',
    navShortNotes: 'குறுங்குறிப்புகள்',
    navPdfPapers: 'PDF வினாத்தாள்கள்',
    navLeaderboard: 'தரவரிசை',
    navAiTutor: 'AI ஆசிரியர்',
    navProfile: 'சுயவிவரம்',
    signOut: 'வெளியேறு',
    previewStudent: 'மாணவர் பார்வை',
    backToOwner: '← கட்டுப்பாட்டு மையத்திற்கு',
    systemHealthy: 'கணினி சீராக உள்ளது',
    autoRepaired: 'தானாக சரிசெய்யப்பட்டது',
    commentsTitle: 'கருத்துக்கள் & கலந்துரையாடல்',
    commentsPlaceholder: 'கேள்வி கேளுங்கள், குறிப்புகளைப் பகிருங்கள்...',
    postComment: 'கருத்து இடு',
    reply: 'பதிலளி',
    writeReply: 'பதில் எழுதுங்கள்...',
    sendReply: 'அனுப்பு',
    noComments: 'இதுவரை கருத்துக்கள் இல்லை. முதலில் தொடங்குங்கள்!',
    shortNotesTitle: 'குறுங்குறிப்புகள் (அலகு வாரியாக)',
    shortNotesSubtitle: 'அதிகாரப்பூர்வ மற்றும் மாணவர்கள் பகிர்ந்த குறுங்குறிப்புகள்.',
    uploadShortNote: 'குறுங்குறிப்பு பதிவேற்று',
    noteTitle: 'குறிப்பு தலைப்பு',
    noteTextPlaceholder: 'முக்கிய சூத்திரங்கள், சுருக்கங்கள் அல்லது குறிப்புகளை எழுதுங்கள்...',
    publishNote: 'வெளியிடு',
    downloadNote: 'பார்வையிடு / பதிவிறக்கு',
    uploadedByStudent: 'மாணவர்',
    uploadedByOwner: 'Admin / உரிமையாளர் (அதிகாரப்பூர்வ)',
    delete: 'நீக்கு',
    like: 'விருப்பம்',
    tabParser: 'PDF பதிவேற்றம் (AI)',
    tabTaq: 'TAQ மேலாளர்',
    tabPapers: 'வினாத்தாள்கள் & அலகுகள்',
    tabNotes: 'குறிப்புகள் & கருத்துக்கள்',
    tabQa: 'வினா உருவாக்கி',
    tabStudents: 'மாணவர்கள் & பாதுகாப்பு',
    tabSettings: 'அமைப்புகள் & API',
    allYearsRange: 'எல்லா ஆண்டுகள் (2011–2026)',
    allMediums: 'எல்லா மொழிகள்',
  },
};

interface LanguageContextValue {
  lang: UiLang;
  setLang: (lang: UiLang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => DICT.en[key] || key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<UiLang>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'si' || saved === 'en' || saved === 'ta') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  const setLang = (next: UiLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key: string): string => DICT[lang][key] || DICT.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLanguage();
  return (
    <div className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 ${className}`}>
      <Globe className="h-3.5 w-3.5 text-blue-500 shrink-0" />
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as UiLang)}
        aria-label="Select Interface Language"
        className="bg-transparent text-[11px] font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
      >
        <option value="si" className="bg-white dark:bg-slate-900">සිංහල (Sinhala)</option>
        <option value="en" className="bg-white dark:bg-slate-900">English</option>
        <option value="ta" className="bg-white dark:bg-slate-900">தமிழ் (Tamil)</option>
      </select>
    </div>
  );
}
