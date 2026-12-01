import { useCallback, useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Camera,
  Heart,
  Lightbulb,
  Loader2,
  Map as MapIcon,
  Search as SearchIcon,
  SlidersHorizontal,
  Warehouse,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import ParkingCard from "@/components/ParkingCard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { API_URL, apiFetch, getAccessToken } from "@/lib/api"
import { KARNATAKA_CITIES } from "@/lib/cities"
import { getDefaultBookingDate, getDefaultTimeWindow } from "@/lib/format"
import { PARKING_IMAGES } from "@/lib/parkingImages"
import { isVehicleSize, VEHICLE_SIZE_OPTIONS, vehicleSizeGuidance } from "@/lib/vehicleSizes"
import { cn } from "@/lib/utils"

export default function Search() {
  const navigate = useNavigate()
  const initialParams = new URLSearchParams(window.location.search)
  const requestedLocation = initialParams.get("location")
  const requestedDate = initialParams.get("date")
  const requestedStart = initialParams.get("start")
  const requestedEnd = initialParams.get("end")
  const requestedVehicleSize = initialParams.get("vehicle_size")
  const defaultWindow = getDefaultTimeWindow()

  const [location, setLocation] = useState(
    KARNATAKA_CITIES.includes(requestedLocation)
      ? requestedLocation
      : "Bengaluru"
  )
  const [date, setDate] = useState(requestedDate || getDefaultBookingDate())
  const [startTime, setStartTime] = useState(requestedStart || defaultWindow.startTime)
  const [endTime, setEndTime] = useState(requestedEnd || defaultWindow.endTime)
  const [vehicleSize, setVehicleSize] = useState(
    isVehicleSize(requestedVehicleSize) ? requestedVehicleSize : "sedan"
  )

  const [parkingSpaces, setParkingSpaces] = useState([])
  const [mapHtml, setMapHtml] = useState("")
  const [mapKey, setMapKey] = useState("")
  const [favouriteIds, setFavouriteIds] = useState(new Set())

  const [filterCctv, setFilterCctv] = useState(false)
  const [filterCovered, setFilterCovered] = useState(false)
  const [filterLit, setFilterLit] = useState(false)
  const [filterSavedOnly, setFilterSavedOnly] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const loadFavourites = useCallback(async () => {
    if (!getAccessToken()) return
    try {
      const [favs, profile] = await Promise.all([
        apiFetch("/favourites").catch(() => []),
        apiFetch("/users/me").catch(() => null),
      ])
      setFavouriteIds(new Set(favs.map((f) => f.parking_id)))
      if (!isVehicleSize(requestedVehicleSize) && isVehicleSize(profile?.vehicle_size)) {
        setVehicleSize(profile.vehicle_size)
      }
    } catch {
      // Non-blocking if user isn't logged in or token expired
    }
  }, [requestedVehicleSize])

  async function toggleFavourite(parkingId) {
    if (!getAccessToken()) return
    const currentlyFav = favouriteIds.has(parkingId)
    setFavouriteIds((prev) => {
      const next = new Set(prev)
      if (currentlyFav) next.delete(parkingId)
      else next.add(parkingId)
      return next
    })
    try {
      await apiFetch(`/favourites/${parkingId}`, {
        method: currentlyFav ? "DELETE" : "POST",
      })
    } catch {
      setFavouriteIds((prev) => {
        const next = new Set(prev)
        if (currentlyFav) next.add(parkingId)
        else next.delete(parkingId)
        return next
      })
    }
  }

  async function searchParking() {
    if (!location || !date || !startTime || !endTime) {
      setError("Please complete city, date, start time, and end time.")
      return
    }

    if (endTime <= startTime) {
      setError("End time must be after start time.")
      return
    }

    const token = getAccessToken()
    if (!token) {
      navigate("/", {
        replace: true,
        state: {
          redirectTo: `${window.location.pathname}${window.location.search}`,
          intent: "find",
        },
      })
      return
    }

    try {
      setLoading(true)
      setError("")

      const params = new URLSearchParams({
        location,
        booking_date: date,
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        vehicle_size: vehicleSize,
        limit: "10",
      })
      const query = params.toString()

      const [data, mapResponse] = await Promise.all([
        apiFetch(`/parking/search?${query}`),
        fetch(`${API_URL}/parking/map?${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ])

      if (mapResponse.status === 401) {
        localStorage.removeItem("access_token")
        localStorage.removeItem("user")
        navigate("/", {
          replace: true,
          state: {
            redirectTo: `${window.location.pathname}${window.location.search}`,
            intent: "find",
          },
        })
        return
      }

      if (!mapResponse.ok) {
        throw new Error("Could not load parking map.")
      }

      const renderedMapHtml = await mapResponse.text()
      setParkingSpaces(data)
      setMapHtml(renderedMapHtml)
      setMapKey(query)
    } catch (err) {
      console.error("Parking search error:", err)
      if (err?.status === 401) {
        navigate("/", {
          replace: true,
          state: {
            redirectTo: `${window.location.pathname}${window.location.search}`,
            intent: "find",
          },
        })
        return
      }
      setError(
        err instanceof Error ? err.message : "Could not search for parking."
      )
      setParkingSpaces([])
      setMapHtml("")
      setMapKey("")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFavourites()
  }, [loadFavourites])

  useEffect(() => {
    searchParking()
    const intervalId = window.setInterval(searchParking, 30_000)
    return () => window.clearInterval(intervalId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, date, startTime, endTime, vehicleSize])

  const filteredSpaces = useMemo(() => {
    return parkingSpaces.filter((space) => {
      if (filterCctv && !space.has_cctv) return false
      if (filterCovered && !space.is_covered) return false
      if (filterLit && !space.has_lighting) return false
      if (filterSavedOnly && !favouriteIds.has(space.parking_id)) return false
      return true
    })
  }, [parkingSpaces, filterCctv, filterCovered, filterLit, filterSavedOnly, favouriteIds])

  const hasActiveFilters = filterCctv || filterCovered || filterLit || filterSavedOnly

  return (
    <div className="flex min-h-screen flex-col bg-[#faf8f5]">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#047857]">
              Live House Parking &amp; Map
            </p>
            <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight text-slate-900">
              Find house parking in {location}
            </h1>
          </div>
          <p className="text-xs text-slate-500">
            Ranked by rate, rating, and verified home amenities
          </p>
        </div>

        {/* Search & Amenity Filter Toolbar */}
        <section
          aria-label="Search filters"
          className="mb-6 rounded-2xl border border-[#e6e1d8] bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_0.85fr_0.85fr_1fr_auto]">
            <div className="space-y-1">
              <Label htmlFor="location" className="text-xs font-medium text-slate-600">
                City
              </Label>
              <Select
                id="location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
              >
                {KARNATAKA_CITIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="date" className="text-xs font-medium text-slate-600">
                Date
              </Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>

            <div className="space-y-1">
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

            <div className="space-y-1">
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

            <div className="space-y-1">
              <Label htmlFor="search-vehicle-size" className="text-xs font-medium text-slate-600">
                Vehicle size
              </Label>
              <Select
                id="search-vehicle-size"
                value={vehicleSize}
                onChange={(event) => setVehicleSize(event.target.value)}
              >
                {VEHICLE_SIZE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <p className="text-[10px] leading-4 text-slate-500">
                {vehicleSizeGuidance(vehicleSize)}
              </p>
            </div>

            <div className="flex items-end sm:col-span-2 lg:col-span-1">
              <Button
                onClick={searchParking}
                disabled={loading}
                aria-busy={loading}
                className="w-full gap-1.5 lg:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <SearchIcon className="h-4 w-4" />
                    Search
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters:
            </span>
            <FilterChip
              active={filterCctv}
              onClick={() => setFilterCctv((v) => !v)}
              icon={<Camera className="h-3.5 w-3.5" />}
              label="CCTV"
            />
            <FilterChip
              active={filterCovered}
              onClick={() => setFilterCovered((v) => !v)}
              icon={<Warehouse className="h-3.5 w-3.5" />}
              label="Covered"
            />
            <FilterChip
              active={filterLit}
              onClick={() => setFilterLit((v) => !v)}
              icon={<Lightbulb className="h-3.5 w-3.5" />}
              label="Well-lit"
            />
            {getAccessToken() && (
              <FilterChip
                active={filterSavedOnly}
                onClick={() => setFilterSavedOnly((v) => !v)}
                icon={<Heart className="h-3.5 w-3.5" />}
                label="Saved"
              />
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilterCctv(false)
                  setFilterCovered(false)
                  setFilterLit(false)
                  setFilterSavedOnly(false)
                }}
                className="cursor-pointer px-2 text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Reset
              </button>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading && (
          <div role="status" aria-live="polite" className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <Skeleton className="h-36 w-full rounded-lg" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-9 w-full rounded-lg" />
                </div>
              ))}
            </div>
            <Skeleton className="h-[540px] w-full rounded-xl" />
          </div>
        )}

        {!loading && !error && (
          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            {/* Left: Ranked Parking Cards */}
            <div className="order-2 lg:order-1">
              <div className="mb-3.5 flex items-center justify-between">
                <p className="text-sm font-medium text-slate-700">
                  <span className="font-semibold tabular-nums text-slate-900">
                    {filteredSpaces.length}
                  </span>{" "}
                  available {filteredSpaces.length === 1 ? "space" : "spaces"}
                </p>
                <Badge variant="outline" className="font-mono">
                  {startTime}–{endTime}
                </Badge>
              </div>

              {filteredSpaces.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
                  <p className="text-sm font-semibold text-slate-900">
                    No matching parking spaces found
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Try adjusting your date, time window (08:00–20:00 Mon–Sat), or clearing amenity filters.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {filteredSpaces.map((parking, index) => (
                    <ParkingCard
                      key={parking.parking_id}
                      parking={parking}
                      imageSrc={PARKING_IMAGES[index % PARKING_IMAGES.length]}
                      imageIndex={index % PARKING_IMAGES.length}
                      isFavourite={favouriteIds.has(parking.parking_id)}
                      onToggleFavourite={getAccessToken() ? toggleFavourite : undefined}
                      vehicleSize={vehicleSize}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Right: Sticky Folium Map Container */}
            <div className="order-1 lg:order-2">
              <div className="overflow-hidden rounded-2xl border border-[#e6e1d8] bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)] lg:sticky lg:top-20">
                <div className="flex items-center justify-between border-b border-[#e6e1d8] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-[#047857]" />
                    <div>
                      <h2 className="font-heading text-sm font-semibold text-slate-900">
                        Interactive Map
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Folium OpenStreetMap · {location}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="font-mono">
                    {parkingSpaces.length} pins
                  </Badge>
                </div>

                {mapHtml ? (
                  <iframe
                    key={mapKey}
                    srcDoc={mapHtml}
                    title={`Parking map for ${location}`}
                    loading="lazy"
                    className="h-[380px] w-full border-0 lg:h-[600px]"
                  />
                ) : (
                  <div className="flex h-[380px] items-center justify-center text-sm text-slate-500 lg:h-[600px]">
                    Search to view available slots on the map.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  )
}

function FilterChip({ active, onClick, icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
        active
          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      )}
    >
      {icon}
      {label}
    </button>
  )
}
