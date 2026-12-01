import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Building2, Car, LogOut } from "lucide-react"

import BrandLogo from "@/components/BrandLogo"
import { Button } from "@/components/ui/button"
import { requireSupabase } from "@/lib/supabase"

export default function AppHeader() {
  const navigate = useNavigate()
  const location = useLocation()
  const [signOutError, setSignOutError] = useState("")

  // Host mode is active if currently viewing any owner pages
  const isHostMode = location.pathname.startsWith("/owner")
  const homePath = isHostMode ? "/owner" : "/home"

  function toggleMode() {
    if (isHostMode) {
      navigate("/home")
    } else {
      navigate("/owner")
    }
  }

  async function handleSignOut() {
    setSignOutError("")
    try {
      const { error } = await requireSupabase().auth.signOut()
      if (error) {
        throw error
      }

      localStorage.removeItem("access_token")
      localStorage.removeItem("user")
      navigate("/")
    } catch (error) {
      console.error("Sign-out error:", error)
      setSignOutError(
        error instanceof Error ? error.message : "Could not sign out."
      )
    }
  }

  return (
    <header className="glass-header sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-stone-50 px-4 py-3 font-semibold text-slate-900 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline-none focus:ring-2 focus:ring-emerald-600"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            to={homePath}
            className="flex items-center"
            aria-label="ParkMitra home"
          >
            <BrandLogo className="h-10 w-auto object-contain sm:h-12" />
          </Link>

          {isHostMode && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/20">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Host Mode
            </span>
          )}
        </div>

        <nav
          aria-label="Primary navigation"
          className="order-3 flex w-full items-center justify-between gap-1 border-t border-slate-100 pt-3 md:order-none md:w-auto md:justify-center md:gap-2 md:border-0 md:pt-0"
        >
          {isHostMode ? (
            <>
              <Link
                to="/owner"
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                Dashboard
              </Link>

              <Link
                to="/owner#spaces"
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                My Spaces
              </Link>

              <Link
                to="/owner#earnings"
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                Earnings
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/home"
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                Home
              </Link>

              <Link
                to="/search"
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                Find Parking
              </Link>

              <Link
                to="/dashboard"
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                My Bookings
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {/* Dual Persona Switcher Button (Airbnb Style) */}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleMode}
            className="gap-2 border-emerald-600/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
          >
            {isHostMode ? (
              <>
                <Car className="h-4 w-4 text-emerald-600" />
                <span className="hidden sm:inline">Switch to Driver</span>
                <span className="sm:hidden">Driver</span>
              </>
            ) : (
              <>
                <Building2 className="h-4 w-4 text-emerald-600" />
                <span className="hidden sm:inline">Switch to Host</span>
                <span className="sm:hidden">Host</span>
              </>
            )}
          </Button>

          {signOutError && (
            <span role="alert" className="text-sm text-red-700">
              {signOutError}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="gap-2"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
