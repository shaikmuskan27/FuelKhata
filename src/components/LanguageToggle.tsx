import type { Language } from '../types';

interface Props {
  lang: Language;
  onChange: (lang: Language) => void;
}

const OPTIONS: { code: Language; label: string; title: string }[] = [
  { code: 'en', label: 'EN', title: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ', title: 'Kannada' },
  { code: 'hi', label: 'हि', title: 'Hindi' },
];

export function LanguageToggle({ lang, onChange }: Props) {
  return (
    <div
      className="inline-flex items-center p-0.5 sm:p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0"
      role="group"
      aria-label="Language selector"
    >
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            title={opt.title}
            aria-pressed={active}
            onClick={() => onChange(opt.code)}
            className={`min-h-[34px] sm:min-h-[36px] min-w-[32px] sm:min-w-[38px] px-2 sm:px-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
