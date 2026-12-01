import { useCallback, useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import {
  ArrowLeft,
  CalendarDays,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Leaf,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { apiFetch, getAccessToken } from "@/lib/api"
import {
  formatCurrency,
  formatDate,
  formatStatus,
  formatTime,
  statusBadgeVariant,
} from "@/lib/format"
import { supabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"

export default function CheckInPage() {
  const { bookingId } = useParams()
  const navigate = useNavigate()

  const [booking, setBooking] = useState(null)
  const [qrData, setQrData] = useState(null)
  const [qrLoading, setQrLoading] = useState(false)
  const [qrError, setQrError] = useState("")
  const [copiedToken, setCopiedToken] = useState(false)

  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const [editingPlate, setEditingPlate] = useState(false)
  const [plateInput, setPlateInput] = useState("")
  const [plateSaving, setPlateSaving] = useState(false)

  const [reviewRating, setReviewRating] = useState(0)
  const [reviewComment, setReviewComment] = useState("")
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewSubmitted, setReviewSubmitted] = useState(false)
  const [reviewError, setReviewError] = useState("")

  const fetchQrPass = useCallback(async (id) => {
    try {
      setQrLoading(true)
      setQrError("")
      const data = await apiFetch(`/bookings/${id}/qr`)
      setQrData(data)
    } catch (err) {
      setQrData(null)
      setQrError(
        err instanceof Error ? err.message : "Could not load QR pass."
      )
    } finally {
      setQrLoading(false)
    }
  }, [])

  const refreshBooking = useCallback(async () => {
    try {
      const bookingData = await apiFetch(`/bookings/${bookingId}`)
      setBooking(bookingData)
      setPlateInput((prev) =>
        editingPlate ? prev : bookingData.expected_plate || ""
      )
      if (bookingData.status === "confirmed") {
        fetchQrPass(bookingData.id)
      } else {
        setQrData(null)
      }
    } catch (err) {
      if (err?.status === 401) {
        navigate("/")
      }
    }
  }, [bookingId, editingPlate, fetchQrPass, navigate])

  useEffect(() => {
    async function loadInitial() {
      const token = getAccessToken()
      if (!token) {
        navigate("/")
        return
      }

      try {
        setLoading(true)
        setError("")

        const params = new URLSearchParams(window.location.search)
        const paymentStatus = params.get("payment")
        const sessionId = params.get("session_id")

        if (paymentStatus === "success" && sessionId) {
          await apiFetch("/payments/verify-session", {
            method: "POST",
            body: JSON.stringify({ session_id: sessionId }),
          })
          setMessage("Payment confirmed. Your signed QR gate pass is active.")
          window.history.replaceState({}, "", `/check-in/${bookingId}`)
        }

        const bookingData = await apiFetch(`/bookings/${bookingId}`)
        setBooking(bookingData)
        setPlateInput(bookingData.expected_plate || "")

        if (bookingData.status === "confirmed") {
          await fetchQrPass(bookingData.id)
        }
      } catch (err) {
        console.error("Check-in page error:", err)
        if (err?.status === 401) {
          navigate("/")
          return
        }
        setError(
          err instanceof Error ? err.message : "Could not load booking."
        )
      } finally {
        setLoading(false)
      }
    }

    loadInitial()
  }, [bookingId, fetchQrPass, navigate])

  // Live Supabase Realtime subscription + fallback polling on bookings row
  useEffect(() => {
    if (!bookingId) return undefined

    let channel = null
    if (supabase) {
      channel = supabase
        .channel(`booking-pass-${bookingId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "bookings",
            filter: `id=eq.${bookingId}`,
          },
          () => {
            refreshBooking()
          }
        )
        .subscribe()
    }

    const pollId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshBooking()
      }
    }, 10000)

    return () => {
      if (channel && supabase) {
        supabase.removeChannel(channel)
      }
      window.clearInterval(pollId)
    }
  }, [bookingId, refreshBooking])

  async function handleSavePlate(event) {
    event.preventDefault()
    const cleaned = plateInput.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (cleaned.length < 4) {
      setError("Please enter a valid registration plate (min 4 characters).")
      return
    }

    try {
      setPlateSaving(true)
      setError("")
      const updated = await apiFetch(`/bookings/${bookingId}/plate`, {
        method: "PATCH",
        body: JSON.stringify({ expected_plate: cleaned }),
      })
      setBooking(updated)
      setPlateInput(updated.expected_plate || cleaned)
      setEditingPlate(false)
      setMessage("Vehicle plate updated for gate verification.")
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update vehicle plate."
      )
    } finally {
      setPlateSaving(false)
    }
  }

  async function handleDriverCheckOut() {
    if (!getAccessToken()) {
      navigate("/")
      return
    }

    try {
      setActionLoading(true)
      setError("")
      setMessage("")

      const data = await apiFetch(`/bookings/${bookingId}/check-out`, {
        method: "POST",
      })
      setBooking(data)
      setMessage("Check-out complete. Thank you for parking with ParkMitra.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check out.")
    } finally {
      setActionLoading(false)
    }
  }

  async function handleReviewSubmit(event) {
    event.preventDefault()
    if (!booking || reviewRating === 0) return

    try {
      setReviewLoading(true)
      setReviewError("")

      await apiFetch(`/parking/${booking.parking_id}/reviews`, {
        method: "POST",
        body: JSON.stringify({
          booking_id: booking.id,
          rating: reviewRating,
          comment: reviewComment.trim() || null,
        }),
      })
      setReviewSubmitted(true)
    } catch (err) {
      if (err?.status === 409) {
        setReviewSubmitted(true)
      } else {
        setReviewError(
          err instanceof Error ? err.message : "Could not submit review."
        )
      }
    } finally {
      setReviewLoading(false)
    }
  }

  async function copyPassToken() {
    if (!qrData?.qr_token) return
    try {
      await navigator.clipboard.writeText(qrData.qr_token)
      setCopiedToken(true)
      window.setTimeout(() => setCopiedToken(false), 2000)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <AppHeader />
        <div
          id="main-content"
          role="status"
          aria-live="polite"
          className="flex flex-1 items-center justify-center"
        >
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          <span className="sr-only">Loading parking session</span>
        </div>
      </div>
    )
  }

  if (error && !booking) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <AppHeader />
        <main id="main-content" className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
          <Card>
            <CardContent className="space-y-4 pt-6 text-center">
              <p role="alert" className="text-sm font-semibold text-red-700">
                {error}
              </p>
              <Button variant="outline" onClick={() => navigate("/dashboard")}>
                Back to bookings
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    )
  }

  if (!booking) return null

  const parking = booking.parking_space || {}
  const isCompleted =
    booking.status === "completed" || booking.status === "checked_out"

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => navigate("/dashboard")}
              className="mb-2 -ml-2 gap-1 text-slate-500"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              My Bookings
            </Button>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {headingForStatus(booking.status)}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {descriptionForStatus(booking.status)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live sync
            </span>
            <Badge
              variant={statusBadgeVariant(booking.status)}
              className="px-2.5 py-1 text-xs"
            >
              {formatStatus(booking.status)}
            </Badge>
          </div>
        </div>

        <SessionStepper status={booking.status} />

        {message && (
          <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <Card className="mt-6 overflow-hidden">
          <CardHeader className="border-b border-slate-800 bg-slate-950 py-5 text-white">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  SIGNED GATE PASS · {String(booking.id).slice(0, 8).toUpperCase()}
                </p>
                <CardTitle className="mt-1 text-lg text-white">
                  {parking.parking_name || booking.parking_id}
                </CardTitle>
              </div>
              <span className="rounded-md border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs text-slate-200">
                {booking.parking_id}
              </span>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            {/* Signed Backend QR Presentation */}
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    booking.status === "checked_in"
                      ? "bg-sky-600 animate-ping"
                      : booking.status === "confirmed"
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-slate-400"
                  )}
                />
                {booking.status === "confirmed"
                  ? "Valid for single-use gate scan"
                  : booking.status === "checked_in"
                  ? "QR redeemed · Vehicle checked in"
                  : formatStatus(booking.status)}
              </div>

              {booking.status === "confirmed" && (
                <>
                  <div className="mx-auto my-5 flex min-h-[200px] w-fit items-center justify-center rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    {qrLoading ? (
                      <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                    ) : qrData?.qr_image_data_url ? (
                      <img
                        src={qrData.qr_image_data_url}
                        alt={`Signed QR gate pass for booking ${booking.id}`}
                        className="h-44 w-44 object-contain"
                      />
                    ) : (
                      <p className="max-w-[200px] text-xs text-red-600">
                        {qrError || "Unable to load signed QR pass."}
                      </p>
                    )}
                  </div>

                  <p className="mx-auto max-w-sm text-xs text-slate-500">
                    Present this JWT-signed QR pass to the space owner&apos;s gate
                    scanner upon arrival. It automatically expires after one check-in.
                  </p>

                  {qrData?.qr_token && (
                    <div className="mt-4 flex justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={copyPassToken}
                        className="gap-1.5 font-mono text-[11px]"
                      >
                        {copiedToken ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied pass token
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy QR token
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </>
              )}

              {booking.status === "checked_in" && (
                <div className="mt-5 space-y-2">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Vehicle checked in at gate
                  </p>
                  {booking.checked_in_at && (
                    <p className="font-mono text-xs text-slate-500">
                      Checked in at {new Date(booking.checked_in_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  )}
                  <div className="pt-2">
                    {booking.is_plate_verified ? (
                      <Badge variant="default" className="px-3 py-1">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Plate Verified: {booking.detected_plate} (
                        {Number(booking.plate_similarity ?? 100).toFixed(0)}%)
                      </Badge>
                    ) : booking.detected_plate ? (
                      <Badge variant="warning" className="px-3 py-1">
                        Plate Check: {booking.detected_plate} (
                        {Number(booking.plate_similarity ?? 0).toFixed(0)}% · Awaiting owner confirmation)
                      </Badge>
                    ) : (
                      <Badge variant="info" className="px-3 py-1">
                        Awaiting owner number plate camera verification
                      </Badge>
                    )}
                  </div>
                </div>
              )}

              {(isCompleted || booking.status === "cancelled" || booking.status === "pending") && (
                <p className="mt-4 text-xs text-slate-500">
                  {booking.status === "pending"
                    ? "Complete Stripe payment to generate your signed QR gate pass."
                    : "Single-use QR gate pass is no longer active for this session."}
                </p>
              )}
            </div>

            {/* Registered Vehicle Plate Row */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                    <Car className="h-4 w-4 text-emerald-600" />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Registered Vehicle Plate
                    </p>
                    <p className="font-mono text-base font-bold tracking-wide text-slate-900">
                      {booking.expected_plate || "Not registered yet"}
                    </p>
                  </div>
                </div>

                {["pending", "confirmed"].includes(booking.status) && !editingPlate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setEditingPlate(true)}
                    className="gap-1.5"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {booking.expected_plate ? "Change plate" : "Add plate"}
                  </Button>
                )}
              </div>

              {editingPlate && (
                <form onSubmit={handleSavePlate} className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <Input
                    value={plateInput}
                    onChange={(e) => setPlateInput(e.target.value.toUpperCase())}
                    placeholder="e.g. KA09AB1234"
                    maxLength={15}
                    className="h-9 flex-1 font-mono uppercase"
                    required
                  />
                  <Button type="submit" size="sm" disabled={plateSaving}>
                    {plateSaving ? "Saving..." : "Save plate"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingPlate(false)}
                  >
                    Cancel
                  </Button>
                </form>
              )}
            </div>

            {/* Location & Schedule Metadata */}
            <div className="grid gap-3 sm:grid-cols-3">
              <MetaBox
                icon={<CalendarDays className="h-4 w-4 text-emerald-600" />}
                label="Date"
                value={formatDate(booking.booking_date)}
              />
              <MetaBox
                icon={<Clock className="h-4 w-4 text-emerald-600" />}
                label="Window"
                value={`${formatTime(booking.start_time)} – ${formatTime(booking.end_time)}`}
              />
              <MetaBox
                icon={<ShieldCheck className="h-4 w-4 text-emerald-600" />}
                label="Amount paid"
                value={formatCurrency(booking.total_price)}
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs text-slate-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{parking.address || "Address unavailable"}</span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-900">
              <span className="inline-flex items-center gap-2 font-medium">
                <Leaf className="h-4 w-4 text-emerald-600" />
                Pre-booked bay eliminated ~1.4 kg CO₂ circling emissions
              </span>
              <span className="hidden font-mono font-semibold text-emerald-700 sm:inline">
                ~18 min saved
              </span>
            </div>

            {/* Primary Actions */}
            {booking.status === "pending" && (
              <div className="space-y-3">
                <p className="text-center text-xs font-medium text-amber-800">
                  Complete Stripe checkout to activate your single-use QR gate pass.
                </p>
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => navigate(`/payment/${booking.id}`)}
                >
                  Complete Stripe payment
                </Button>
              </div>
            )}

            {booking.status === "checked_in" && (
              <Button
                variant="dark"
                onClick={handleDriverCheckOut}
                disabled={actionLoading}
                aria-busy={actionLoading}
                size="lg"
                className="w-full"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking out...
                  </>
                ) : (
                  <>
                    <LogOut className="h-4 w-4" />
                    Check out &amp; complete session
                  </>
                )}
              </Button>
            )}

            {isCompleted && (
              <form
                onSubmit={handleReviewSubmit}
                className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5"
              >
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Rate your parking experience
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Your review updates this space&apos;s verified rating.
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <label
                      key={rating}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white transition-colors hover:border-amber-300"
                    >
                      <input
                        type="radio"
                        name="review-rating"
                        value={rating}
                        checked={reviewRating === rating}
                        onChange={() => {
                          setReviewRating(rating)
                          setReviewSubmitted(false)
                        }}
                        className="sr-only"
                        aria-label={`${rating} ${rating === 1 ? "star" : "stars"}`}
                      />
                      <Star
                        className={cn(
                          "h-5 w-5",
                          rating <= reviewRating
                            ? "fill-amber-400 text-amber-500"
                            : "text-slate-300"
                        )}
                      />
                    </label>
                  ))}
                  {reviewRating > 0 && (
                    <span className="ml-2 font-mono text-xs font-medium text-slate-600">
                      {reviewRating} / 5
                    </span>
                  )}
                </div>

                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Optional feedback on entry clarity, lighting, or bay width..."
                  rows={2}
                  maxLength={500}
                  disabled={reviewSubmitted}
                  className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                />

                {reviewError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {reviewError}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="outline"
                  disabled={reviewSubmitted || reviewRating === 0 || reviewLoading}
                  className="w-full"
                >
                  {reviewLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : reviewSubmitted ? (
                    "Review submitted"
                  ) : (
                    "Submit review"
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>

      <AppFooter />
    </div>
  )
}

function SessionStepper({ status }) {
  const normalized = status === "checked_out" ? "completed" : status
  const steps = ["confirmed", "checked_in", "completed"]
  const labels = ["Confirmed", "Checked In", "Completed"]
  const activeIdx = steps.indexOf(normalized)

  if (status === "cancelled" || status === "pending") return null

  return (
    <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-3">
      {labels.map((label, idx) => {
        const done = activeIdx >= idx
        return (
          <div key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                done
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-400"
              )}
            >
              {idx + 1}
            </span>
            <span
              className={cn(
                "text-xs font-medium",
                done ? "text-slate-900" : "text-slate-400"
              )}
            >
              {label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function MetaBox({ icon, label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3.5">
      <div className="flex items-center gap-1.5 text-xs text-slate-500">
        {icon}
        {label}
      </div>
      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
        {value}
      </p>
    </div>
  )
}

function headingForStatus(status) {
  const headings = {
    pending: "Awaiting payment",
    confirmed: "Digital Gate Pass",
    checked_in: "Active parking session",
    checked_out: "Session completed",
    completed: "Session completed",
    cancelled: "Booking cancelled",
  }
  return headings[status] || "Parking session"
}

function descriptionForStatus(status) {
  const descriptions = {
    pending: "Complete Stripe checkout to unlock your gate pass.",
    confirmed: "Your booking is confirmed. Present the signed QR code upon arrival.",
    checked_in: "Your vehicle is checked in. Check out when departing.",
    checked_out: "Thank you for parking with ParkMitra.",
    completed: "Thank you for parking with ParkMitra.",
    cancelled: "This reservation has been cancelled.",
  }
  return descriptions[status] || ""
}
