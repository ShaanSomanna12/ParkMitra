import { useCallback, useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  CalendarDays,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Heart,
  Loader2,
  MapPin,
  QrCode,
  Search,
  Trash2,
  XCircle,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiFetch, getAccessToken } from "@/lib/api"
import {
  formatCurrency,
  formatDate,
  formatStatus,
  formatTime,
  statusBadgeVariant,
} from "@/lib/format"
import { supabase } from "@/lib/supabase"
import {
  VEHICLE_SIZE_OPTIONS,
  vehicleSizeGuidance,
  vehicleSizeLabel,
} from "@/lib/vehicleSizes"

export default function UserDashboard() {
  const navigate = useNavigate()

  const [bookings, setBookings] = useState([])
  const [favourites, setFavourites] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [paymentMessage, setPaymentMessage] = useState("")

  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [plateNumber, setPlateNumber] = useState("")
  const [carModel, setCarModel] = useState("")
  const [vehicleSize, setVehicleSize] = useState("sedan")
  const [vehicleSaving, setVehicleSaving] = useState(false)
  const [vehicleMessage, setVehicleMessage] = useState("")

  const [activeTab, setActiveTab] = useState("bookings")
  const [statusFilter, setStatusFilter] = useState("all")
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  const loadDashboard = useCallback(async (quiet = false) => {
    const token = getAccessToken()
    if (!token) {
      navigate("/")
      return
    }

    try {
      if (!quiet) {
        setLoading(true)
        setError("")
      }

      const searchParams = new URLSearchParams(window.location.search)
      const paymentStatus = searchParams.get("payment")
      const sessionId = searchParams.get("session_id")

      if (paymentStatus === "success" && sessionId) {
        await apiFetch("/payments/verify-session", {
          method: "POST",
          body: JSON.stringify({ session_id: sessionId }),
        })
        setPaymentMessage("Payment confirmed. Your parking space is ready.")
        window.history.replaceState({}, "", "/dashboard")
      }

      const [bookingsData, favsData, profileData] = await Promise.all([
        apiFetch("/bookings/me"),
        apiFetch("/favourites").catch(() => []),
        apiFetch("/users/me").catch(() => null),
      ])

      setBookings(Array.isArray(bookingsData) ? bookingsData : [])
      setFavourites(Array.isArray(favsData) ? favsData : [])
      if (profileData) {
        setPlateNumber(profileData.license_plate || "")
        setCarModel(profileData.car_model || "")
        setVehicleSize(profileData.vehicle_size || "sedan")
      }
    } catch (err) {
      console.error("Dashboard error:", err)
      if (err?.status === 401) {
        navigate("/")
        return
      }
      if (!quiet) {
        setError(
          err instanceof Error ? err.message : "Could not load dashboard."
        )
      }
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadDashboard(false)
  }, [loadDashboard])

  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel("driver-bookings-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => {
          loadDashboard(true)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadDashboard])

  async function saveVehicleProfile(event) {
    event.preventDefault()
    const cleaned = plateNumber.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (cleaned.length < 4) {
      setError("Please enter a valid vehicle number plate (e.g. KA09AB1234).")
      return
    }
    try {
      setVehicleSaving(true)
      setError("")
      const updated = await apiFetch("/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          license_plate: cleaned,
          car_model: carModel.trim() || "Passenger Car",
          vehicle_size: vehicleSize,
        }),
      })
      setPlateNumber(updated.license_plate || cleaned)
      setCarModel(updated.car_model || "")
      setVehicleSize(updated.vehicle_size || "sedan")
      setVehicleOpen(false)
      setVehicleMessage("Vehicle profile saved for automated gate verification.")
      loadDashboard(true)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save vehicle details."
      )
    } finally {
      setVehicleSaving(false)
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return
    try {
      setCancelling(true)
      await apiFetch(`/bookings/${cancelTarget.id}/cancel`, {
        method: "POST",
      })
      setCancelTarget(null)
      await loadDashboard(false)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not cancel booking."
      )
      setCancelTarget(null)
    } finally {
      setCancelling(false)
    }
  }

  async function removeFavourite(parkingId) {
    setFavourites((prev) => prev.filter((item) => item.parking_id !== parkingId))
    try {
      await apiFetch(`/favourites/${parkingId}`, { method: "DELETE" })
    } catch {
      loadDashboard(true)
    }
  }

  const upcomingBooking = useMemo(() => {
    const usable = bookings
      .filter((b) => ["confirmed", "checked_in", "pending"].includes(b.status))
      .sort((a, b) => {
        const aTime = new Date(`${a.booking_date}T${a.start_time}`).getTime()
        const bTime = new Date(`${b.booking_date}T${b.start_time}`).getTime()
        return aTime - bTime
      })
    return usable[0] || null
  }, [bookings])

  const activeCount = useMemo(
    () =>
      bookings.filter((b) =>
        ["confirmed", "checked_in", "pending"].includes(b.status)
      ).length,
    [bookings]
  )

  const completedCount = useMemo(
    () =>
      bookings.filter((b) =>
        ["completed", "checked_out"].includes(b.status)
      ).length,
    [bookings]
  )

  const filteredBookings = useMemo(() => {
    if (statusFilter === "all") return bookings
    if (statusFilter === "upcoming") {
      return bookings.filter((b) =>
        ["pending", "confirmed", "checked_in"].includes(b.status)
      )
    }
    if (statusFilter === "completed") {
      return bookings.filter((b) =>
        ["completed", "checked_out"].includes(b.status)
      )
    }
    return bookings.filter((b) => b.status === statusFilter)
  }, [bookings, statusFilter])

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
          <span className="sr-only">Loading your bookings</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Driver Workspace
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              My bookings &amp; passes
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => setVehicleOpen(true)}
              className="gap-1.5"
            >
              <Car className="h-4 w-4 text-emerald-600" />
              {plateNumber ? `Vehicle: ${plateNumber}` : "Register Vehicle"}
            </Button>
            <Button onClick={() => navigate("/search")} className="gap-1.5">
              <Search className="h-4 w-4" />
              Find parking
            </Button>
          </div>
        </div>

        {(paymentMessage || vehicleMessage) && (
          <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {paymentMessage || vehicleMessage}
          </div>
        )}

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* KPI Strip + Spotlight */}
        <div className="mb-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Next active reservation</CardTitle>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Quick access to your signed QR gate pass or checkout
                  </p>
                </div>
                {upcomingBooking && (
                  <Badge variant={statusBadgeVariant(upcomingBooking.status)}>
                    {formatStatus(upcomingBooking.status)}
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              {upcomingBooking ? (
                <div className="space-y-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {upcomingBooking.parking_id}
                        </span>
                        {upcomingBooking.expected_plate && (
                          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                            {upcomingBooking.expected_plate}
                          </span>
                        )}
                        <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                          {vehicleSizeLabel(upcomingBooking.vehicle_size)}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
                        {upcomingBooking.parking_space?.parking_name}
                      </h2>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {upcomingBooking.parking_space?.address}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="text-[11px] text-slate-500">Total</span>
                      <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                        {formatCurrency(upcomingBooking.total_price)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <CalendarDays className="h-3.5 w-3.5 text-emerald-600" />
                        Date
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {formatDate(upcomingBooking.booking_date)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-emerald-600" />
                        Window
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {formatTime(upcomingBooking.start_time)} –{" "}
                        {formatTime(upcomingBooking.end_time)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {upcomingBooking.status === "pending" ? (
                      <Button
                        className="flex-1 gap-1.5"
                        onClick={() => navigate(`/payment/${upcomingBooking.id}`)}
                      >
                        <CreditCard className="h-4 w-4" />
                        Complete Stripe payment
                      </Button>
                    ) : (
                      <Button
                        className="flex-1 gap-1.5"
                        onClick={() => navigate(`/check-in/${upcomingBooking.id}`)}
                      >
                        <QrCode className="h-4 w-4" />
                        {upcomingBooking.status === "checked_in"
                          ? "Manage active session"
                          : "Open Digital QR Pass"}
                      </Button>
                    )}

                    {["pending", "confirmed"].includes(upcomingBooking.status) && (
                      <Button
                        variant="outline"
                        onClick={() => setCancelTarget(upcomingBooking)}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-sm font-semibold text-slate-900">
                    No upcoming reservations
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Search available parking across Karnataka to book your next spot.
                  </p>
                  <Button onClick={() => navigate("/search")} className="mt-4">
                    Browse available parking
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <KpiCard
              icon={<CalendarDays className="h-4 w-4 text-emerald-600" />}
              label="Total reservations"
              value={bookings.length}
            />
            <KpiCard
              icon={<QrCode className="h-4 w-4 text-sky-600" />}
              label="Active &amp; upcoming"
              value={activeCount}
            />
            <KpiCard
              icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              label="Completed sessions"
              value={completedCount}
            />
          </div>
        </div>

        {/* Workspace Tabs: Bookings Table | Saved Spaces */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger
              active={activeTab === "bookings"}
              onClick={() => setActiveTab("bookings")}
            >
              All Bookings ({bookings.length})
            </TabsTrigger>
            <TabsTrigger
              active={activeTab === "saved"}
              onClick={() => setActiveTab("saved")}
            >
              <Heart className="h-3.5 w-3.5" />
              Saved Spaces ({favourites.length})
            </TabsTrigger>
          </TabsList>

          {activeTab === "bookings" && (
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "all", label: "All" },
                { key: "upcoming", label: "Upcoming" },
                { key: "completed", label: "Completed" },
                { key: "cancelled", label: "Cancelled" },
              ].map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setStatusFilter(filter.key)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    statusFilter === filter.key
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeTab === "bookings" ? (
          <Card>
            {filteredBookings.length === 0 ? (
              <CardContent className="py-12 text-center">
                <p className="text-sm font-medium text-slate-900">
                  No bookings match this filter
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Switch filters or reserve a new parking spot.
                </p>
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Space</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Date &amp; Time</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBookings.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            {item.parking_id}
                          </span>
                          <div>
                            <p className="font-medium text-slate-900">
                              {item.parking_space?.parking_name || item.parking_id}
                            </p>
                            <p className="text-xs text-slate-500">
                              {item.parking_space?.location}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <span className="block text-xs font-medium text-slate-700">
                            {vehicleSizeLabel(item.vehicle_size)}
                          </span>
                          {item.expected_plate ? (
                            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                              {item.expected_plate}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Plate not set</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-800">
                          {formatDate(item.booking_date)}
                        </p>
                        <p className="font-mono text-xs tabular-nums text-slate-500">
                          {formatTime(item.start_time)} – {formatTime(item.end_time)}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(item.total_price)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(item.status)}>
                          {formatStatus(item.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {item.status === "pending" ? (
                            <Button
                              size="xs"
                              onClick={() => navigate(`/payment/${item.id}`)}
                            >
                              Pay now
                            </Button>
                          ) : (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => navigate(`/check-in/${item.id}`)}
                            >
                              {["completed", "checked_out"].includes(item.status)
                                ? "Receipt & Review"
                                : "QR Gate Pass"}
                            </Button>
                          )}

                          {["pending", "confirmed"].includes(item.status) && (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label="Cancel booking"
                              onClick={() => setCancelTarget(item)}
                              className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        ) : favourites.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Heart className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                No saved spaces yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Bookmark spaces from search results to quickly re-book them here.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favourites.map((fav) => (
              <Card key={fav.parking_id}>
                <CardContent className="space-y-4 pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {fav.parking_id}
                      </span>
                      <h3 className="mt-1.5 font-semibold text-slate-900">
                        {fav.parking_name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">{fav.address}</p>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                      {formatCurrency(fav.hourly_rate)}/hr
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => navigate(`/parking/${fav.parking_id}`)}
                    >
                      Book space
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="outline"
                      aria-label="Remove saved space"
                      onClick={() => removeFavourite(fav.parking_id)}
                      className="text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog
        open={vehicleOpen}
        onClose={() => !vehicleSaving && setVehicleOpen(false)}
        title="Vehicle registration"
        description="Your number plate is used for automated gate camera verification."
      >
        <form onSubmit={saveVehicleProfile} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="profile-plate">Number plate</Label>
            <Input
              id="profile-plate"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
              placeholder="KA09AB1234"
              maxLength={15}
              className="font-mono uppercase"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="profile-car">Vehicle model</Label>
            <Input
              id="profile-car"
              value={carModel}
              onChange={(e) => setCarModel(e.target.value)}
              placeholder="e.g. Hyundai Creta"
              maxLength={80}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="profile-vehicle-size">Vehicle size category</Label>
            <Select
              id="profile-vehicle-size"
              value={vehicleSize}
              onChange={(e) => setVehicleSize(e.target.value)}
              required
            >
              {VEHICLE_SIZE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-slate-500">
              {vehicleSizeGuidance(vehicleSize)}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={vehicleSaving}
              onClick={() => setVehicleOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={vehicleSaving}>
              {vehicleSaving ? "Saving..." : "Save vehicle"}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        title="Cancel reservation?"
        description={
          cancelTarget
            ? `Are you sure you want to cancel your booking at ${
                cancelTarget.parking_space?.parking_name || cancelTarget.parking_id
              }?`
            : ""
        }
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={cancelling}
            onClick={() => setCancelTarget(null)}
          >
            Keep booking
          </Button>
          <Button
            variant="destructive"
            disabled={cancelling}
            onClick={confirmCancel}
          >
            {cancelling ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Cancelling...
              </>
            ) : (
              "Confirm cancel"
            )}
          </Button>
        </div>
      </Dialog>

      <AppFooter />
    </div>
  )
}

function KpiCard({ icon, label, value }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between pt-5">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {value}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
          {icon}
        </div>
      </CardContent>
    </Card>
  )
}
