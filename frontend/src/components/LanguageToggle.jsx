import { useLanguage } from "@/lib/language"
import { cn } from "@/lib/utils"

export default function LanguageToggle({ className }) {
  const [lang, setLang] = useLanguage()

  return (
    <div
      role="group"
      aria-label="Language selector"
      className={cn(
        "inline-flex items-center rounded-lg border border-[#e2ddd3] bg-[#f4f1ea] p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={cn(
          "cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold transition-all",
          lang === "en"
            ? "bg-[#047857] text-white shadow-xs"
            : "text-slate-600 hover:text-slate-950"
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("kn")}
        aria-pressed={lang === "kn"}
        className={cn(
          "cursor-pointer rounded-md px-2 py-1 font-kannada text-[11px] font-semibold transition-all",
          lang === "kn"
            ? "bg-[#047857] text-white shadow-xs"
            : "text-slate-600 hover:text-slate-950"
        )}
      >
        ಕನ್ನಡ
      </button>
    </div>
  )
}
