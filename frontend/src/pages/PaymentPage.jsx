import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { apiFetch, getAccessToken } from "@/lib/api"
import { formatCurrency, formatDate, formatTime } from "@/lib/format"

export default function PaymentPage() {
  const { bookingId } = useParams()
  const navigate = useNavigate()

  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    async function loadBooking() {
      const token = getAccessToken()
      if (!token) {
        navigate("/")
        return
      }

      try {
        const data = await apiFetch(`/bookings/${bookingId}`)
        setBooking(data)
      } catch (err) {
        if (err?.status === 401) {
          navigate("/")
          return
        }
        setError(err instanceof Error ? err.message : "Could not load booking.")
      } finally {
        setLoading(false)
      }
    }

    loadBooking()
  }, [bookingId, navigate])

  async function handlePayment() {
    const token = getAccessToken()
    if (!token) {
      navigate("/")
      return
    }

    try {
      setPaying(true)
      setError("")

      const data = await apiFetch("/payments/create-checkout", {
        method: "POST",
        body: JSON.stringify({ booking_id: bookingId }),
      })

      if (!data.checkout_url) {
        throw new Error("Stripe checkout URL was not returned.")
      }

      window.location.href = data.checkout_url
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start payment.")
      setPaying(false)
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
          <span className="sr-only">Loading booking details</span>
        </div>
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <AppHeader />
        <div className="flex flex-1 items-center justify-center px-4">
          <Card className="w-full max-w-md">
            <CardContent className="space-y-4 pt-6 text-center">
              <p role="alert" className="text-sm font-medium text-red-700">
                {error || "Booking could not be found."}
              </p>
              <Button variant="outline" onClick={() => navigate("/dashboard")}>
                Go to My Bookings
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const parking = booking.parking_space || {}

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Checkout Summary
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Review &amp; pay for your reservation
              </h1>
            </div>
          </div>

          <span className="hidden rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-500 sm:inline-block">
            ID: {String(booking.id).slice(0, 8).toUpperCase()}
          </span>
        </div>

        <div className="grid gap-6 md:grid-cols-[1.2fr_0.9fr]">
          {/* Left: Reservation Details */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {booking.parking_id}
                    </span>
                    <CardTitle className="mt-2 text-lg">
                      {parking.parking_name}
                    </CardTitle>
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {parking.address}
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono tabular-nums">
                    {formatCurrency(parking.hourly_rate)}/hr
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="grid grid-cols-2 gap-4 pt-5">
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarDays className="h-3.5 w-3.5 text-emerald-600" />
                    Date
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {formatDate(booking.booking_date)}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock3 className="h-3.5 w-3.5 text-emerald-600" />
                    Window
                  </div>
                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatTime(booking.start_time)} – {formatTime(booking.end_time)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Stripe-secured hosted checkout
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  You will be redirected to Stripe to complete payment safely. ParkMitra never stores your card number or CVV.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Order Breakdown & Pay CTA */}
          <div>
            <Card>
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-base">Price breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-5">
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Reserved parking fee</span>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {formatCurrency(booking.total_price)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Platform &amp; gate pass fee</span>
                    <span className="font-mono font-medium text-emerald-700">Free</span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-semibold text-slate-900">Total due</span>
                    <span className="font-mono text-xl font-bold tabular-nums text-slate-900">
                      {formatCurrency(booking.total_price)}
                    </span>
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

                <Button
                  onClick={handlePayment}
                  disabled={paying}
                  aria-busy={paying}
                  size="lg"
                  className="w-full"
                >
                  {paying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Redirecting to Stripe...
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-4 w-4" />
                      Pay {formatCurrency(booking.total_price)} with Stripe
                    </>
                  )}
                </Button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                  <Lock className="h-3 w-3" />
                  Encrypted 256-bit TLS checkout session
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  )
}
