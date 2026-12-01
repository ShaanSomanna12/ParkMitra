import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Car,
  Check,
  Pencil,
  RefreshCw,
  ShieldCheck,
} from "lucide-react"

import AppFooter from "@/components/AppFooter"
import AppHeader from "@/components/AppHeader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { apiFetch, getAccessToken } from "@/lib/api"
import { formatDate, getInitials } from "@/lib/format"
import {
  OWNERSHIP_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  getOptionLabel,
  maskPhoneNumber,
} from "@/lib/hostTrust"
import {
  VEHICLE_SIZE_OPTIONS,
  vehicleSizeGuidance,
  vehicleSizeLabel,
} from "@/lib/vehicleSizes"
import { cn } from "@/lib/utils"

function normalizePlateInput(value) {
  return String(value || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
}

export default function ProfilePage() {
  const navigate = useNavigate()

  const [profile, setProfile] = useState(null)
  const [hostTrust, setHostTrust] = useState(null)
  const [bookingsCount, setBookingsCount] = useState(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")

  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const [saveMessage, setSaveMessage] = useState("")
  const [fieldErrors, setFieldErrors] = useState({})

  const [form, setForm] = useState({
    full_name: "",
    license_plate: "",
    car_model: "",
    vehicle_size: "sedan",
  })

  const syncFormFromProfile = useCallback((userData) => {
    setForm({
      full_name: userData?.full_name || "",
      license_plate: userData?.license_plate || "",
      car_model: userData?.car_model || "",
      vehicle_size: userData?.vehicle_size || "sedan",
    })
  }, [])

  const loadProfileData = useCallback(async () => {
    const token = getAccessToken()
    if (!token) {
      navigate("/")
      return
    }

    try {
      setLoading(true)
      setLoadError("")

      const userData = await apiFetch("/users/me")
      setProfile(userData)
      syncFormFromProfile(userData)

      const [bookingsRes, hostRes] = await Promise.all([
        apiFetch("/bookings/me").catch(() => null),
        userData.role === "owner"
          ? apiFetch("/users/me/host-profile").catch(() => null)
          : Promise.resolve(null),
      ])

      if (Array.isArray(bookingsRes)) {
        setBookingsCount(bookingsRes.length)
      }
      setHostTrust(hostRes)
    } catch (err) {
      if (err?.status === 401) {
        navigate("/")
        return
      }
      setLoadError(
        err instanceof Error
          ? err.message
          : "We could not load your profile details right now."
      )
    } finally {
      setLoading(false)
    }
  }, [navigate, syncFormFromProfile])

  useEffect(() => {
    void loadProfileData()
  }, [loadProfileData])

  const isDirty = useMemo(() => {
    if (!profile) return false
    return (
      form.full_name.trim() !== (profile.full_name || "").trim() ||
      normalizePlateInput(form.license_plate) !==
        normalizePlateInput(profile.license_plate) ||
      form.car_model.trim() !== (profile.car_model || "").trim() ||
      form.vehicle_size !== (profile.vehicle_size || "sedan")
    )
  }, [form, profile])

  function startEditing() {
    if (!profile) return
    syncFormFromProfile(profile)
    setFieldErrors({})
    setSaveError("")
    setSaveMessage("")
    setEditing(true)
  }

  function cancelEditing() {
    if (profile) syncFormFromProfile(profile)
    setFieldErrors({})
    setSaveError("")
    setEditing(false)
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaveError("")
    setSaveMessage("")

    const nextErrors = {}
    const trimmedName = form.full_name.trim()
    const nameParts = trimmedName.split(/\s+/).filter(Boolean)
    if (nameParts.length < 2) {
      nextErrors.full_name = "Enter both your first and last name."
    }

    const cleanedPlate = normalizePlateInput(form.license_plate)
    const trimmedModel = form.car_model.trim()
    const wantsVehicleUpdate =
      Boolean(cleanedPlate) ||
      Boolean(trimmedModel) ||
      Boolean(profile?.license_plate) ||
      form.vehicle_size !== (profile?.vehicle_size || "sedan")

    if (wantsVehicleUpdate && cleanedPlate.length < 4) {
      nextErrors.license_plate =
        "Enter a valid registration plate (at least 4 characters, e.g. KA09AB1234)."
    }

    if (wantsVehicleUpdate && trimmedModel && trimmedModel.length < 2) {
      nextErrors.car_model = "Vehicle model must be at least 2 characters."
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    const payload = {
      full_name: trimmedName,
    }
    if (cleanedPlate) {
      payload.license_plate = cleanedPlate
      payload.car_model = trimmedModel || "Passenger Car"
      payload.vehicle_size = form.vehicle_size
    }

    try {
      setSaving(true)
      const updated = await apiFetch("/users/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      })

      setProfile(updated)
      syncFormFromProfile(updated)
      setEditing(false)
      setSaveMessage("Profile changes saved.")

      try {
        const stored = JSON.parse(localStorage.getItem("user") || "{}")
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...stored,
            full_name: updated.full_name,
            verified_owner: updated.verified_owner,
          })
        )
      } catch {
        // Ignore storage errors in restricted contexts
      }
    } catch (err) {
      if (err?.status === 401) {
        navigate("/")
        return
      }
      setSaveError(
        err instanceof Error ? err.message : "Could not save profile changes."
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#faf8f5] text-slate-900">
      <AppHeader />

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="mb-6">
          <Link
            to={profile?.role === "owner" ? "/owner" : "/dashboard"}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-2 rounded"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {profile?.role === "owner" ? "Back to Host Console" : "Back to My Bookings"}
          </Link>
        </div>

        {loading ? (
          <ProfileSkeleton />
        ) : loadError ? (
          <section
            role="alert"
            aria-live="assertive"
            className="rounded-xl border border-red-200 bg-white p-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <h1 className="text-base font-semibold text-slate-900">
                    Unable to load profile
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">{loadError}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void loadProfileData()}
                className="shrink-0 gap-1.5"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          </section>
        ) : (
          profile && (
            <form onSubmit={handleSave} aria-busy={saving} className="space-y-8">
              {/* Profile Header */}
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div
                      aria-hidden="true"
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 font-heading text-base font-semibold tracking-wide text-white"
                    >
                      {getInitials(profile.full_name || profile.email)}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                          {profile.full_name}
                        </h1>
                        {profile.verified_owner && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-[#047857]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Verified Host
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-600">
                        {profile.role === "owner"
                          ? "Driver & Property Host"
                          : "Driver Account"}{" "}
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>{" "}
                        <span className="text-slate-700">{profile.email}</span>
                      </p>

                      {hostTrust?.host_bio ? (
                        <p className="max-w-2xl pt-1 text-sm leading-relaxed text-slate-600">
                          {hostTrust.host_bio}
                        </p>
                      ) : (
                        <p className="pt-1 text-xs text-slate-500">
                          Member since{" "}
                          {formatDate(profile.created_at, {
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Header Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {editing ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={cancelEditing}
                          disabled={saving}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={saving || !isDirty}
                          className="bg-[#047857] text-white hover:bg-[#065f46] focus-visible:ring-[#047857]"
                        >
                          {saving ? "Saving..." : "Save changes"}
                        </Button>
                      </>
                    ) : (
                      <>
                        {profile.role === "owner" && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => navigate("/owner#profile")}
                            className="gap-1.5"
                          >
                            Host verification
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          onClick={startEditing}
                          className="gap-1.5 bg-[#047857] text-white hover:bg-[#065f46] focus-visible:ring-[#047857]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit profile
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Key Account Metrics Strip */}
                <dl className="grid grid-cols-2 divide-y divide-slate-200 border-t border-slate-200 bg-slate-50/50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="px-6 py-3.5">
                    <dt className="text-xs font-medium text-slate-500">
                      Number plate
                    </dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-slate-900">
                      {profile.license_plate || "Not set"}
                    </dd>
                  </div>

                  <div className="px-6 py-3.5">
                    <dt className="text-xs font-medium text-slate-500">
                      Vehicle class
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {profile.license_plate
                        ? vehicleSizeLabel(profile.vehicle_size)
                        : "—"}
                    </dd>
                  </div>

                  <div className="px-6 py-3.5">
                    <dt className="text-xs font-medium text-slate-500">
                      Bookings
                    </dt>
                    <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {bookingsCount ?? "—"}
                    </dd>
                  </div>

                  <div className="px-6 py-3.5">
                    <dt className="text-xs font-medium text-slate-500">
                      Member since
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {formatDate(profile.created_at, {
                        month: "short",
                        year: "numeric",
                      })}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Inline Status Feedback */}
              {saveMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-[#065f46]"
                >
                  <Check className="h-4 w-4 shrink-0 text-[#047857]" />
                  <span>{saveMessage}</span>
                </div>
              )}

              {saveError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>{saveError}</span>
                </div>
              )}

              {/* Section 1: Account Identity */}
              <div className="grid gap-6 border-t border-slate-200 pt-8 lg:grid-cols-[240px_1fr]">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Account identity
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Your name appears on parking bookings, QR gate passes, and
                    host listings.
                  </p>
                </div>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  <div className="grid gap-2 px-6 py-4 sm:grid-cols-[180px_1fr] sm:items-center">
                    <Label
                      htmlFor="profile-full-name"
                      className="text-xs font-medium text-slate-600"
                    >
                      Full name
                    </Label>
                    {editing ? (
                      <div className="space-y-1">
                        <Input
                          id="profile-full-name"
                          value={form.full_name}
                          onChange={(e) => updateField("full_name", e.target.value)}
                          placeholder="First and last name"
                          aria-invalid={Boolean(fieldErrors.full_name)}
                          aria-describedby={
                            fieldErrors.full_name ? "full-name-error" : undefined
                          }
                          className="max-w-md focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
                        />
                        {fieldErrors.full_name && (
                          <p
                            id="full-name-error"
                            className="text-xs font-medium text-red-600"
                          >
                            {fieldErrors.full_name}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm font-medium text-slate-900">
                        {profile.full_name}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-2 px-6 py-4 sm:grid-cols-[180px_1fr] sm:items-center">
                    <span className="text-xs font-medium text-slate-600">
                      Email address
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm text-slate-900">{profile.email}</p>
                      <p className="text-xs text-slate-500">
                        Linked to your sign-in provider; booking receipts are sent
                        here.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-2 px-6 py-4 sm:grid-cols-[180px_1fr] sm:items-center">
                    <span className="text-xs font-medium text-slate-600">
                      Workspace role
                    </span>
                    <p className="text-sm text-slate-900">
                      {profile.role === "owner"
                        ? "Driver & Property Host"
                        : "Driver"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 2: Registered Vehicle */}
              <div className="grid gap-6 border-t border-slate-200 pt-8 lg:grid-cols-[240px_1fr]">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Vehicle &amp; gate recognition
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Used to filter spaces that fit your car and match your plate
                    at arrival.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white">
                  {!editing && !profile.license_plate ? (
                    <div className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
                          <Car className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            No vehicle saved yet
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Add your registration number so host gate cameras can
                            verify your car automatically.
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={startEditing}
                        className="shrink-0"
                      >
                        Add vehicle
                      </Button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      <div className="grid gap-2 px-6 py-4 sm:grid-cols-[180px_1fr] sm:items-center">
                        <Label
                          htmlFor="profile-license-plate"
                          className="text-xs font-medium text-slate-600"
                        >
                          Registration plate
                        </Label>
                        {editing ? (
                          <div className="space-y-1">
                            <Input
                              id="profile-license-plate"
                              value={form.license_plate}
                              onChange={(e) =>
                                updateField(
                                  "license_plate",
                                  normalizePlateInput(e.target.value)
                                )
                              }
                              placeholder="KA09AB1234"
                              maxLength={20}
                              aria-invalid={Boolean(fieldErrors.license_plate)}
                              aria-describedby={
                                fieldErrors.license_plate
                                  ? "plate-error"
                                  : undefined
                              }
                              className="max-w-xs font-mono uppercase tracking-wider focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
                            />
                            {fieldErrors.license_plate ? (
                              <p
                                id="plate-error"
                                className="text-xs font-medium text-red-600"
                              >
                                {fieldErrors.license_plate}
                              </p>
                            ) : (
                              <p className="text-xs text-slate-500">
                                Enter letters and numbers without spaces (e.g.
                                KA09AB1234).
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex w-fit items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-sm font-semibold tracking-wider text-slate-900">
                            {profile.license_plate}
                          </span>
                        )}
                      </div>

                      <div className="grid gap-2 px-6 py-4 sm:grid-cols-[180px_1fr] sm:items-center">
                        <Label
                          htmlFor="profile-car-model"
                          className="text-xs font-medium text-slate-600"
                        >
                          Vehicle model
                        </Label>
                        {editing ? (
                          <div className="space-y-1">
                            <Input
                              id="profile-car-model"
                              value={form.car_model}
                              onChange={(e) =>
                                updateField("car_model", e.target.value)
                              }
                              placeholder="e.g. Honda City, Tata Nexon EV"
                              maxLength={100}
                              aria-invalid={Boolean(fieldErrors.car_model)}
                              className="max-w-md focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
                            />
                            {fieldErrors.car_model && (
                              <p className="text-xs font-medium text-red-600">
                                {fieldErrors.car_model}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-slate-900">
                            {profile.car_model || "Passenger Car"}
                          </p>
                        )}
                      </div>

                      <div className="grid gap-2 px-6 py-4 sm:grid-cols-[180px_1fr] sm:items-center">
                        <Label
                          htmlFor="profile-vehicle-size"
                          className="text-xs font-medium text-slate-600"
                        >
                          Size category
                        </Label>
                        {editing ? (
                          <div className="space-y-1">
                            <Select
                              id="profile-vehicle-size"
                              value={form.vehicle_size}
                              onChange={(e) =>
                                updateField("vehicle_size", e.target.value)
                              }
                              className="max-w-md"
                            >
                              {VEHICLE_SIZE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </Select>
                            <p className="text-xs text-slate-500">
                              {vehicleSizeGuidance(form.vehicle_size)}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {vehicleSizeLabel(profile.vehicle_size)}
                            </p>
                            <p className="text-xs text-slate-500">
                              {vehicleSizeGuidance(profile.vehicle_size)}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 3: Host Trust Summary */}
              {profile.role === "owner" && (
                <div className="grid gap-6 border-t border-slate-200 pt-8 lg:grid-cols-[240px_1fr]">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Host verification
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Details shared with drivers before they book your driveway.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                          <Building2 className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {hostTrust?.profile_complete
                              ? "Host profile verified"
                              : "Host verification incomplete"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {hostTrust
                              ? `Trust score ${hostTrust.trust_score ?? 0}/100 · ${getOptionLabel(
                                  OWNERSHIP_STATUS_OPTIONS,
                                  hostTrust.ownership_status
                                )} · ${getOptionLabel(
                                  PROPERTY_TYPE_OPTIONS,
                                  hostTrust.property_type
                                )}`
                              : "Complete your identity and property verification to publish listings."}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => navigate("/owner#profile")}
                        className="gap-1.5"
                      >
                        Manage host settings
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </Button>
                    </div>

                    {hostTrust && (
                      <div className="grid gap-4 px-6 py-4 text-xs sm:grid-cols-3">
                        <div>
                          <span className="text-slate-500">Gate contact</span>
                          <p className="mt-0.5 font-mono font-medium text-slate-900">
                            {maskPhoneNumber(hostTrust.contact_phone) || "Not set"}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Typical response</span>
                          <p className="mt-0.5 font-medium text-slate-900">
                            {hostTrust.response_time_label || "Within 30 mins"}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Completed stays</span>
                          <p className="mt-0.5 font-mono font-medium tabular-nums text-slate-900">
                            {hostTrust.completed_bookings_count ?? 0}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Footer Edit Bar on Mobile / Dirty State */}
              {editing && (
                <div
                  className={cn(
                    "flex flex-col items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-6 py-4 sm:flex-row sm:items-center"
                  )}
                >
                  <p className="text-xs text-slate-600">
                    {isDirty
                      ? "You have unsaved changes."
                      : "Update any field above, then save your changes."}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={cancelEditing}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={saving || !isDirty}
                      className="bg-[#047857] text-white hover:bg-[#065f46] focus-visible:ring-[#047857]"
                    >
                      {saving ? "Saving..." : "Save changes"}
                    </Button>
                  </div>
                </div>
              )}
            </form>
          )
        )}
      </main>

      <AppFooter />
    </div>
  )
}

function ProfileSkeleton() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading profile">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Skeleton className="h-14 w-14 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-3.5 w-36" />
            </div>
          </div>
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 gap-4 border-t border-slate-200 bg-slate-50/50 px-6 py-4 sm:grid-cols-4">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-16" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      <div className="grid gap-6 border-t border-slate-200 pt-8 lg:grid-cols-[240px_1fr]">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-52" />
        </div>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-2/3" />
        </div>
      </div>
    </div>
  )
}
