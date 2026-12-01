import { useNavigate } from "react-router-dom"
import { ArrowLeft, LogIn, Search } from "lucide-react"

import BrandLogo from "@/components/BrandLogo"
import { Button } from "@/components/ui/button"
import { getAccessToken } from "@/lib/api"

export default function NotFound() {
  const navigate = useNavigate()
  const isAuthenticated = Boolean(getAccessToken())

  return (
    <main className="subtle-grid-bg flex min-h-screen items-center justify-center bg-[#faf8f5] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#e6e1d8] bg-white p-8 text-center shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        <BrandLogo className="mx-auto mb-6 h-8 w-auto object-contain" />

        <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#047857]">
          404 · NOT FOUND
        </span>

        <h1 className="mt-4 font-heading text-2xl font-semibold tracking-tight text-slate-900">
          Page not found
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          The ParkMitra route you requested does not exist or has moved.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          {isAuthenticated ? (
            <>
              <Button variant="outline" onClick={() => navigate("/home")} className="gap-1.5">
                <ArrowLeft className="h-4 w-4" />
                Return home
              </Button>
              <Button onClick={() => navigate("/search")} className="gap-1.5">
                <Search className="h-4 w-4" />
                Find parking
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => navigate("/")} className="gap-1.5">
                <LogIn className="h-4 w-4" />
                Sign in to ParkMitra
              </Button>
              <Button variant="outline" onClick={() => navigate("/register")}>
                Create account
              </Button>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
