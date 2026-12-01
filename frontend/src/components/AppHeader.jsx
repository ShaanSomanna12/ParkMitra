import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Building2, Car, LogOut } from "lucide-react"

import BrandLogo from "@/components/BrandLogo"
import LanguageToggle from "@/components/LanguageToggle"
import { Button } from "@/components/ui/button"
import { clearPendingRedirect } from "@/lib/authRedirect"
import { getInitials, getStoredUser } from "@/lib/format"
import { useLanguage } from "@/lib/language"
import { requireSupabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"

export default function AppHeader() {
  const navigate = useNavigate()
  const location = useLocation()
  const [lang] = useLanguage()
  const [signOutError, setSignOutError] = useState("")

  const isHostMode = location.pathname.startsWith("/owner")
  const homePath = isHostMode ? "/owner" : "/home"
  const currentUser = getStoredUser()
  const isKannada = lang === "kn"

  const navItems = isHostMode
    ? [
        { label: isKannada ? "ಅವಲೋಕನ" : "Overview", to: "/owner", match: (p, h) => p.startsWith("/owner") && !h },
        { label: isKannada ? "ಗೇಟ್ ಸ್ಕ್ಯಾನರ್" : "Gate Scanner", to: "/owner#verification", match: (_p, h) => h === "#verification" },
        { label: isKannada ? "ನನ್ನ ಜಾಗಗಳು" : "My Spaces", to: "/owner#spaces", match: (_p, h) => h === "#spaces" },
        { label: isKannada ? "ಗಳಿಕೆ" : "Earnings", to: "/owner#earnings", match: (_p, h) => h === "#earnings" },
        { label: isKannada ? "ಹೋಸ್ಟ್ ಪ್ರೊಫೈಲ್" : "Host Profile", to: "/owner#profile", match: (_p, h) => h === "#profile" },
      ]
    : [
        { label: isKannada ? "ಮುಖಪುಟ" : "Home", to: "/home", match: (p) => p === "/home" },
        { label: isKannada ? "ಪಾರ್ಕಿಂಗ್ ಹುಡುಕಿ" : "Find Parking", to: "/search", match: (p) => p.startsWith("/search") || p.startsWith("/parking") },
        { label: isKannada ? "ನನ್ನ ಬುಕಿಂಗ್‌ಗಳು" : "My Bookings", to: "/dashboard", match: (p) => p.startsWith("/dashboard") || p.startsWith("/check-in") || p.startsWith("/payment") },
        { label: isKannada ? "ಪ್ರೊಫೈಲ್" : "Profile", to: "/profile", match: (p) => p.startsWith("/profile") },
      ]

  async function handleSignOut() {
    setSignOutError("")
    try {
      const { error } = await requireSupabase().auth.signOut()
      if (error) {
        throw error
      }

      localStorage.removeItem("access_token")
      localStorage.removeItem("user")
      clearPendingRedirect()
      navigate("/")
    } catch (error) {
      console.error("Sign-out error:", error)
      setSignOutError(
        error instanceof Error ? error.message : "Could not sign out."
      )
    }
  }

  return (
    <header className="enterprise-topbar sticky top-0 z-40">
      <div aria-hidden="true" className="karnataka-ribbon" />
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline-none focus:ring-2 focus:ring-emerald-600"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            to={homePath}
            className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            aria-label="ParkMitra home"
          >
            <BrandLogo className="h-8 w-auto object-contain sm:h-9" />
          </Link>

          <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" aria-hidden="true" />

          {isHostMode ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Host Console
            </span>
          ) : (
            <span className="hidden items-center gap-1.5 rounded-full border border-[#e6e1d8] bg-[#f4f1ea] px-2.5 py-0.5 text-[11px] font-medium text-slate-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
              ಕರ್ನಾಟಕ · Karnataka Network
            </span>
          )}
        </div>

        <nav
          aria-label="Primary navigation"
          className="order-3 flex w-full items-center gap-1 border-t border-slate-100 pt-2.5 md:order-none md:w-auto md:border-0 md:pt-0"
        >
          {navItems.map((item) => {
            const active = item.match(location.pathname, location.hash)
            return (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "flex min-h-9 flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors md:flex-initial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                  active
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <LanguageToggle className="hidden sm:inline-flex" />

          {/* Segmented Driver / Host Workspace Switcher */}
          <div
            role="group"
            aria-label="Workspace mode"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
          >
            <button
              type="button"
              onClick={() => navigate("/home")}
              aria-pressed={!isHostMode}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all",
                !isHostMode
                  ? "bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Car className="h-3.5 w-3.5 text-emerald-600" />
              <span>Driver</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/owner")}
              aria-pressed={isHostMode}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all",
                isHostMode
                  ? "bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Building2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Host</span>
            </button>
          </div>

          {currentUser && (
            <Link
              to={isHostMode ? "/owner#profile" : "/profile"}
              className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 lg:flex"
              title={
                isHostMode
                  ? "Open Host Trust Profile"
                  : "View & edit profile"
              }
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-[10px] font-semibold text-white">
                {getInitials(currentUser.full_name || currentUser.email)}
              </span>
              <span className="max-w-[120px] truncate text-xs font-medium text-slate-700">
                {currentUser.full_name || currentUser.email}
              </span>
            </Link>
          )}

          {signOutError && (
            <span role="alert" className="text-xs text-red-600">
              {signOutError}
            </span>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="h-9 gap-1.5 px-3 text-xs font-medium text-slate-700"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
