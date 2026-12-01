import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarDays,
  Camera,
  Car,
  ChevronDown,
  Clock,
  FileCheck2,
  Heart,
  KeyRound,
  Lightbulb,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Warehouse,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { apiFetch, getAccessToken } from "@/lib/api"
import {
  formatCurrency,
  formatDate,
  formatTime,
  getDefaultBookingDate,
  getDefaultTimeWindow,
} from "@/lib/format"
import {
  OWNERSHIP_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  getActiveSafetyCommitments,
  getOptionLabel,
} from "@/lib/hostTrust"
import { PARKING_IMAGES } from "@/lib/parkingImages"
import {
  isVehicleSize,
  VEHICLE_SIZE_OPTIONS,
  vehicleFits,
  vehicleSizeGuidance,
  vehicleSizeLabel,
} from "@/lib/vehicleSizes"
import { cn } from "@/lib/utils"

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export default function ParkingDetails() {
  const { parkingId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const [parking, setParking] = useState(null)
  const [reviews, setReviews] = useState([])
  const [isFavourite, setIsFavourite] = useState(false)
  const [loading, setLoading] = useState(true)
  const [booking, setBooking] = useState(false)
  const [error, setError] = useState("")

  const defaultWindow = useMemo(() => getDefaultTimeWindow(), [])
  const [date, setDate] = useState(getDefaultBookingDate)
  const [startTime, setStartTime] = useState(defaultWindow.startTime)
  const [endTime, setEndTime] = useState(defaultWindow.endTime)
  const [vehiclePlate, setVehiclePlate] = useState("")
  const [vehicleSize, setVehicleSize] = useState(() => {
    const requestedSize = new URLSearchParams(location.search).get("vehicle_size")
    return isVehicleSize(requestedSize) ? requestedSize : "sedan"
  })

  useEffect(() => {
    let active = true

    async function loadParking() {
      try {
        setLoading(true)
        setError("")

        const [spaceData, reviewsData] = await Promise.all([
          apiFetch(`/parking/${parkingId}`),
          apiFetch(`/parking/${parkingId}/reviews`).catch(() => []),
        ])

        if (!active) return
        setParking(spaceData)
        setReviews(Array.isArray(reviewsData) ? reviewsData : [])

        if (getAccessToken()) {
          try {
            const [favs, profile] = await Promise.all([
              apiFetch("/favourites").catch(() => []),
              apiFetch("/users/me").catch(() => null),
            ])
            if (active && Array.isArray(favs)) {
              setIsFavourite(
                favs.some((f) => f.parking_id === spaceData.parking_id)
              )
            }
            if (active && profile?.license_plate) {
              setVehiclePlate(profile.license_plate)
            }
            if (active) {
              const requestedSize = new URLSearchParams(location.search).get("vehicle_size")
              setVehicleSize(
                isVehicleSize(requestedSize)
                  ? requestedSize
                  : isVehicleSize(profile?.vehicle_size)
                    ? profile.vehicle_size
                    : "sedan"
              )
            }
          } catch {
            // Non-blocking
          }
        }
      } catch (err) {
        if (!active) return
        if (err?.status === 401) {
          navigate("/", {
            replace: true,
            state: {
              redirectTo: `${location.pathname}${location.search}`,
              intent: "find",
            },
          })
          return
        }
        console.error("Parking load error:", err)
        setError(
          err instanceof Error ? err.message : "Parking space not found."
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    loadParking()
    return () => {
      active = false
    }
  }, [parkingId, navigate, location.pathname, location.search])

  const durationHours = useMemo(() => {
    if (!startTime || !endTime) return 0
    const [sh, sm] = startTime.split(":").map(Number)
    const [eh, em] = endTime.split(":").map(Number)
    const minutes = eh * 60 + em - (sh * 60 + sm)
    return minutes > 0 ? minutes / 60 : 0
  }, [startTime, endTime])

  const estimatedTotal = useMemo(() => {
    if (!parking || durationHours <= 0) return 0
    return durationHours * Number(parking.hourly_rate)
  }, [parking, durationHours])

  async function toggleFavourite() {
    if (!getAccessToken()) {
      navigate("/")
      return
    }
    const next = !isFavourite
    setIsFavourite(next)
    try {
      await apiFetch(`/favourites/${parkingId}`, {
        method: next ? "POST" : "DELETE",
      })
    } catch {
      setIsFavourite(!next)
    }
  }

  async function handleBooking() {
    const token = getAccessToken()
    if (!token) {
      navigate("/")
      return
    }

    if (!date || !startTime || !endTime) {
      setError("Please select a date, start time, and end time.")
      return
    }

    if (endTime <= startTime) {
      setError("End time must be after start time.")
      return
    }

    if (!vehicleFits(vehicleSize, parking?.max_vehicle_size || "sedan")) {
      setError(
        `This space fits up to ${vehicleSizeLabel(parking?.max_vehicle_size)}. Choose a smaller vehicle or another space.`
      )
      return
    }

    try {
      setBooking(true)
      setError("")

      const cleanedPlate = vehiclePlate.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
      const data = await apiFetch("/bookings", {
        method: "POST",
        body: JSON.stringify({
          parking_id: parkingId,
          booking_date: date,
          start_time: `${startTime}:00`,
          end_time: `${endTime}:00`,
          expected_plate: cleanedPlate || null,
          vehicle_size: vehicleSize,
        }),
      })

      if (cleanedPlate.length >= 4) {
        apiFetch("/users/me", {
          method: "PATCH",
          body: JSON.stringify({
            license_plate: cleanedPlate,
            vehicle_size: vehicleSize,
          }),
        }).catch(() => {})
      }

      navigate(`/payment/${data.id}`)
    } catch (err) {
      console.error("Booking creation error:", err)
      if (err?.status === 401) {
        navigate("/")
        return
      }
      setError(
        err instanceof Error ? err.message : "Could not create booking."
      )
    } finally {
      setBooking(false)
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
          className="flex flex-1 flex-col items-center justify-center gap-3"
        >
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          <p className="text-sm text-slate-500">Loading parking space...</p>
        </div>
      </div>
    )
  }

  if (!parking) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <AppHeader />
        <div className="flex flex-1 items-center justify-center px-4">
          <Card className="w-full max-w-md">
            <CardContent className="space-y-4 pt-6 text-center">
              <p role="alert" className="text-sm font-medium text-red-700">
                {error || "Parking space not found."}
              </p>
              <Button variant="outline" onClick={() => navigate("/search")}>
                Back to search
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const requestedImageIndex = Number(
    new URLSearchParams(location.search).get("image")
  )
  const fallbackImage =
    Number.isInteger(requestedImageIndex) &&
    requestedImageIndex >= 0 &&
    requestedImageIndex < PARKING_IMAGES.length
      ? PARKING_IMAGES[requestedImageIndex]
      : PARKING_IMAGES[0]
  const parkingImage =
    parking.image_url || location.state?.parkingImage || fallbackImage

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="gap-1.5 text-slate-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to results
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={toggleFavourite}
            className="gap-1.5"
          >
            <Heart
              className={cn(
                "h-4 w-4",
                isFavourite ? "fill-red-500 text-red-500" : "text-slate-500"
              )}
            />
            {isFavourite ? "Saved" : "Save space"}
          </Button>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.45fr_0.85fr]">
          {/* Left Column */}
          <div className="space-y-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img
                src={parkingImage}
                alt={`${parking.parking_name} parking space`}
                className="h-72 w-full object-cover md:h-96"
                decoding="async"
              />
              <div className="p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    {parking.parking_id}
                  </span>
                  <Badge variant={parking.is_open ? "default" : "destructive"}>
                    {parking.is_open ? "Available" : "Unavailable"}
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Verified space
                  </Badge>
                </div>

                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                  {parking.parking_name}
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                    {parking.address}
                  </span>
                  <span className="font-medium text-slate-700">{parking.location}</span>
                </div>

                {/* Spec Grid */}
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <SpecCell
                    icon={<Star className="h-4 w-4 fill-amber-400 text-amber-500" />}
                    label="Rating"
                    value={`${Number(parking.score ?? 0).toFixed(1)} / 5`}
                  />
                  <SpecCell
                    icon={<Camera className="h-4 w-4 text-emerald-600" />}
                    label="CCTV"
                    value={parking.has_cctv ? "Monitored" : "Standard"}
                  />
                  <SpecCell
                    icon={<Warehouse className="h-4 w-4 text-emerald-600" />}
                    label="Cover"
                    value={parking.is_covered ? "Covered" : "Open-air"}
                  />
                  <SpecCell
                    icon={<Lightbulb className="h-4 w-4 text-emerald-600" />}
                    label="Lighting"
                    value={parking.has_lighting ? "Well-lit" : "Daylight"}
                  />
                  <SpecCell
                    icon={<Car className="h-4 w-4 text-emerald-600" />}
                    label="Fits up to"
                    value={vehicleSizeLabel(parking.max_vehicle_size)}
                  />
                </div>
                {(parking.driveway_length_ft || parking.driveway_width_ft) && (
                  <p className="mt-2 text-xs text-slate-500">
                    Driveway dimensions: {parking.driveway_length_ft || "—"} × {parking.driveway_width_ft || "—"} ft
                  </p>
                )}

                {parking.description && (
                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <h2 className="text-sm font-semibold text-slate-900">
                      About this space
                    </h2>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600">
                      {parking.description}
                    </p>
                  </div>
                )}

                <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Hosted &amp; Verified by
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {parking.owner?.full_name || "ParkMitra Host"}
                        </span>
                        {parking.owner?.verified_owner ? (
                          <Badge variant="default" className="gap-1">
                            <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Verified Genuine Host
                          </Badge>
                        ) : (
                          <Badge variant="warning">Profile Pending Verification</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {getOptionLabel(
                          OWNERSHIP_STATUS_OPTIONS,
                          parking.owner?.ownership_status
                        )}{" "}
                        ·{" "}
                        {getOptionLabel(
                          PROPERTY_TYPE_OPTIONS,
                          parking.owner?.property_type
                        )}
                        {parking.owner?.completed_bookings_count > 0 &&
                          ` · ${parking.owner.completed_bookings_count} verified stays`}
                        {parking.owner?.member_since &&
                          ` · Member since ${formatDate(parking.owner.member_since, {
                            month: "short",
                            year: "numeric",
                          })}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={parking.owner?.verified_owner ? "default" : "secondary"}>
                        Trust Score {parking.owner?.trust_score ?? 0}/100
                      </Badge>
                      <Badge variant="secondary" className="gap-1">
                        <Clock className="h-3 w-3" />
                        {parking.owner?.response_time_label || "Responds within 1 hr"}
                      </Badge>
                    </div>
                  </div>

                  {/* Verification Proofs */}
                  <div className="flex flex-wrap gap-2">
                    {parking.owner?.gov_id_label && (
                      <Badge variant="default" className="gap-1">
                        <FileCheck2 className="h-3 w-3" />
                        Gov ID: {parking.owner.gov_id_label}
                      </Badge>
                    )}
                    {parking.owner?.address_proof_confirmed && (
                      <Badge variant="info" className="gap-1">
                        <Building2 className="h-3 w-3" />
                        Property Ownership Confirmed
                      </Badge>
                    )}
                    {parking.owner?.contact_phone_masked && (
                      <Badge variant="outline" className="gap-1 font-mono">
                        <Phone className="h-3 w-3 text-emerald-600" />
                        Gate Phone: {parking.owner.contact_phone_masked}
                      </Badge>
                    )}
                    {parking.owner?.emergency_support_available && (
                      <Badge variant="outline" className="gap-1">
                        <ShieldCheck className="h-3 w-3 text-emerald-600" />
                        Backup Family Contact On File
                      </Badge>
                    )}
                  </div>

                  {parking.owner?.host_bio && (
                    <p className="rounded-lg border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs leading-5 text-slate-600">
                      &ldquo;{parking.owner.host_bio}&rdquo;
                    </p>
                  )}

                  {getActiveSafetyCommitments(parking.owner).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {getActiveSafetyCommitments(parking.owner).map((item) => (
                        <span
                          key={item.key}
                          title={item.description}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50/60 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
                        >
                          <KeyRound className="h-3 w-3 text-emerald-600" />
                          {item.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Availability Schedule */}
            {Array.isArray(parking.availability) && parking.availability.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-emerald-600" />
                    Weekly operating hours
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {parking.availability.map((slot, idx) => (
                      <div
                        key={`${slot.day_of_week}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-700">
                          {DAY_NAMES[slot.day_of_week] ?? `Day ${slot.day_of_week}`}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Policies */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Policies &amp; access notes</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100 pt-0">
                <ExpandableInfo title="Cancellation policy">
                  Cancel up to 2 hours before your reservation starts for a full refund. Bookings that have already begun are non-refundable.
                </ExpandableInfo>
                <ExpandableInfo title="Gate pass &amp; arrival">
                  After Stripe checkout completes, a unique QR Gate Pass is issued immediately for instant check-in on arrival.
                </ExpandableInfo>
                <ExpandableInfo title="Accessibility &amp; vehicle guidelines">
                  Step-free bay access suitable for standard passenger cars. Park strictly within the assigned driveway or bay boundary.
                </ExpandableInfo>
              </CardContent>
            </Card>

            {/* Reviews */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Driver reviews</CardTitle>
                  <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span className="tabular-nums">
                      {Number(parking.score ?? 0).toFixed(1)}
                    </span>
                    <span className="font-normal text-slate-500">
                      ({reviews.length || parking.review_count || 0})
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {reviews.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
                    No driver reviews yet. Complete a booking here to leave the first rating.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {reviews.map((review) => (
                      <article key={review.id} className="py-4 first:pt-1 last:pb-1">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {review.reviewer?.full_name || "ParkMitra Driver"}
                            </p>
                            <p className="text-xs text-slate-400">
                              {formatDate(review.created_at)}
                            </p>
                          </div>
                          <div className="flex gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={cn(
                                  "h-3.5 w-3.5",
                                  star <= review.rating
                                    ? "fill-amber-400 text-amber-500"
                                    : "text-slate-200"
                                )}
                              />
                            ))}
                          </div>
                        </div>
                        {review.comment && (
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {review.comment}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Sticky Checkout Summary */}
          <div>
            <Card className="lg:sticky lg:top-20">
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                      {formatCurrency(parking.hourly_rate)}
                    </span>
                    <span className="ml-1 text-xs text-slate-500">/ hour</span>
                  </div>
                  <Badge variant="outline">Instant QR Pass</Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-5">
                <div className="space-y-1.5">
                  <Label htmlFor="booking-date" className="text-xs font-medium text-slate-600">
                    <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                    Booking date
                  </Label>
                  <Input
                    id="booking-date"
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="start-time" className="text-xs font-medium text-slate-600">
                      Start time
                    </Label>
                    <Input
                      id="start-time"
                      type="time"
                      value={startTime}
                      onChange={(event) => setStartTime(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="end-time" className="text-xs font-medium text-slate-600">
                      End time
                    </Label>
                    <Input
                      id="end-time"
                      type="time"
                      value={endTime}
                      onChange={(event) => setEndTime(event.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vehicle-size" className="text-xs font-medium text-slate-600">
                    Vehicle size
                  </Label>
                  <Select
                    id="vehicle-size"
                    value={vehicleSize}
                    onChange={(event) => setVehicleSize(event.target.value)}
                  >
                    {VEHICLE_SIZE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                  {!vehicleFits(vehicleSize, parking.max_vehicle_size || "sedan") && (
                    <p role="alert" className="text-[11px] font-medium text-red-600">
                      This space is not rated for your selected vehicle size.
                    </p>
                  )}
                  {vehicleFits(vehicleSize, parking.max_vehicle_size || "sedan") && (
                    <p className="text-[11px] text-slate-400">
                        {vehicleSizeGuidance(vehicleSize)}. This space fits up to {vehicleSizeLabel(parking.max_vehicle_size)}.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vehicle-plate" className="text-xs font-medium text-slate-600">
                    <Car className="h-3.5 w-3.5 text-slate-400" />
                    Vehicle number plate
                  </Label>
                  <Input
                    id="vehicle-plate"
                    type="text"
                    value={vehiclePlate}
                    onChange={(event) =>
                      setVehiclePlate(event.target.value.toUpperCase())
                    }
                    placeholder="e.g. KA09AB1234"
                    maxLength={15}
                    className="font-mono uppercase"
                  />
                  <p className="text-[11px] text-slate-400">
                    Used for automated camera verification at gate check-in.
                  </p>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Hourly rate</span>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {formatCurrency(parking.hourly_rate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Duration</span>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {durationHours > 0 ? `${durationHours.toFixed(1)} hrs` : "—"}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between pt-0.5 text-sm font-semibold text-slate-900">
                    <span>Estimated total</span>
                    <span className="font-mono text-base tabular-nums">
                      {formatCurrency(estimatedTotal)}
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
                  size="lg"
                  disabled={booking || !parking.is_open || !vehicleFits(vehicleSize, parking.max_vehicle_size || "sedan")}
                  onClick={handleBooking}
                  aria-busy={booking}
                  className="w-full"
                >
                  {booking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating reservation...
                    </>
                  ) : !parking.is_open ? (
                    "Currently unavailable"
                  ) : (
                    "Reserve & continue to payment"
                  )}
                </Button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Review summary before Stripe checkout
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

function SpecCell({ icon, label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
        {icon}
        {label}
      </div>
      <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">{value}</p>
    </div>
  )
}

function ExpandableInfo({ title, children }) {
  return (
    <details className="group py-3 first:pt-1 last:pb-1">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <p className="mt-2 text-xs leading-5 text-slate-600">{children}</p>
    </details>
  )
}
