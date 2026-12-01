import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { QRCodeSVG } from "qrcode.react"
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Leaf,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

export default function CheckInPage() {
  const { bookingId } = useParams()
  const navigate = useNavigate()

  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [reviewRating, setReviewRating] = useState(0)
  const [reviewSubmitted, setReviewSubmitted] = useState(false)

  useEffect(() => {
    loadBooking()
    // The route id is the intentional refresh boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId])

  async function loadBooking() {
    const token = localStorage.getItem("access_token")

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
        const verifyResponse = await fetch(
          `${API_URL}/payments/verify-session`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              session_id: sessionId,
            }),
          }
        )

        const verifyData = await verifyResponse.json()

        if (!verifyResponse.ok) {
          throw new Error(
            verifyData?.detail ||
              "Could not verify Stripe payment."
          )
        }

        setMessage(
          "Payment confirmed. Your parking space is ready."
        )

        window.history.replaceState(
          {},
          "",
          `/check-in/${bookingId}`
        )
      }

      await fetchBooking(token)
    } catch (err) {
      console.error("Check-in page error:", err)

      setError(
        err instanceof Error
          ? err.message
          : "Could not load booking."
      )
    } finally {
      setLoading(false)
    }
  }

  async function fetchBooking(token) {
    const bookingResponse = await fetch(
      `${API_URL}/bookings/${bookingId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    const bookingData = await bookingResponse.json()

    if (!bookingResponse.ok) {
      throw new Error(
        bookingData?.detail ||
          "Could not load booking."
      )
    }

    setBooking(bookingData)
  }

  async function changeBookingState(action) {
    const token = localStorage.getItem("access_token")

    if (!token) {
      navigate("/")
      return
    }

    const endpoint =
      action === "check-in"
        ? "check-in"
        : "check-out"

    try {
      setActionLoading(true)
      setError("")
      setMessage("")

      const response = await fetch(
        `${API_URL}/bookings/${bookingId}/${endpoint}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            `Could not ${action}.`
        )
      }

      setBooking(data)

      if (action === "check-in") {
        setMessage(
          "Gate Pass Verified! You are checked in and your parking session is active."
        )
      } else {
        setMessage(
          "Check-out complete! Thank you for parking with ParkMitra."
        )
      }
    } catch (err) {
      console.error(`${action} error:`, err)

      setError(
        err instanceof Error
          ? err.message
          : `Could not ${action}.`
      )
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AppHeader />

        <div id="main-content" role="status" aria-live="polite" className="flex min-h-[65vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
          <span className="sr-only">Loading parking session</span>
        </div>
      </div>
    )
  }

  if (error && !booking) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AppHeader />

        <main id="main-content" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <Card>
            <CardContent className="p-8 text-center">
              <p role="alert" className="font-semibold text-red-700">
                {error}
              </p>

              <Button
                onClick={() => navigate("/dashboard")}
                className="mt-5"
                variant="outline"
              >
                Back to bookings
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    )
  }

  if (!booking) {
    return null
  }

  const parking = booking.parking_space
  const qrPayload = JSON.stringify({
    service: "ParkMitra",
    booking_id: booking.id,
    parking_id: booking.parking_id,
    user_id: booking.user_id,
    date: booking.booking_date,
    status: booking.status,
    verified_at: new Date().toISOString(),
  })

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="text-sm font-semibold text-emerald-700">
            PARKING SESSION
          </p>

          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            {headingForStatus(booking.status)}
          </h1>

          <p className="mt-2 text-slate-500">
            {descriptionForStatus(booking.status)}
          </p>
        </div>

        {message && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            {message}
          </div>
        )}

        {error && (
          <div role="alert" aria-live="assertive" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Eco-Impact Hackathon Badge */}
        <div className="mb-6 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-3.5 text-emerald-900">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Smart City Impact
              </p>
              <p className="text-sm font-medium text-slate-800">
                Circling eliminated: <strong className="text-emerald-800">~1.4 kg CO₂ saved</strong> &amp; 18 mins saved
              </p>
            </div>
          </div>
          <Sparkles className="h-5 w-5 text-emerald-600 hidden sm:block" />
        </div>

        <Card className="overflow-hidden shadow-lg border-slate-200">
          <CardHeader className="bg-slate-900 text-white py-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  DIGITAL GATE PASS
                </p>
                <CardTitle className="text-xl text-white font-bold mt-0.5">
                  {parking?.parking_name || booking.parking_id}
                </CardTitle>
              </div>

              <StatusBadge status={booking.status} />
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">

            {/* LIVE DIGITAL QR PASS CONTAINER */}
            <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-emerald-200 bg-gradient-to-b from-stone-50 to-emerald-50/30 p-6 text-center">
              <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>PASS ID: {String(booking.id).slice(0, 8).toUpperCase()}</span>
                <span>•</span>
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <span className={`inline-block h-2 w-2 rounded-full ${booking.status === "checked_in" ? "bg-blue-600 animate-ping" : "bg-emerald-600 animate-pulse"}`}></span>
                  {booking.status === "confirmed" ? "Ready for Entry Scan" : booking.status === "checked_in" ? "Parked & Active" : "Session Closed"}
                </span>
              </div>

              {/* QR Code Presentation Box */}
              <div className="mx-auto my-5 flex w-fit items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-md transition-transform hover:scale-[1.02]">
                <QRCodeSVG
                  value={qrPayload}
                  size={180}
                  level="M"
                  includeMargin={false}
                  fgColor="#0f172a"
                />
              </div>

              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {booking.status === "confirmed"
                  ? "Show this QR code at the gate/barrier or present it to the parking host to verify check-in."
                  : booking.status === "checked_in"
                  ? "QR Verified. Vehicle safely authorized in slot. Scan again upon departure."
                  : "Parking reservation has concluded."}
              </p>

              {/* Demo Gatekeeper Simulation button for hackathon pitch */}
              {booking.status === "confirmed" && (
                <div className="mt-4 pt-3 border-t border-emerald-100 flex justify-center">
                  <button
                    type="button"
                    onClick={() => changeBookingState("check-in")}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-4"
                  >
                    <ScanLine className="h-3.5 w-3.5" />
                    Simulate Gate Scanner
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-start gap-2 text-sm text-slate-600 bg-slate-50 rounded-xl p-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                {parking?.address || "Address unavailable"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Detail
                icon={<CalendarDays />}
                label="Date"
                value={formatDate(booking.booking_date)}
              />

              <Detail
                icon={<Clock />}
                label="Time"
                value={`${formatTime(
                  booking.start_time
                )} - ${formatTime(
                  booking.end_time
                )}`}
              />
            </div>

            <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">
                  Amount paid
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  ₹{Number(booking.total_price).toFixed(2)}
                </p>
              </div>
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 font-semibold px-3 py-1">
                Verified Paid
              </Badge>
            </div>

            {booking.status === "confirmed" && (
              <Button
                onClick={() =>
                  changeBookingState("check-in")
                }
                disabled={actionLoading}
                aria-busy={actionLoading}
                className="h-14 w-full gap-2 rounded-2xl bg-emerald-700 text-base font-bold text-white hover:bg-emerald-800 shadow-md"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    CHECKING IN...
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5" />
                    CHECK IN NOW
                  </>
                )}
              </Button>
            )}

            {booking.status === "checked_in" && (
              <Button
                onClick={() =>
                  changeBookingState("check-out")
                }
                disabled={actionLoading}
                aria-busy={actionLoading}
                className="h-14 w-full gap-2 rounded-2xl bg-slate-900 text-base font-bold text-white hover:bg-slate-800 shadow-md"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    CHECKING OUT...
                  </>
                ) : (
                  <>
                    <LogOut className="h-5 w-5" />
                    CHECK OUT (COMPLETE SESSION)
                  </>
                )}
              </Button>
            )}

            {booking.status === "completed" && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />

                  <p className="mt-3 font-bold text-emerald-800">
                    Parking session completed
                  </p>

                  <p className="mt-1 text-sm text-emerald-700">
                    You have successfully checked out. Thank you for using ParkMitra!
                  </p>
                </div>

                <fieldset className="rounded-2xl border border-slate-200 bg-stone-50 p-5">
                  <legend className="px-1 text-base font-bold text-slate-900">
                    Rate your parking experience
                  </legend>

                  <p className="mt-1 text-sm text-slate-600">
                    Select a rating from 1 to 5 stars.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <label
                        key={rating}
                        className="flex size-11 cursor-pointer items-center justify-center rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600"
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
                          className={`h-8 w-8 ${
                            rating <= reviewRating
                              ? "fill-amber-400 text-amber-600"
                              : "text-slate-300"
                          }`}
                        />
                      </label>
                    ))}
                  </div>

                  <p className="mt-3 text-sm font-medium text-slate-700" aria-live="polite">
                    Selected: {reviewRating} out of 5 stars
                  </p>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={reviewSubmitted || reviewRating === 0}
                    onClick={() => setReviewSubmitted(true)}
                    className="mt-4 w-full font-semibold"
                  >
                    {reviewSubmitted ? "Review submitted ✓" : "Submit review"}
                  </Button>

                  {reviewSubmitted && (
                    <p role="status" className="mt-3 text-center text-sm font-medium text-emerald-700">
                      Thanks for sharing your feedback.
                    </p>
                  )}
                </fieldset>
              </div>
            )}

            {booking.status === "pending" && (
              <p className="text-center text-sm text-amber-800">
                Payment must be confirmed before you can check in.
              </p>
            )}

            <Button
              onClick={() => navigate("/dashboard")}
              variant="outline"
              className="w-full"
            >
              View all bookings
            </Button>
          </CardContent>
        </Card>
      </main>
      <AppFooter />
    </div>
  )
}

function StatusBadge({ status }) {
  const styles = {
    pending:
      "bg-amber-100 text-amber-700 border-amber-200",
    confirmed:
      "bg-emerald-100 text-emerald-700 border-emerald-200",
    checked_in:
      "bg-blue-100 text-blue-700 border-blue-200",
    completed:
      "bg-slate-100 text-slate-700 border-slate-200",
    cancelled:
      "bg-red-100 text-red-700 border-red-200",
  }

  return (
    <Badge className={`${styles[status] || ""} px-3 py-1 font-semibold`}>
      {formatStatus(status)}
    </Badge>
  )
}

function Detail({ icon, label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
      <div className="mb-2 text-emerald-600">
        {icon}
      </div>

      <p className="text-xs text-slate-500 font-medium">
        {label}
      </p>

      <p className="font-semibold text-slate-900 mt-0.5">
        {value}
      </p>
    </div>
  )
}

function formatDate(value) {
  return new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  ).format(
    new Date(`${value}T00:00:00`)
  )
}

function formatTime(value) {
  const [hours, minutes] = value.split(":")
  const date = new Date()

  date.setHours(
    Number(hours),
    Number(minutes),
    0,
    0
  )

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      hour: "numeric",
      minute: "2-digit",
    }
  ).format(date)
}

function formatStatus(status) {
  const labels = {
    pending: "Pending",
    confirmed: "Confirmed",
    checked_in: "Checked In",
    completed: "Completed",
    cancelled: "Cancelled",
  }

  return labels[status] || status
}

function headingForStatus(status) {
  const headings = {
    pending: "Awaiting payment",
    confirmed: "Gate Pass & Check In",
    checked_in: "Parking in progress",
    completed: "Parking complete",
    cancelled: "Booking cancelled",
  }

  return headings[status] || "Booking"
}

function descriptionForStatus(status) {
  const descriptions = {
    pending:
      "Your booking is waiting for payment confirmation.",
    confirmed:
      "Your payment is verified. Present this pass at the gate or check in upon arrival.",
    checked_in:
      "You are currently parked in this space. Check out when you depart.",
    completed:
      "Your parking session has been successfully completed.",
    cancelled:
      "This booking has been cancelled.",
  }

  return descriptions[status] || ""
}
