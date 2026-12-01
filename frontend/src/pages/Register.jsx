import { useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  Building2,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react"

import BrandLogo from "@/components/BrandLogo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  consumePendingRedirect,
  resolvePostLoginRoute,
} from "@/lib/authRedirect"
import {
  fetchCurrentProfile,
  requireSupabase,
  saveCurrentProfile,
} from "@/lib/supabase"
import { cn } from "@/lib/utils"

export default function Register() {
  const navigate = useNavigate()
  const location = useLocation()

  const [role, setRole] = useState(() => {
    const queryRole = new URLSearchParams(window.location.search).get("role")
    if (queryRole === "owner" || location.state?.role === "owner") {
      return "owner"
    }
    return "driver"
  })
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  async function handleSubmit(event) {
    event.preventDefault()

    const trimmedName = fullName.trim()

    if (trimmedName.split(/\s+/).length < 2) {
      setError("Please enter both your first and last name.")
      return
    }

    let auth
    try {
      setLoading(true)
      setError("")
      setSuccess("")

      auth = requireSupabase()
      const { data, error: signUpError } = await auth.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: trimmedName,
            requested_role: role,
          },
        },
      })

      if (signUpError) {
        throw signUpError
      }

      if (!data.session?.access_token) {
        setSuccess(
          role === "owner"
            ? "Account created. Check your email to confirm it before opening the Host Console."
            : "Account created. Check your email to confirm it, then sign in."
        )
        return
      }

      const profile = await fetchCurrentProfile(data.session.access_token)
      saveCurrentProfile(data.session.access_token, profile)
      const destination = resolvePostLoginRoute({
        requestedMode: role === "owner" ? "owner" : "user",
        profileRole: profile.role,
        candidateRedirect: consumePendingRedirect(),
      })
      navigate(destination)
    } catch (err) {
      console.error("Registration error:", err)
      if (auth) {
        const { error: signOutError } = await auth.auth.signOut()
        if (signOutError) {
          console.error(
            "Could not clear failed registration session:",
            signOutError
          )
        }
      }

      setError(
        err instanceof Error ? err.message : "Could not create account."
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="subtle-grid-bg min-h-screen bg-[#faf8f5] md:flex md:items-center md:justify-center md:p-6 lg:p-10">
      <div aria-hidden="true" className="karnataka-ribbon fixed inset-x-0 top-0 z-50" />
      <div className="min-h-screen w-full overflow-hidden border-[#e6e1d8] bg-white md:grid md:min-h-0 md:max-w-5xl md:grid-cols-[0.95fr_1.05fr] md:rounded-2xl md:border md:shadow-[0_12px_40px_rgba(15,23,42,0.08)]">
        <section className="relative flex flex-col justify-between bg-slate-950 p-8 text-left md:min-h-[660px] md:p-10">
          <div className="flex items-center justify-between">
            <BrandLogo theme="dark" className="h-9 w-auto object-contain" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
              Free setup
            </span>
          </div>

          <div className="mt-10 space-y-5">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">
                Start parking or hosting in minutes.
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                One ParkMitra account unlocks verified spaces across Karnataka and a full host management console.
              </p>
            </div>

            <ul className="hidden space-y-2.5 border-t border-white/10 pt-5 text-xs text-slate-200 md:block">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                Zero subscription fees — pay only for reserved hours
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                Switch seamlessly between Driver and Host modes anytime
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                Automated weekly revenue tracking for space owners
              </li>
            </ul>
          </div>
        </section>

        <section className="flex flex-col justify-center px-6 py-10 sm:px-10 md:px-12">
          <form
            onSubmit={handleSubmit}
            className="mx-auto w-full max-w-sm space-y-5"
            aria-busy={loading}
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Get Started
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
                Create your account
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Choose your primary role to personalize your workspace.
              </p>
            </div>

            <fieldset>
              <legend className="sr-only">Choose how you will use ParkMitra</legend>
              <div className="grid grid-cols-2 gap-3">
                <RoleOption
                  active={role === "driver"}
                  onClick={() => setRole("driver")}
                  icon={<Car className="h-4 w-4" />}
                  title="Driver"
                  subtitle="Book parking spots"
                />
                <RoleOption
                  active={role === "owner"}
                  onClick={() => setRole("owner")}
                  icon={<Building2 className="h-4 w-4" />}
                  title="Host"
                  subtitle="List & earn"
                />
              </div>
            </fieldset>

            <FormField
              id="full-name"
              label="Full name"
              icon={<User className="h-4 w-4" />}
              type="text"
              autoComplete="name"
              placeholder="Alex Mercer"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />

            <FormField
              id="register-email"
              label="Email address"
              icon={<Mail className="h-4 w-4" />}
              type="email"
              autoComplete="email"
              placeholder="alex@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <div className="space-y-1.5">
              <Label htmlFor="register-password" className="text-xs font-medium text-slate-700">
                Password
              </Label>

              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="pl-9 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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

            {success && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
              >
                {success}
              </div>
            )}

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )}
            </Button>

            <p className="text-center text-xs text-slate-500">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => navigate("/")}
                className="cursor-pointer font-semibold text-emerald-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
              >
                Sign in
              </button>
            </p>
          </form>
        </section>
      </div>
    </main>
  )
}

function RoleOption({ active, onClick, icon, title, subtitle }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        active
          ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/20"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
      )}
    >
      <span
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-md",
          active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
        )}
      >
        {icon}
      </span>
      <span className="mt-1 text-sm font-semibold text-slate-900">{title}</span>
      <span className="text-xs text-slate-500">{subtitle}</span>
    </button>
  )
}

function FormField({ id, label, icon, ...props }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-slate-700">
        {label}
      </Label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          {icon}
        </span>
        <Input id={id} {...props} className="pl-9" required />
      </div>
    </div>
  )
}
