import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  KeyRound,
  Loader2,
  Phone,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { apiFetch } from "@/lib/api"
import { formatDate } from "@/lib/format"
import {
  GOV_ID_OPTIONS,
  OWNERSHIP_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  RESPONSE_TIME_OPTIONS,
  SAFETY_COMMITMENTS,
  getActiveSafetyCommitments,
  getOptionLabel,
} from "@/lib/hostTrust"
import { cn } from "@/lib/utils"

const EMPTY_FORM = {
  full_name: "",
  contact_phone: "",
  emergency_contact_phone: "",
  property_type: "independent_house",
  ownership_status: "homeowner",
  gov_id_type: "aadhaar",
  gov_id_last4: "",
  identity_confirmed: false,
  address_proof_confirmed: false,
  response_time_label: "Within 30 mins",
  host_bio: "",
  is_resident_onsite: true,
  has_gated_entry: true,
  provides_qr_gate_check: true,
  no_key_handover: true,
  women_safe_well_lit: true,
  cctv_recording_available: false,
}

export default function HostTrustProfile({ onProfileUpdated, onProceedToHost }) {
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  const hydrateFromServer = useCallback((data) => {
    setProfile(data)
    setForm({
      full_name: data.full_name || "",
      contact_phone: data.contact_phone || "",
      emergency_contact_phone: data.emergency_contact_phone || "",
      property_type: data.property_type || "independent_house",
      ownership_status: data.ownership_status || "homeowner",
      gov_id_type: data.gov_id_type || "aadhaar",
      gov_id_last4: data.gov_id_last4 || "",
      identity_confirmed: Boolean(data.identity_confirmed),
      address_proof_confirmed: Boolean(data.address_proof_confirmed),
      response_time_label: data.response_time_label || "Within 30 mins",
      host_bio: data.host_bio || "",
      is_resident_onsite: data.is_resident_onsite ?? true,
      has_gated_entry: data.has_gated_entry ?? true,
      provides_qr_gate_check: data.provides_qr_gate_check ?? true,
      no_key_handover: data.no_key_handover ?? true,
      women_safe_well_lit: data.women_safe_well_lit ?? true,
      cctv_recording_available: Boolean(data.cctv_recording_available),
    })
  }, [])

  const loadHostProfile = useCallback(async () => {
    try {
      setLoading(true)
      setError("")
      const data = await apiFetch("/users/me/host-profile")
      hydrateFromServer(data)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load host trust profile."
      )
    } finally {
      setLoading(false)
    }
  }, [hydrateFromServer])

  useEffect(() => {
    void loadHostProfile()
  }, [loadHostProfile])

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function toggleField(field) {
    setForm((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  const livePreview = useMemo(() => {
    const hasName = form.full_name.trim().split(/\s+/).length >= 2
    const contactDigits = (form.contact_phone || "").replace(/\D/g, "")
    const emergencyDigits = (form.emergency_contact_phone || "").replace(/\D/g, "")
    const hasContact = contactDigits.length >= 10
    const hasEmergency = emergencyDigits.length >= 10
    const hasId =
      Boolean(form.gov_id_type) &&
      /^[A-Za-z0-9]{4}$/.test((form.gov_id_last4 || "").trim()) &&
      form.identity_confirmed
    const hasProperty =
      Boolean(form.property_type) &&
      Boolean(form.ownership_status) &&
      form.address_proof_confirmed
    const hasBio = (form.host_bio || "").trim().length >= 10
    const safetyList = getActiveSafetyCommitments(form)

    let score = 0
    if (hasContact) score += 20
    if (hasId) score += 25
    if (hasProperty) score += 20
    if (hasEmergency) score += 10
    if (hasBio) score += 5
    if (safetyList.length >= 2) score += 20
    else if (safetyList.length === 1) score += 10

    const profileComplete = Boolean(
      hasName &&
        hasContact &&
        hasEmergency &&
        hasId &&
        hasProperty &&
        hasBio &&
        safetyList.length >= 2
    )

    return {
      score,
      verified: profileComplete,
      profileComplete,
      safetyList,
      maskedPhone:
        contactDigits.length >= 4
          ? `••••••${contactDigits.slice(-4)}`
          : null,
      govLabel: hasId
        ? `${getOptionLabel(GOV_ID_OPTIONS, form.gov_id_type)} ••••${form.gov_id_last4.toUpperCase()}`
        : null,
    }
  }, [form])

  async function handleSave(event) {
    event.preventDefault()
    setError("")
    setSuccessMessage("")

    const nameParts = form.full_name.trim().split(/\s+/).filter(Boolean)
    if (nameParts.length < 2) {
      setError("Enter both your first and last name as shown on your ID.")
      return
    }

    const contactDigits = form.contact_phone.replace(/\D/g, "")
    if (contactDigits.length < 10 || contactDigits.length > 15) {
      setError("Enter a valid 10 to 15 digit gate contact mobile number.")
      return
    }

    const emergencyDigits = form.emergency_contact_phone.replace(/\D/g, "")
    if (emergencyDigits.length < 10 || emergencyDigits.length > 15) {
      setError("Enter a valid 10 to 15 digit backup / family phone number.")
      return
    }

    const cleanedLast4 = form.gov_id_last4.trim().toUpperCase()
    if (!form.gov_id_type || !/^[A-Za-z0-9]{4}$/.test(cleanedLast4)) {
      setError("Select your Government ID type and enter its last 4 characters.")
      return
    }

    if (!form.identity_confirmed) {
      setError("Please tick the Identity verification pledge before saving.")
      return
    }

    if (!form.address_proof_confirmed) {
      setError("Please tick the Property authorization confirmation before saving.")
      return
    }

    if (getActiveSafetyCommitments(form).length < 2) {
      setError("Select at least 2 on-site safety commitments for drivers.")
      return
    }

    if (form.host_bio.trim().length < 10) {
      setError("Write a short arrival & safety note for drivers (at least 10 characters).")
      return
    }

    try {
      setSaving(true)
      const payload = {
        full_name: form.full_name.trim() || null,
        contact_phone: form.contact_phone.trim() || null,
        emergency_contact_phone: form.emergency_contact_phone.trim() || null,
        property_type: form.property_type,
        ownership_status: form.ownership_status,
        gov_id_type: form.gov_id_type || null,
        gov_id_last4: cleanedLast4 || null,
        identity_confirmed: form.identity_confirmed,
        address_proof_confirmed: form.address_proof_confirmed,
        response_time_label: form.response_time_label,
        host_bio: form.host_bio.trim() || null,
        is_resident_onsite: form.is_resident_onsite,
        has_gated_entry: form.has_gated_entry,
        provides_qr_gate_check: form.provides_qr_gate_check,
        no_key_handover: form.no_key_handover,
        women_safe_well_lit: form.women_safe_well_lit,
        cctv_recording_available: form.cctv_recording_available,
      }

      const updated = await apiFetch("/users/me/host-profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      })
      hydrateFromServer(updated)

      try {
        const stored = JSON.parse(localStorage.getItem("user") || "{}")
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...stored,
            full_name: updated.full_name,
            role: "owner",
            verified_owner: updated.verified_owner,
          })
        )
      } catch {
        // Ignore storage errors in restricted contexts
      }

      setSuccessMessage(
        updated.verified_owner
          ? "Host Trust Profile saved — drivers now see your Verified Host badge."
          : "Host Profile saved. Complete the remaining verification steps below to unlock Verified Host status."
      )
      onProfileUpdated?.(updated)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save host trust profile."
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading host trust profile">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-6 w-80 max-w-full" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <Skeleton className="h-24 w-full rounded-lg lg:w-72" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Trust Readiness Banner */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="flex flex-col gap-5 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={livePreview.verified ? "default" : "warning"} className="gap-1">
                {livePreview.verified ? (
                  <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                )}
                {livePreview.verified
                  ? "Verified Genuine Host"
                  : "Verification Incomplete"}
              </Badge>
              <span className="font-mono text-xs font-semibold text-slate-600">
                Trust Score: {livePreview.score} / 100
              </span>
            </div>

            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Build driver confidence before they book your driveway
            </h2>
            <p className="max-w-2xl text-xs leading-5 text-slate-600">
              Drivers booking private residential driveways need assurance that the host is
              genuine, reachable, and follows safe gate practices. Verified details are displayed
              on your listings while keeping your raw ID digits and full phone private until arrival.
            </p>
          </div>

          <div className="w-full shrink-0 space-y-2 rounded-xl border border-slate-200 bg-white p-4 lg:w-72">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Driver Trust Readiness</span>
              <span className="font-mono text-emerald-700">{livePreview.score}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  livePreview.score >= 70 ? "bg-emerald-600" : "bg-amber-500"
                )}
                style={{ width: `${livePreview.score}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px] text-slate-500">
              <div>
                <p className="font-mono text-sm font-bold text-slate-900">
                  {profile?.active_spaces_count ?? 0}
                </p>
                <span>Spaces</span>
              </div>
              <div>
                <p className="font-mono text-sm font-bold text-slate-900">
                  {profile?.completed_bookings_count ?? 0}
                </p>
                <span>Stays</span>
              </div>
              <div>
                <p className="font-mono text-sm font-bold text-slate-900">
                  {Number(profile?.average_rating ?? 0).toFixed(1)}
                </p>
                <span>Rating</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
        {/* Form */}
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-600" />
              Host Verification &amp; Safety Settings
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleSave} className="space-y-6">
              {/* 1. Identity & Contact */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  1. Host Identity &amp; Gate Contact
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="host-full-name" className="text-xs">
                      Host full name (shown to drivers)
                    </Label>
                    <Input
                      id="host-full-name"
                      value={form.full_name}
                      onChange={(e) => updateField("full_name", e.target.value)}
                      placeholder="First and last name"
                      required
                      minLength={3}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="host-contact-phone" className="text-xs">
                      Gate contact mobile <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="host-contact-phone"
                      type="tel"
                      value={form.contact_phone}
                      onChange={(e) => updateField("contact_phone", e.target.value)}
                      placeholder="+91 98450 12345"
                      required
                    />
                    <p className="text-[11px] text-slate-500">
                      Shown masked as ••••••1234 publicly; shared cleanly for active bookings.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="host-emergency-phone" className="text-xs">
                      Backup / family phone <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="host-emergency-phone"
                      type="tel"
                      value={form.emergency_contact_phone}
                      onChange={(e) =>
                        updateField("emergency_contact_phone", e.target.value)
                      }
                      placeholder="+91 98450 67890"
                      required
                    />
                    <p className="text-[11px] text-slate-500">
                      Required backup contact so drivers always have a secondary responder.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="host-gov-id-type" className="text-xs">
                      Government ID type
                    </Label>
                    <Select
                      id="host-gov-id-type"
                      value={form.gov_id_type}
                      onChange={(e) => updateField("gov_id_type", e.target.value)}
                    >
                      {GOV_ID_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="host-gov-id-last4" className="text-xs">
                      Last 4 digits of ID
                    </Label>
                    <Input
                      id="host-gov-id-last4"
                      value={form.gov_id_last4}
                      onChange={(e) =>
                        updateField(
                          "gov_id_last4",
                          e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase()
                        )
                      }
                      placeholder="e.g. 4821"
                      maxLength={4}
                      className="font-mono uppercase"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.identity_confirmed}
                    onChange={() => toggleField("identity_confirmed")}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    <strong className="font-semibold text-slate-900">
                      Identity verification pledge:
                    </strong>{" "}
                    I confirm the Government ID details above belong to me and match the
                    property host account.
                  </span>
                </label>
              </div>

              <Separator />

              {/* 2. Property Ownership & Response SLA */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Building2 className="h-3.5 w-3.5 text-emerald-600" />
                  2. Property Ownership &amp; Arrival SLA
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="host-property-type" className="text-xs">
                      Property type
                    </Label>
                    <Select
                      id="host-property-type"
                      value={form.property_type}
                      onChange={(e) => updateField("property_type", e.target.value)}
                    >
                      {PROPERTY_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="host-ownership-status" className="text-xs">
                      Ownership / authority
                    </Label>
                    <Select
                      id="host-ownership-status"
                      value={form.ownership_status}
                      onChange={(e) => updateField("ownership_status", e.target.value)}
                    >
                      {OWNERSHIP_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="host-response-time" className="text-xs">
                      Typical gate response
                    </Label>
                    <Select
                      id="host-response-time"
                      value={form.response_time_label}
                      onChange={(e) =>
                        updateField("response_time_label", e.target.value)
                      }
                    >
                      {RESPONSE_TIME_OPTIONS.map((label) => (
                        <option key={label} value={label}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.address_proof_confirmed}
                    onChange={() => toggleField("address_proof_confirmed")}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    <strong className="font-semibold text-slate-900">
                      Property authorization confirmed:
                    </strong>{" "}
                    I am authorized to host vehicles at this address (homeowner utility bill,
                    khata, or apartment RWA approval available on inspection).
                  </span>
                </label>
              </div>

              <Separator />

              {/* 3. On-Site Safety Guarantees */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Shield className="h-3.5 w-3.5 text-emerald-600" />
                  3. Driver Safety &amp; Trust Guarantees
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {SAFETY_COMMITMENTS.map((item) => {
                    const active = Boolean(form[item.key])
                    return (
                      <label
                        key={item.key}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
                          active
                            ? "border-emerald-600 bg-emerald-50/60 text-slate-900"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleField(item.key)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                        />
                        <span>
                          <span className="block font-semibold text-slate-900">
                            {item.title}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                            {item.description}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <Separator />

              {/* 4. Host Bio */}
              <div className="space-y-1.5">
                <Label htmlFor="host-bio" className="text-xs">
                  Host arrival &amp; safety note for drivers{" "}
                  <span className="text-red-500">*</span>
                </Label>
                <textarea
                  id="host-bio"
                  rows={3}
                  minLength={10}
                  maxLength={600}
                  required
                  value={form.host_bio}
                  onChange={(e) => updateField("host_bio", e.target.value)}
                  placeholder="e.g. Retired engineer hosting our covered residential gate driveway near 100ft Rd. Family stays upstairs, bell at gate for instant QR + number plate check."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-600/15"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{successMessage}</span>
                  </div>
                  {profile?.profile_complete && onProceedToHost && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={onProceedToHost}
                      className="shrink-0"
                    >
                      Add Parking Space
                    </Button>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={saving} className="gap-2">
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving Trust Profile...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Save Host Trust Profile
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Live Driver Preview + Checklist */}
        <div className="space-y-5">
          <Card className="border-slate-200 bg-white">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Live Driver Trust Card Preview
              </CardTitle>
              <p className="text-[11px] text-slate-500">
                Exactly what drivers see on your parking detail page before booking
              </p>
            </CardHeader>

            <CardContent className="space-y-4 pt-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-900">
                      {form.full_name || "ParkMitra Host"}
                    </span>
                    {livePreview.verified && (
                      <BadgeCheck className="h-4 w-4 text-emerald-600" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {getOptionLabel(OWNERSHIP_STATUS_OPTIONS, form.ownership_status)} ·{" "}
                    {getOptionLabel(PROPERTY_TYPE_OPTIONS, form.property_type)}
                  </p>
                </div>

                <Badge variant={livePreview.verified ? "default" : "secondary"}>
                  Trust {livePreview.score}/100
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {livePreview.govLabel && (
                  <Badge variant="default" className="gap-1">
                    <FileCheck2 className="h-3 w-3" />
                    {livePreview.govLabel}
                  </Badge>
                )}
                {form.address_proof_confirmed && (
                  <Badge variant="info" className="gap-1">
                    <Building2 className="h-3 w-3" />
                    Address Confirmed
                  </Badge>
                )}
                {livePreview.maskedPhone && (
                  <Badge variant="outline" className="gap-1 font-mono">
                    <Phone className="h-3 w-3 text-emerald-600" />
                    {livePreview.maskedPhone}
                  </Badge>
                )}
                <Badge variant="secondary" className="gap-1">
                  <Clock className="h-3 w-3" />
                  {form.response_time_label}
                </Badge>
              </div>

              {form.host_bio.trim() && (
                <p className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                  &ldquo;{form.host_bio.trim()}&rdquo;
                </p>
              )}

              {livePreview.safetyList.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Safety Commitments
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {livePreview.safetyList.map((item) => (
                      <span
                        key={item.key}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                      >
                        <KeyRound className="h-3 w-3 text-emerald-600" />
                        {item.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  {profile?.completed_bookings_count ?? 0} verified stays completed
                </span>
                {profile?.member_since && (
                  <span>
                    Member since {formatDate(profile.member_since, { month: "short", year: "numeric" })}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {Array.isArray(profile?.missing_steps) && profile.missing_steps.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                  To maximize driver trust
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 pt-0 text-xs text-amber-900">
                {profile.missing_steps.map((step) => (
                  <div key={step} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{step}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
