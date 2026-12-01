import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Home,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Leaf,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Navigation,
  PlusCircle,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react"

import BrandLogo from "@/components/BrandLogo"
import LanguageToggle from "@/components/LanguageToggle"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { getAccessToken } from "@/lib/api"
import {
  consumePendingRedirect,
  consumeRequestedAuthRole,
  getAuthNoticeForIntent,
  resolvePostLoginRoute,
  savePendingRedirect,
  saveRequestedAuthRole,
} from "@/lib/authRedirect"
import { getStoredUser } from "@/lib/format"
import { LANDING_COPY } from "@/lib/landingCopy"
import { useLanguage } from "@/lib/language"
import {
  fetchCurrentProfile,
  requireSupabase,
  saveCurrentProfile,
} from "@/lib/supabase"

const HOW_IT_WORKS_ICONS = [Search, CalendarClock, Navigation]

const FEATURE_ICONS = [
  Home,
  CalendarClock,
  ShieldCheck,
  SlidersHorizontal,
  LayoutDashboard,
  IndianRupee,
]

const KARNATAKA_CORRIDORS = [
  {
    city: "Bengaluru",
    areas: "MG Rd · Koramangala · Whitefield",
    dotClass: "bg-[#047857]",
  },
  {
    city: "Mysuru",
    areas: "Sayyaji Rao Rd · Vijayanagar",
    dotClass: "bg-[#d97706]",
  },
  {
    city: "Mangaluru",
    areas: "Hampankatta · Kadri",
    dotClass: "bg-[#dc2626]",
  },
  {
    city: "Hubballi",
    areas: "Vidyanagar · Gokul Rd",
    dotClass: "bg-slate-700",
  },
]

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [lang] = useLanguage()
  const copy = LANDING_COPY[lang] || LANDING_COPY.en
  const loginPanelRef = useRef(null)
  const emailInputRef = useRef(null)
  const hasToken = Boolean(getAccessToken())
  const storedUser = hasToken ? getStoredUser() : null

  const [authPrompt, setAuthPrompt] = useState(() => {
    if (location.state?.redirectTo || location.state?.intent) {
      const intent = location.state.intent || "find"
      return {
        intent,
        redirectTo: location.state.redirectTo || null,
        message: getAuthNoticeForIntent(intent),
      }
    }
    return null
  })

  useEffect(() => {
    if (location.state?.redirectTo || location.state?.intent) {
      const intent = location.state.intent || "find"
      if (location.state.redirectTo) {
        savePendingRedirect(location.state.redirectTo)
      }
      setAuthPrompt({
        intent,
        redirectTo: location.state.redirectTo || null,
        message: getAuthNoticeForIntent(intent),
      })
    }
  }, [location.state])

  function focusLoginPortal() {
    loginPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
    window.setTimeout(() => {
      if (emailInputRef.current) {
        emailInputRef.current.focus({ preventScroll: true })
      } else {
        document.getElementById("email")?.focus({ preventScroll: true })
      }
    }, 180)
  }

  function requireSignInFor(targetPath, intent) {
    if (getAccessToken()) {
      navigate(targetPath)
      return
    }
    savePendingRedirect(targetPath)
    setAuthPrompt({
      intent,
      redirectTo: targetPath,
      message: getAuthNoticeForIntent(intent),
    })
    focusLoginPortal()
  }

  function handleFindParking(targetPath = "/search") {
    requireSignInFor(targetPath, "find")
  }

  function handleListSpace() {
    requireSignInFor("/owner", "owner")
  }

  return (
    <div id="top" className="min-h-screen bg-[#faf8f5] text-slate-900">
      <div aria-hidden="true" className="karnataka-ribbon fixed inset-x-0 top-0 z-50" />
      <div className="md:grid md:grid-cols-[minmax(0,64%)_minmax(320px,36%)] lg:grid-cols-[minmax(0,68%)_minmax(360px,32%)]">
        {/* LEFT SECTION — Top Navigation */}
        <header className="sticky top-[2px] z-30 border-b border-[#e2ddd3] bg-[#faf8f5]/95 backdrop-blur-md md:col-start-1 md:row-start-1">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-3 shrink-0">
              <a
                href="#top"
                className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                aria-label="ParkMitra home"
              >
                <BrandLogo className="h-8 w-auto object-contain" />
              </a>
              <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-[#047857]/20 bg-[#047857]/5 px-2.5 py-0.5 font-kannada text-[11px] font-medium text-[#047857] whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-[#047857] animate-pulse" />
                {copy.brandBadge}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <nav
                aria-label="Landing navigation"
                className="flex flex-wrap items-center justify-end gap-0.5 sm:gap-1"
              >
                <a
                  href="#top"
                  className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold text-[#047857] transition-colors hover:bg-[#f0ece3] sm:px-2.5 sm:text-[13px]"
                >
                  {copy.nav.home}
                </a>
                <a
                  href="#how-it-works"
                  className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:px-2.5 sm:text-[13px]"
                >
                  {copy.nav.howItWorks}
                </a>
                <button
                  type="button"
                  onClick={() => handleFindParking("/search")}
                  className="cursor-pointer whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:px-2.5 sm:text-[13px]"
                >
                  {copy.nav.findParking}
                </button>
                <button
                  type="button"
                  onClick={handleListSpace}
                  className="cursor-pointer whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:px-2.5 sm:text-[13px]"
                >
                  {copy.nav.listSpace}
                </button>
                <a
                  href="#about"
                  className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:px-2.5 sm:text-[13px]"
                >
                  {copy.nav.about}
                </a>
              </nav>

              <LanguageToggle />

              <button
                type="button"
                onClick={handleListSpace}
                className="hidden cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#005d42] lg:inline-flex"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {copy.nav.hostBay}
              </button>
            </div>
          </div>
        </header>

        {/* LEFT SECTION — Hero */}
        <section
          aria-labelledby="hero-heading"
          className="pop-aura-hero border-b border-[#e6e1d8] bg-[#fbf9f6] md:col-start-1 md:row-start-2"
        >
          <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-300/80 bg-white/85 px-3.5 py-1 font-kannada text-xs font-semibold text-[#047857] shadow-sm backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#059669] animate-pulse" />
              <span>{copy.hero.pill}</span>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#b45309]">
                {copy.hero.verifiedNetwork}
              </span>
            </div>

            <h1
              id="hero-heading"
              className="mt-5 max-w-2xl font-heading text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.1rem] lg:leading-[1.08]"
            >
              {copy.hero.titleStart}{" "}
              <span className="pop-gradient-text">{copy.hero.titleAccent}</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">
              {copy.hero.subtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={() => handleFindParking("/search")}
                className="gap-2 rounded-xl bg-gradient-to-r from-[#047857] to-[#059669] px-6 text-white shadow-[0_12px_28px_-8px_rgba(4,120,87,0.55)] transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(4,120,87,0.65)]"
              >
                <Search className="h-4 w-4" />
                {copy.hero.ctaFind}
              </Button>

              <Button
                size="lg"
                variant="outline"
                onClick={handleListSpace}
                className="gap-2 rounded-xl border-[#d8d1c5] bg-white px-6 text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50/50"
              >
                <Home className="h-4 w-4 text-[#d97706]" />
                {copy.hero.ctaList}
              </Button>
            </div>

            <p className="mt-4 inline-flex items-center gap-2 font-mono text-xs font-medium text-slate-600">
              <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />
              <span>{copy.hero.livePulse}</span>
            </p>

            {/* Architectural House Parking Hero Photography Frame with Floating Telemetry */}
            <div className="group relative mt-8 overflow-hidden rounded-2xl border border-[#e2ddd3] bg-[#0b1120] shadow-[0_20px_50px_-15px_rgba(15,23,42,0.28)]">
              <div className="relative overflow-hidden">
                <img
                  src="/banners/house-parking-hero.jpg"
                  alt="Modern Bengaluru residential house compound with gated stone driveway and covered timber carport"
                  className="aspect-[16/9] w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                  fetchPriority="high"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/20"
                />

                {/* Top-Left Frosted Corridor Tag */}
                <div className="glass-telemetry absolute left-3.5 top-3.5 hidden items-center gap-2 rounded-xl px-3 py-2 sm:flex">
                  <MapPin className="h-4 w-4 text-[#d97706]" />
                  <div>
                    <p className="text-[11px] font-bold text-slate-900">
                      {copy.hero.overlayCorridorTitle}
                    </p>
                    <p className="font-mono text-[10px] text-slate-600">
                      {copy.hero.overlayCorridorSub}
                    </p>
                  </div>
                </div>

                {/* Bottom-Left Frosted Host Trust Tag */}
                <div className="glass-telemetry absolute bottom-3.5 left-3.5 flex items-center gap-2 rounded-xl px-3 py-2">
                  <ShieldCheck className="h-4 w-4 text-[#047857]" />
                  <div>
                    <p className="text-[11px] font-bold text-slate-900">
                      {copy.hero.overlayTrustTitle}
                    </p>
                    <p className="text-[10px] text-slate-600">
                      {copy.hero.overlayTrustSub}
                    </p>
                  </div>
                </div>

                {/* Bottom-Right Electric Emerald QR + ANPR Badge */}
                <div className="absolute bottom-3.5 right-3.5 hidden items-center gap-2 rounded-xl border border-emerald-400/40 bg-[#047857]/95 px-3 py-2 text-white shadow-lg backdrop-blur-md sm:flex">
                  <QrCode className="h-4 w-4 text-emerald-200" />
                  <div className="text-right">
                    <p className="font-mono text-[11px] font-bold tracking-wide">
                      {copy.hero.overlayPassBadge}
                    </p>
                    <p className="text-[10px] text-emerald-100">
                      {copy.hero.overlayPassSub}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 divide-y divide-slate-800/80 border-t border-slate-800/80 bg-[#0b1120] px-5 py-4 text-white md:grid-cols-3 md:divide-x md:divide-y-0">
                <div className="flex items-center gap-2.5 pt-1 md:pt-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <Home className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {copy.hero.strip[0].title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {copy.hero.strip[0].desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-3 md:pl-4 md:pt-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {copy.hero.strip[1].title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {copy.hero.strip[1].desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-3 md:pl-4 md:pt-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {copy.hero.strip[2].title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {copy.hero.strip[2].desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* House Parking Showcase Strip */}
            <div id="popular-formats" className="mt-9">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#047857]">
                    {copy.formats.eyebrow}
                  </p>
                  <h2 className="mt-1 font-heading text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                    {copy.formats.heading}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleFindParking("/search")}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
                >
                  {copy.formats.explore}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {copy.formats.items.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleFindParking("/search")}
                    className="pop-card group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#e2ddd3] bg-white text-left hover:border-[#047857]/50"
                  >
                    <div className="h-40 w-full overflow-hidden bg-slate-100">
                      <img
                        src={item.image}
                        alt={item.alt}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-slate-900 group-hover:text-[#047857]">
                          <Home
                            className={`h-3.5 w-3.5 shrink-0 ${
                              item.accent === "amber"
                                ? "text-[#d97706]"
                                : "text-[#047857]"
                            }`}
                          />
                          <span>{item.title}</span>
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="mt-3.5 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            item.accent === "amber"
                              ? "text-[#d97706]"
                              : "text-[#047857]"
                          }`}
                        />
                        <span>{item.tag}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Bento Trust & Driveway Potential Row */}
            <div className="mt-7 grid gap-4 lg:grid-cols-[1.35fr_0.95fr]">
              <div className="rounded-2xl border border-[#e2ddd3] bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-[#047857]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <h3 className="font-heading text-sm font-bold text-slate-900">
                    {copy.hero.bentoTrustTitle}
                  </h3>
                </div>
                <div className="mt-4 space-y-3">
                  {copy.hero.bentoTrustPoints.map((pt, idx) => (
                    <div key={pt.title} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#047857]">
                        {idx === 0 ? (
                          <KeyRound className="h-3.5 w-3.5" />
                        ) : idx === 1 ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <QrCode className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900">{pt.title}</p>
                        <p className="text-[11px] leading-4 text-slate-600">{pt.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#f4efe4] via-[#faf6ec] to-amber-50/70 p-5 shadow-sm">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#b45309]">
                    {copy.hero.bentoHostEyebrow}
                  </span>
                  <h3 className="mt-1 font-heading text-base font-bold text-slate-900">
                    {copy.hero.bentoHostTitle}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    {copy.hero.bentoHostDesc}
                  </p>
                </div>

                <div className="my-3.5 flex items-center justify-between rounded-xl border border-amber-200/80 bg-white px-3.5 py-2.5 shadow-sm">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {copy.hero.bentoHostStatLabel}
                    </p>
                    <p className="font-heading text-base font-extrabold text-[#047857]">
                      {copy.hero.bentoHostStatValue}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleListSpace}
                    className="bg-[#d97706] text-white hover:bg-[#b45309]"
                  >
                    {copy.hero.ctaList}
                  </Button>
                </div>

                <p className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                  <span>{copy.hero.bentoHostFeeNote}</span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#047857]">
                    <Clock className="h-3 w-3" />
                    24/7
                  </span>
                </p>
              </div>
            </div>

            {/* Active Karnataka Corridors Strip */}
            <div id="corridors" className="mt-8">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {copy.corridors.eyebrow}
                  </p>
                  <h3 className="font-heading text-lg font-bold tracking-tight text-slate-900">
                    {copy.corridors.heading}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#047857]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#047857] animate-pulse" />
                  {copy.corridors.status}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {KARNATAKA_CORRIDORS.map((corridor) => (
                  <button
                    key={corridor.city}
                    type="button"
                    onClick={() =>
                      handleFindParking(
                        `/search?location=${encodeURIComponent(corridor.city)}`
                      )
                    }
                    className="group flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e2ddd3] bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-[#047857] hover:shadow-sm"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${corridor.dotClass}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 group-hover:text-[#047857]">
                        {copy.corridors.cities[corridor.city] || corridor.city}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                        {corridor.areas}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT SECTION — Sticky Login Panel (appears immediately below Hero on mobile) */}
        <aside
          ref={loginPanelRef}
          id="login-panel"
          aria-label="Sign in to ParkMitra"
          className="relative overflow-hidden border-b border-[#e2ddd3] bg-[#070d18] text-slate-200 md:col-start-2 md:row-start-1 md:row-span-6 md:border-b-0 md:border-l md:border-slate-800/80"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl"
          />
          <div className="relative z-10 mx-auto flex max-w-md flex-col justify-between px-5 py-8 sm:px-8 md:sticky md:top-0 md:min-h-screen md:max-w-none md:px-7 md:py-7 lg:px-9">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 font-mono text-[11px]">
              <span className="font-semibold tracking-wider text-slate-300">
                {copy.auth.headerPass}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {copy.auth.accountRequired}
              </span>
            </div>

            <div className="my-6 rounded-3xl border border-white/80 bg-white p-6 text-slate-900 shadow-[0_28px_60px_-15px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.1)] sm:p-7 md:my-auto">
              <div className="mb-5 text-center">
                <BrandLogo className="mx-auto h-9 w-auto object-contain" />
                <h2 className="mt-4 font-heading text-xl font-bold tracking-tight text-slate-900">
                  {copy.auth.welcome}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {copy.auth.subtitle}
                </p>
              </div>

              {storedUser && (
                <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs">
                  <span className="truncate font-medium text-emerald-900">
                    {copy.auth.signedInAs} {storedUser.full_name || storedUser.email}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      navigate(storedUser.role === "owner" ? "/owner" : "/home")
                    }
                    className="h-7 shrink-0 bg-[#047857] px-2.5 text-[11px] text-white hover:bg-[#065f46]"
                  >
                    {copy.auth.openApp}
                  </Button>
                </div>
              )}

              {authPrompt ? (
                <div
                  role="status"
                  aria-live="polite"
                  className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs ${
                    authPrompt.intent === "owner"
                      ? "border-amber-200 bg-amber-50 text-amber-950"
                      : "border-emerald-200 bg-emerald-50 text-emerald-950"
                  }`}
                >
                  <div className="flex items-start gap-2 font-medium">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div>
                      <p>
                        {authPrompt.intent === "owner"
                          ? copy.auth.ownerNotice
                          : authPrompt.intent === "find"
                          ? copy.auth.findNotice
                          : authPrompt.message}
                      </p>
                      {authPrompt.intent === "owner" && (
                        <Link
                          to="/register?role=owner"
                          className="mt-1 inline-block font-semibold text-[#b45309] underline"
                        >
                          {copy.auth.newHostLink}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200/70 bg-emerald-50/80 px-3 py-2 text-[11px] font-medium text-[#047857]">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>{copy.auth.defaultNotice}</span>
                </div>
              )}

              <LoginForm
                authPrompt={authPrompt}
                emailInputRef={emailInputRef}
                copy={copy.auth}
              />
            </div>

            <div className="hidden border-t border-slate-800/80 pt-4 text-center md:block">
              <p className="font-mono text-[11px] tracking-wide text-slate-500">
                &copy; {new Date().getFullYear()} {copy.auth.footerImprint}
              </p>
            </div>
          </div>
        </aside>

        {/* LEFT SECTION — How ParkMitra Works */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="border-b border-[#e6e1d8] bg-[#f4f1ea]/55 md:col-start-1 md:row-start-3"
        >
          <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
                {copy.howItWorks.eyebrow}
              </p>
              <h2
                id="how-it-works-heading"
                className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                {copy.howItWorks.heading}
              </h2>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {copy.howItWorks.steps.map((item, idx) => {
                const Icon = HOW_IT_WORKS_ICONS[idx] || Search
                const isMiddle = idx === 1
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-[#e6e1d8] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-[#047857]/40 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                          isMiddle
                            ? "border-amber-200 bg-amber-50 text-[#b45309]"
                            : "border-emerald-200 bg-emerald-50 text-[#047857]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-4 font-heading text-base font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600">
                      {item.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* LEFT SECTION — Two-Sided Marketplace */}
        <section
          id="for-owners"
          aria-labelledby="marketplace-heading"
          className="border-b border-[#e6e1d8] bg-[#fbf9f6] md:col-start-1 md:row-start-4"
        >
          <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#b45309]">
                {copy.marketplace.eyebrow}
              </p>
              <h2
                id="marketplace-heading"
                className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                {copy.marketplace.heading}
              </h2>
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {/* For Drivers */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#e6e1d8] bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#047857]">
                    <Car className="h-4 w-4" />
                    {copy.marketplace.driversBadge}
                  </div>
                  <h3 className="mt-4 font-heading text-xl font-semibold text-slate-900">
                    {copy.marketplace.driversHeading}
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {copy.marketplace.driverPoints.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-sm text-slate-700"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => handleFindParking("/search")}
                    className="gap-2 border-[#d8d1c5] bg-[#faf8f5] hover:bg-[#f4f1ea]"
                  >
                    {copy.marketplace.driversCta}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* For House Owners */}
              <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0f172a] p-7 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-amber-500/10 blur-3xl"
                />
                <div className="relative z-10">
                  <div className="inline-flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300">
                    <Home className="h-4 w-4" />
                    {copy.marketplace.ownersBadge}
                  </div>
                  <h3 className="mt-4 font-heading text-xl font-semibold text-white">
                    {copy.marketplace.ownersHeading}
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {copy.marketplace.ownerPoints.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-sm text-slate-200"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="relative z-10 mt-7 pt-2">
                  <Button
                    onClick={handleListSpace}
                    className="gap-2 bg-[#d97706] text-white hover:bg-[#b45309]"
                  >
                    {copy.marketplace.ownersCta}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LEFT SECTION — Key Features */}
        <section
          aria-labelledby="features-heading"
          className="border-b border-[#e6e1d8] bg-[#f4f1ea]/55 md:col-start-1 md:row-start-5"
        >
          <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
                {copy.features.eyebrow}
              </p>
              <h2
                id="features-heading"
                className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                {copy.features.heading}
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {copy.features.items.map((feature, idx) => {
                const Icon = FEATURE_ICONS[idx] || Home
                return (
                  <div
                    key={feature.title}
                    className="rounded-2xl border border-[#e6e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-[#047857]/35"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e6e1d8] bg-[#faf8f5] text-[#047857]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 font-heading text-sm font-semibold text-slate-900">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-5 text-slate-600">
                      {feature.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* LEFT SECTION — Trust / About + Footer */}
        <div
          id="about"
          className="bg-[#fbf9f6] md:col-start-1 md:row-start-6"
        >
          <section
            aria-labelledby="trust-heading"
            className="border-b border-[#e6e1d8]"
          >
            <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
              <div className="rounded-2xl border border-[#e6e1d8] bg-[#f4f1ea] p-7 sm:p-9">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
                  {copy.about.eyebrow}
                </p>
                <h2
                  id="trust-heading"
                  className="mt-2 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
                >
                  {copy.about.heading}
                </h2>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
                  {copy.about.description}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-800">
                  <span className="inline-flex items-center gap-1.5">
                    <Leaf className="h-4 w-4 text-[#047857]" />
                    {copy.about.badges[0]}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Home className="h-4 w-4 text-[#047857]" />
                    {copy.about.badges[1]}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#d97706]" />
                    {copy.about.badges[2]}
                  </span>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Button
                    onClick={() => handleFindParking("/search")}
                    className="gap-1.5 bg-[#047857] text-white hover:bg-[#065f46]"
                  >
                    {copy.about.ctaFind}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleListSpace}
                    className="border-[#d8d1c5] bg-white hover:bg-[#faf8f5]"
                  >
                    {copy.about.ctaList}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <footer className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-7 w-auto object-contain" />
              <span>&copy; {new Date().getFullYear()} {copy.footer.copyright}</span>
            </div>
            <div className="flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => handleFindParking("/search")}
                className="cursor-pointer hover:text-slate-900"
              >
                {copy.footer.find}
              </button>
              <Link to="/register" className="hover:text-slate-900">
                {copy.footer.create}
              </Link>
              <a href="#how-it-works" className="hover:text-slate-900">
                {copy.footer.how}
              </a>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}

function LoginForm({ authPrompt, emailInputRef, copy }) {
  const navigate = useNavigate()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loginRole, setLoginRole] = useState(() =>
    authPrompt?.intent === "owner" ? "owner" : "user"
  )

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const [resetOpen, setResetOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState("")
  const [resetLoading, setResetLoading] = useState(false)
  const [resetMessage, setResetMessage] = useState("")
  const [resetError, setResetError] = useState("")
  const authPromptRef = useRef(authPrompt)

  useEffect(() => {
    authPromptRef.current = authPrompt
    if (authPrompt?.intent === "owner") {
      setLoginRole("owner")
    } else if (authPrompt?.intent === "find") {
      setLoginRole("user")
    }
  }, [authPrompt])

  useEffect(() => {
    let auth
    try {
      auth = requireSupabase()
    } catch {
      return
    }

    const { data: authListener } = auth.auth.onAuthStateChange(
      async (event, session) => {
        if (event === "SIGNED_IN" && session?.access_token) {
          try {
            setLoading(true)
            const profile = await fetchCurrentProfile(session.access_token)
            saveCurrentProfile(session.access_token, profile)
            const pending =
              consumePendingRedirect() || authPromptRef.current?.redirectTo
            const storedRole = consumeRequestedAuthRole()
            const requestedMode =
              storedRole ||
              (pending?.startsWith("/owner") ? "owner" : null)
            const destination = resolvePostLoginRoute({
              requestedMode,
              profileRole: profile.role,
              candidateRedirect: pending,
            })
            navigate(destination)
          } catch (err) {
            console.error("Google profile sync error:", err)
            setError(err?.message || "Could not load Google account profile.")
          } finally {
            setLoading(false)
          }
        }
      }
    )

    return () => {
      authListener?.subscription?.unsubscribe()
    }
  }, [navigate])

  async function handleGoogleSignIn(targetRole = loginRole) {
    try {
      setLoading(true)
      setError("")
      saveRequestedAuthRole(targetRole)
      if (targetRole === "owner") {
        const ownerTarget =
          authPrompt?.redirectTo?.startsWith("/owner")
            ? authPrompt.redirectTo
            : "/owner#profile"
        savePendingRedirect(ownerTarget)
      } else if (authPrompt?.redirectTo && !authPrompt.redirectTo.startsWith("/owner")) {
        savePendingRedirect(authPrompt.redirectTo)
      } else {
        savePendingRedirect("/home")
      }
      const auth = requireSupabase()
      const { error: oauthError } = await auth.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      })
      if (oauthError) throw oauthError
    } catch (err) {
      console.error("Google sign-in error:", err)
      setError(err?.message || "Google sign-in could not be started.")
      setLoading(false)
    }
  }

  async function handlePasswordReset(event) {
    event.preventDefault()
    setResetError("")
    setResetMessage("")
    if (!resetEmail.trim()) {
      setResetError(copy.resetEmpty)
      return
    }
    try {
      setResetLoading(true)
      const auth = requireSupabase()
      const { error: resetErr } = await auth.auth.resetPasswordForEmail(
        resetEmail.trim(),
        { redirectTo: `${window.location.origin}/` }
      )
      if (resetErr) throw resetErr
      setResetMessage(copy.resetSent)
    } catch (err) {
      setResetError(err?.message || "Could not send password reset email.")
    } finally {
      setResetLoading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const requestedMode = loginRole

    setLoading(true)
    setError("")
    let auth

    try {
      auth = requireSupabase()
      const { data, error: signInError } =
        await auth.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (signInError) {
        throw signInError
      }

      if (!data.session?.access_token) {
        throw new Error("Supabase did not return an active session.")
      }

      const profile = await fetchCurrentProfile(data.session.access_token)
      saveCurrentProfile(data.session.access_token, profile)

      const pending = consumePendingRedirect() || authPrompt?.redirectTo
      consumeRequestedAuthRole()
      const destination = resolvePostLoginRoute({
        requestedMode,
        profileRole: profile.role,
        candidateRedirect: pending,
      })
      navigate(destination)
    } catch (err) {
      console.error("Login error:", err)
      if (auth) {
        const { error: signOutError } = await auth.auth.signOut()
        if (signOutError) {
          console.error(
            "Could not clear failed sign-in session:",
            signOutError
          )
        }
      }

      setError(err instanceof Error ? err.message : "Unable to sign in")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <form className="space-y-4" onSubmit={handleSubmit} aria-busy={loading}>
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">
            {copy.rolePrompt}
          </span>
          <div
            role="group"
            aria-label={copy.rolePrompt}
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#e2ddd3] bg-[#f4f1ea] p-1"
          >
            <button
              type="button"
              onClick={() => setLoginRole("user")}
              aria-pressed={loginRole === "user"}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                loginRole === "user"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Car className="h-3.5 w-3.5 text-[#047857]" />
              {copy.roleDriver}
            </button>
            <button
              type="button"
              onClick={() => setLoginRole("owner")}
              aria-pressed={loginRole === "owner"}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                loginRole === "owner"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5 text-[#b45309]" />
              {copy.roleHost}
            </button>
          </div>
          {loginRole === "owner" && (
            <p className="text-[11px] leading-4 text-amber-800">
              {copy.hostSetupNote}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-slate-700">
            {copy.emailLabel}
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              ref={emailInputRef}
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={copy.emailPlaceholder}
              autoComplete="email"
              required
              className="border-[#e2ddd3] bg-[#faf8f5] pl-9 focus-visible:border-[#047857]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="password"
              className="text-xs font-medium text-slate-700"
            >
              {copy.passwordLabel}
            </Label>
            <button
              type="button"
              onClick={() => {
                setResetEmail(email)
                setResetError("")
                setResetMessage("")
                setResetOpen(true)
              }}
              className="cursor-pointer rounded text-xs font-medium text-[#047857] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
            >
              {copy.forgotPassword}
            </button>
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={copy.passwordPlaceholder}
              autoComplete="current-password"
              required
              className="border-[#e2ddd3] bg-[#faf8f5] pl-9 pr-10 focus-visible:border-[#047857]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600 focus:outline-none"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <div className="pt-1">
          <Button
            type="submit"
            disabled={loading}
            size="lg"
            className="w-full bg-[#047857] text-white hover:bg-[#065f46]"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {copy.signingIn}
              </>
            ) : (
              copy.signIn
            )}
          </Button>
        </div>

        <div className="flex items-center gap-3 py-1">
          <Separator className="flex-1" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {copy.orContinue}
          </span>
          <Separator className="flex-1" />
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => void handleGoogleSignIn(loginRole)}
          disabled={loading}
          className="w-full gap-2 border-[#e2ddd3] bg-[#faf8f5] hover:bg-[#f3efea]"
        >
          <GoogleIcon />
          {loginRole === "owner" ? copy.googleHost : copy.googleDriver}
        </Button>

        <p className="pt-2 text-center text-xs text-slate-500">
          {copy.noAccount}{" "}
          <button
            type="button"
            onClick={() =>
              navigate(loginRole === "owner" ? "/register?role=owner" : "/register")
            }
            className="cursor-pointer rounded font-semibold text-[#047857] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
          >
            {copy.signUp}
          </button>
        </p>
      </form>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={copy.resetTitle}
        description={copy.resetDesc}
      >
        <form onSubmit={handlePasswordReset} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">{copy.emailLabel}</Label>
            <Input
              id="reset-email"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder={copy.emailPlaceholder}
              required
            />
          </div>

          {resetError && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {resetError}
            </p>
          )}
          {resetMessage && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
            >
              {resetMessage}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetOpen(false)}
            >
              {copy.resetCancel}
            </Button>
            <Button type="submit" disabled={resetLoading}>
              {resetLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {copy.resetSending}
                </>
              ) : (
                copy.resetSend
              )}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 18 18" className="h-4 w-4 shrink-0">
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.797 2.715v2.258h2.909c1.702-1.567 2.684-3.875 2.684-6.613Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.468-.806 5.956-2.182l-2.909-2.258c-.806.54-1.836.86-3.047.86-2.344 0-4.328-1.585-5.037-3.715H.956v2.332A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.963 10.705A5.41 5.41 0 0 1 3.682 9c0-.592.102-1.168.281-1.705V4.963H.956A9 9 0 0 0 0 9c0 1.452.347 2.826.956 4.037l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.507.454 3.441 1.346l2.581-2.582C13.464.892 11.426 0 9 0A9 9 0 0 0 .956 4.963l3.007 2.332C4.672 5.165 6.656 3.58 9 3.58Z"
      />
    </svg>
  )
}
