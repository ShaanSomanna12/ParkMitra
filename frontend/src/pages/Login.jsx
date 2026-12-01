import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  Lock,
  Mail,
  Navigation,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react"

import BrandLogo from "@/components/BrandLogo"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { getAccessToken } from "@/lib/api"
import {
  consumePendingRedirect,
  getAuthNoticeForIntent,
  resolvePostLoginRoute,
  savePendingRedirect,
} from "@/lib/authRedirect"
import { getStoredUser } from "@/lib/format"
import {
  fetchCurrentProfile,
  requireSupabase,
  saveCurrentProfile,
} from "@/lib/supabase"

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Discover House Spots",
    description: "Browse gated home driveways and residential carports near your destination.",
    icon: Search,
  },
  {
    step: "02",
    title: "Book Securely",
    description: "Pick your arrival window and confirm your private bay in seconds.",
    icon: CalendarClock,
  },
  {
    step: "03",
    title: "Park with QR Access",
    description: "Check in smoothly at the homeowner's gate with your digital pass.",
    icon: Navigation,
  },
]

const DRIVER_POINTS = [
  "Park inside gated residential driveways instead of crowded streets.",
  "Filter by covered roofs, CCTV security, and night lighting.",
  "Reserve a dedicated home bay before leaving.",
  "Check in smoothly using a digital QR gate pass.",
]

const OWNER_POINTS = [
  "Earn extra income from your empty house driveway or carport.",
  "Control available hours, days, and hourly rates.",
  "Verify guests cleanly with QR passes and vehicle plate checks.",
  "Manage all residential bookings in one dashboard.",
]

const KEY_FEATURES = [
  {
    title: "Verified House Driveways",
    description:
      "Quiet residential compounds, stilt bays, and shaded carports across local neighborhoods.",
    icon: Home,
  },
  {
    title: "Conflict-Free Time Windows",
    description:
      "Real-time availability matching ensures your reserved home bay stays exclusively yours.",
    icon: CalendarClock,
  },
  {
    title: "Protected Checkout",
    description:
      "Instant digital confirmation and hosted Stripe settlement before you arrive.",
    icon: ShieldCheck,
  },
  {
    title: "House Security Filters",
    description:
      "Choose covered carports, CCTV monitoring, and well-lit residential gates.",
    icon: SlidersHorizontal,
  },
  {
    title: "QR & Gate Verification",
    description:
      "Single-use QR gate passes for drivers and camera plate checks for homeowners.",
    icon: LayoutDashboard,
  },
  {
    title: "Transparent Hourly Rates",
    description:
      "Clear upfront pricing set directly by homeowners with zero surprise add-ons.",
    icon: IndianRupee,
  },
]

const HOUSE_SPACE_TYPES = [
  {
    title: "Gated House Driveway",
    subtitle: "Private compound gate · Paver bay · CCTV",
    image: "/parking/image1.jpg",
    alt: "Gated independent house stone-paved driveway parking bay in Mysuru",
  },
  {
    title: "Residential Stilt Bay",
    subtitle: "Covered ground floor · Marked bay · Bright LED",
    image: "/parking/image3.jpg",
    alt: "Sunlit residential apartment ground-floor stilt parking bay in Bengaluru",
  },
  {
    title: "Lit Home Carport",
    subtitle: "Timber porch shelter · Security lights · Safe entry",
    image: "/parking/image2.jpg",
    alt: "Warm lit residential house porch and covered parking bay at twilight",
  },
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
        <header className="sticky top-[2px] z-30 border-b border-[#e6e1d8] bg-[#faf8f5]/95 backdrop-blur-md md:col-start-1 md:row-start-1">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-3 shrink-0">
              <a
                href="#top"
                className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                aria-label="ParkMitra home"
              >
                <BrandLogo className="h-8 w-auto object-contain" />
              </a>
              <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-[#e6e1d8] bg-[#f4f1ea] px-2.5 py-0.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
                ಕರ್ನಾಟಕ · Karnataka
              </span>
            </div>

            <nav
              aria-label="Landing navigation"
              className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5"
            >
              <a
                href="#top"
                className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#047857] transition-colors hover:bg-[#f0ece3] sm:text-sm"
              >
                Home
              </a>
              <a
                href="#how-it-works"
                className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:text-sm"
              >
                How It Works
              </a>
              <button
                type="button"
                onClick={() => handleFindParking("/search")}
                className="cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:text-sm"
              >
                Find Parking
              </button>
              <button
                type="button"
                onClick={handleListSpace}
                className="cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:text-sm"
              >
                List Your Space
              </button>
              <a
                href="#about"
                className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#f0ece3] hover:text-slate-950 sm:text-sm"
              >
                About
              </a>
            </nav>
          </div>
        </header>

        {/* LEFT SECTION — Hero */}
        <section
          aria-labelledby="hero-heading"
          className="subtle-grid-bg border-b border-[#e6e1d8] bg-[#fbf9f6] md:col-start-1 md:row-start-2"
        >
          <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/90 bg-[#f4f1ea] px-3.5 py-1 text-xs font-semibold text-[#047857]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
              ನಮ್ಮ ಕರ್ನಾಟಕ · Verified House &amp; Home Parking
            </div>

            <h1
              id="hero-heading"
              className="mt-5 max-w-2xl font-heading text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]"
            >
              Your House Driveway.{" "}
              <span className="text-[#047857]">Someone&apos;s Safe Spot.</span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
              Book gated home driveways, covered house carports, and residential
              compound bays across Karnataka — or turn your unused home space
              into steady earnings.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={() => handleFindParking("/search")}
                className="gap-2 bg-[#047857] px-6 text-white shadow-sm hover:bg-[#065f46]"
              >
                <Search className="h-4 w-4" />
                Find House Parking
              </Button>

              <Button
                size="lg"
                variant="outline"
                onClick={handleListSpace}
                className="gap-2 border-[#d8d1c5] bg-white px-6 text-slate-900 shadow-sm hover:bg-[#f4f1ea]"
              >
                <Home className="h-4 w-4 text-[#b45309]" />
                List Your Home Space
              </Button>
            </div>

            {/* Clean House Parking Hero Photography Frame */}
            <div className="mt-8 overflow-hidden rounded-2xl border border-[#e6e1d8] bg-slate-950 shadow-[0_18px_42px_rgba(15,23,42,0.10)]">
              <img
                src="/banners/house-parking-hero.jpg"
                alt="Modern Bengaluru residential house compound with gated stone driveway and covered timber carport"
                className="aspect-[16/9] w-full object-cover"
                fetchPriority="high"
              />

              <div className="grid gap-3 border-t border-slate-800/80 bg-[#0b1120] px-5 py-4 text-white sm:grid-cols-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <Home className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Private House Bays
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Gated driveways &amp; covered carports
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Digital Gate Pass
                    </p>
                    <p className="text-[11px] text-slate-400">
                      QR check-in at the compound gate
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Verified Checkout
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Stripe &amp; plate check-in protection
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* House Parking Showcase Strip */}
            <div className="mt-7">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Popular House Parking Formats
                </p>
                <button
                  type="button"
                  onClick={() => handleFindParking("/search")}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
                >
                  Explore all bays
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-3">
                {HOUSE_SPACE_TYPES.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleFindParking("/search")}
                    className="group overflow-hidden rounded-2xl border border-[#e6e1d8] bg-white text-left shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#047857]/40 hover:shadow-md"
                  >
                    <div className="overflow-hidden bg-slate-100">
                      <img
                        src={item.image}
                        alt={item.alt}
                        className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-3.5">
                      <p className="font-heading text-xs font-semibold text-slate-900 group-hover:text-[#047857] sm:text-sm">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Karnataka Corridors Strip */}
            <div className="mt-6">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Karnataka Parking Corridors
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {KARNATAKA_CORRIDORS.map((corridor) => (
                  <button
                    key={corridor.city}
                    type="button"
                    onClick={() =>
                      handleFindParking(
                        `/search?location=${encodeURIComponent(corridor.city)}`
                      )
                    }
                    className="group flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e6e1d8] bg-white px-3.5 py-2.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-[#047857]/40 hover:shadow-sm"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${corridor.dotClass}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 group-hover:text-[#047857]">
                        {corridor.city}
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
          className="border-b border-[#e6e1d8] bg-[#f4f1ea] md:col-start-2 md:row-start-1 md:row-span-6 md:border-b-0 md:border-l md:border-slate-800 md:bg-[#0b1120]"
        >
          <div className="mx-auto flex max-w-md flex-col justify-between px-5 py-8 sm:px-8 md:sticky md:top-0 md:min-h-screen md:max-w-none md:px-7 md:py-7 lg:px-9">
            <div className="hidden items-center justify-between pb-4 md:flex">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                KA Smart Mobility Pass
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                ACCOUNT REQUIRED
              </span>
            </div>

            <div className="my-auto rounded-2xl border border-[#e6e1d8] bg-white p-6 shadow-[0_12px_36px_rgba(2,6,23,0.12)] sm:p-7 md:border-slate-800/70 md:shadow-[0_18px_48px_rgba(2,6,23,0.45)]">
              <div className="mb-5">
                <BrandLogo className="h-8 w-auto object-contain" />
                <h2 className="mt-5 font-heading text-xl font-semibold tracking-tight text-slate-900">
                  Welcome to ParkMitra
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Sign in is required to find parking or list your space.
                </p>
              </div>

              {storedUser && (
                <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs">
                  <span className="truncate font-medium text-emerald-900">
                    Signed in as {storedUser.full_name || storedUser.email}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      navigate(storedUser.role === "owner" ? "/owner" : "/home")
                    }
                    className="h-7 shrink-0 bg-[#047857] px-2.5 text-[11px] text-white hover:bg-[#065f46]"
                  >
                    Open App
                  </Button>
                </div>
              )}

              {authPrompt && (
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
                      <p>{authPrompt.message}</p>
                      {authPrompt.intent === "owner" && (
                        <Link
                          to="/register?role=owner"
                          className="mt-1 inline-block font-semibold text-[#b45309] underline"
                        >
                          New host? Create an owner account
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <LoginForm
                authPrompt={authPrompt}
                emailInputRef={emailInputRef}
              />
            </div>

            <p className="mt-5 hidden text-center font-mono text-[11px] leading-5 text-slate-400 md:block">
              &copy; {new Date().getFullYear()} ParkMitra &middot; Karnataka
            </p>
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
                How ParkMitra Works
              </p>
              <h2
                id="how-it-works-heading"
                className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                From search to parked in three steps
              </h2>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item, idx) => {
                const Icon = item.icon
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
                Two-Sided Marketplace
              </p>
              <h2
                id="marketplace-heading"
                className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                Built for everyday drivers and house owners
              </h2>
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {/* For Drivers */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#e6e1d8] bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#047857]">
                    <Car className="h-4 w-4" />
                    For Drivers
                  </div>
                  <h3 className="mt-4 font-heading text-xl font-semibold text-slate-900">
                    Park safely inside neighborhood house bays
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {DRIVER_POINTS.map((point) => (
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
                    Explore house parking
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
                    For House Owners
                  </div>
                  <h3 className="mt-4 font-heading text-xl font-semibold text-white">
                    Turn your idle house driveway or carport into revenue
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {OWNER_POINTS.map((point) => (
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
                    List your space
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
                Platform Capabilities
              </p>
              <h2
                id="features-heading"
                className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                Everything required for effortless parking
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {KEY_FEATURES.map((feature) => {
                const Icon = feature.icon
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
                  About ParkMitra
                </p>
                <h2
                  id="trust-heading"
                  className="mt-2 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
                >
                  Making Neighborhood Parking Smarter.
                </h2>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
                  While drivers spend minutes circling busy streets, private home
                  driveways, residential carports, and compound bays sit empty
                  just around the corner. ParkMitra unlocks trusted house parking
                  across Karnataka neighborhoods so drivers find safe spots
                  quickly and homeowners earn securely.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Button
                    onClick={() => handleFindParking("/search")}
                    className="gap-1.5 bg-[#047857] text-white hover:bg-[#065f46]"
                  >
                    Find House Parking
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleListSpace}
                    className="border-[#d8d1c5] bg-white hover:bg-[#faf8f5]"
                  >
                    List Your Home Space
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <footer className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-7 w-auto object-contain" />
              <span>&copy; {new Date().getFullYear()} ParkMitra &middot; Karnataka.</span>
            </div>
            <div className="flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => handleFindParking("/search")}
                className="cursor-pointer hover:text-slate-900"
              >
                Find Parking
              </button>
              <Link to="/register" className="hover:text-slate-900">
                Create Account
              </Link>
              <a href="#how-it-works" className="hover:text-slate-900">
                How It Works
              </a>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}

function LoginForm({ authPrompt, emailInputRef }) {
  const navigate = useNavigate()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [loginMode, setLoginMode] = useState(null)
  const [error, setError] = useState("")

  const [resetOpen, setResetOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState("")
  const [resetLoading, setResetLoading] = useState(false)
  const [resetMessage, setResetMessage] = useState("")
  const [resetError, setResetError] = useState("")
  const authPromptRef = useRef(authPrompt)

  useEffect(() => {
    authPromptRef.current = authPrompt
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
            const destination = resolvePostLoginRoute({
              requestedMode: pending?.startsWith("/owner") ? "owner" : null,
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

  async function handleGoogleSignIn() {
    try {
      setLoading(true)
      setError("")
      if (authPrompt?.redirectTo) {
        savePendingRedirect(authPrompt.redirectTo)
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
      setResetError("Enter your account email address.")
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
      setResetMessage("Password reset instructions sent. Check your inbox.")
    } catch (err) {
      setResetError(err?.message || "Could not send password reset email.")
    } finally {
      setResetLoading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const requestedMode =
      event.nativeEvent.submitter?.value === "owner" ? "owner" : "user"

    setLoading(true)
    setLoginMode(requestedMode)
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
      setLoginMode(null)
    }
  }

  return (
    <>
      <form className="space-y-4" onSubmit={handleSubmit} aria-busy={loading}>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-slate-700">
            Email address
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              ref={emailInputRef}
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="password"
              className="text-xs font-medium text-slate-700"
            >
              Password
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
              Forgot password?
            </button>
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              className="pl-9 pr-10"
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

        <div className="space-y-2.5 pt-1">
          <Button
            type="submit"
            name="login-mode"
            value="user"
            disabled={loading}
            size="lg"
            className="w-full bg-[#047857] text-white hover:bg-[#065f46]"
          >
            {loading && loginMode === "user" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign In"
            )}
          </Button>

          <Button
            type="submit"
            name="login-mode"
            value="owner"
            variant="outline"
            size="lg"
            disabled={loading}
            className={`w-full gap-2 ${
              authPrompt?.intent === "owner"
                ? "border-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100"
                : "border-[#d8d1c5] hover:bg-[#f4f1ea]"
            }`}
          >
            {loading && loginMode === "owner" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in as owner...
              </>
            ) : (
              <>
                <Building2 className="h-4 w-4 text-[#b45309]" />
                Owner Login
              </>
            )}
          </Button>
        </div>

        <div className="flex items-center gap-3 py-1">
          <Separator className="flex-1" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            or continue with
          </span>
          <Separator className="flex-1" />
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full gap-2"
        >
          <GoogleIcon />
          Google
        </Button>

        <p className="pt-2 text-center text-xs text-slate-500">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            onClick={() =>
              navigate(
                authPrompt?.intent === "owner"
                  ? "/register?role=owner"
                  : "/register"
              )
            }
            className="cursor-pointer rounded font-semibold text-[#047857] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
          >
            Sign up
          </button>
        </p>
      </form>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset your password"
        description="Enter your email address and we will send a Supabase recovery link."
      >
        <form onSubmit={handlePasswordReset} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Email address</Label>
            <Input
              id="reset-email"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="you@example.com"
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
              Cancel
            </Button>
            <Button type="submit" disabled={resetLoading}>
              {resetLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send reset link"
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
