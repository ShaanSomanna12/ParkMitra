import { useEffect, useState } from "react"

const STORAGE_KEY = "parkmitra_lang"
const LANG_EVENT = "parkmitra:langchange"

export function getStoredLanguage() {
  if (typeof window === "undefined") return "en"
  const saved = window.localStorage.getItem(STORAGE_KEY)
  return saved === "kn" ? "kn" : "en"
}

export function setStoredLanguage(lang) {
  const next = lang === "kn" ? "kn" : "en"
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, next)
    window.document.documentElement.lang = next
    window.dispatchEvent(new CustomEvent(LANG_EVENT, { detail: next }))
  }
  return next
}

export function useLanguage() {
  const [lang, setLangState] = useState(getStoredLanguage)

  useEffect(() => {
    window.document.documentElement.lang = lang

    function onLangChange(event) {
      const next = event?.detail === "kn" ? "kn" : getStoredLanguage()
      setLangState(next)
    }

    window.addEventListener(LANG_EVENT, onLangChange)
    window.addEventListener("storage", onLangChange)
    return () => {
      window.removeEventListener(LANG_EVENT, onLangChange)
      window.removeEventListener("storage", onLangChange)
    }
  }, [lang])

  function setLang(next) {
    setStoredLanguage(next)
    setLangState(next === "kn" ? "kn" : "en")
  }

  return [lang, setLang]
}
