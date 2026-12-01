import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import {
  LocateFixed,
  Loader2,
  MapPin,
  MoveDown,
  MoveLeft,
  MoveRight,
  MoveUp,
  Search,
  X,
} from "lucide-react"

import { KARNATAKA_CITY_CONFIG } from "@/lib/cities"

import "leaflet/dist/leaflet.css"

const NOMINATIM_URL = "https://nominatim.openstreetmap.org"
const NOMINATIM_INTERVAL_MS = 1100
const GEOCODING_TIMEOUT_MS = 12000

let lastNominatimRequestAt = 0

const pinIcon = L.divIcon({
  className: "location-pin-icon",
  html: "<span></span>",
  iconSize: [32, 42],
  iconAnchor: [16, 42],
})

function coordinatesFromValue(value) {
  if (value.latitude === "" || value.latitude == null ||
      value.longitude === "" || value.longitude == null) {
    return null
  }

  const latitude = Number(value.latitude)
  const longitude = Number(value.longitude)
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null
  }

  return { latitude, longitude }
}

async function fetchNominatim(url, controller) {
  const waitMs = Math.max(
    0,
    NOMINATIM_INTERVAL_MS - (Date.now() - lastNominatimRequestAt)
  )

  if (waitMs > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, waitMs))
  }
  if (controller.signal.aborted) {
    throw new DOMException("Request aborted", "AbortError")
  }

  lastNominatimRequestAt = Date.now()
  const timeoutId = window.setTimeout(
    () => {
      controller.timedOut = true
      controller.abort()
    },
    GEOCODING_TIMEOUT_MS
  )

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
    if (!response.ok) {
      throw new Error(
        response.status === 429
          ? "Location service is busy. Please wait a moment and try again."
          : "Location service is unavailable. Please try again."
      )
    }
    return response.json()
  } catch (requestError) {
    if (controller.timedOut) {
      throw new Error(
        "Location lookup timed out. Check your connection and retry.",
        { cause: requestError }
      )
    }
    throw requestError
  } finally {
    window.clearTimeout(timeoutId)
  }
}

function formatAddress(result) {
  const address = result?.address || {}
  const parts = [
    address.house_number,
    address.road,
    address.neighbourhood || address.suburb,
    address.city || address.town || address.village,
    address.state,
    address.postcode,
  ].filter(Boolean)
  const formatted = [...new Set(parts)].join(", ") || result?.display_name || ""
  return formatted.length > 250
    ? `${formatted.slice(0, 247).trimEnd()}...`
    : formatted.trim()
}

export default function LocationPicker({
  value,
  onChange,
  selectedCity,
  error = "",
}) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState("")
  const [reverseGeocoding, setReverseGeocoding] = useState(false)
  const [reverseError, setReverseError] = useState("")
  const [locationError, setLocationError] = useState("")
  const [mapError, setMapError] = useState("")
  const [mapTarget, setMapTarget] = useState(null)
  const city = selectedCity || "Mysuru"
  const requestController = useRef(null)
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const onSelectRef = useRef(null)
  const previousCityRef = useRef(city)
  const coordinates = coordinatesFromValue(value)
  const defaultCenter = KARNATAKA_CITY_CONFIG[city] || KARNATAKA_CITY_CONFIG.Mysuru
  const hasSavedCoordinates =
    value.latitude !== "" && value.latitude != null ||
    value.longitude !== "" && value.longitude != null
  const initialCenter = coordinates
    ? [coordinates.latitude, coordinates.longitude]
    : [defaultCenter.lat, defaultCenter.lng]
  const initialMapViewRef = useRef({
    center: initialCenter,
    zoom: coordinates ? 16 : defaultCenter.zoom,
  })

  useEffect(
    () => () => requestController.current?.abort(),
    []
  )

  function updatePin(latitude, longitude, address = "") {
    requestController.current?.abort()
    requestController.current = null
    setSearching(false)
    setReverseGeocoding(false)
    setLocationError("")
    setReverseError("")
    setSearchError("")
    setResults([])
    onChange({ latitude, longitude, address })
  }

  async function selectPosition(position) {
    const latitude = Number(position.lat)
    const longitude = Number(position.lng)
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setReverseError("That map position is invalid. Choose another point.")
      return
    }

    updatePin(latitude, longitude)
    setReverseGeocoding(true)
    const controller = new AbortController()
    requestController.current = controller

    try {
      const params = new URLSearchParams({
        lat: String(latitude),
        lon: String(longitude),
        format: "jsonv2",
        addressdetails: "1",
      })
      const result = await fetchNominatim(
        `${NOMINATIM_URL}/reverse?${params}`,
        controller
      )
      if (controller.signal.aborted) return

      const address = formatAddress(result)
      if (!address) {
        setReverseError(
          "Pin placed, but no address was found. Enter the address below."
        )
        return
      }

      onChange({ latitude, longitude, address })
    } catch (requestError) {
      if (controller.signal.aborted && !controller.timedOut) return
      setReverseError(
        requestError instanceof Error
          ? `${requestError.message} You can enter the address below.`
          : "Could not look up this address. You can enter it below."
      )
    } finally {
      if (requestController.current === controller) {
        requestController.current = null
        setSearching(false)
        setReverseGeocoding(false)
      }
    }
  }

  async function searchPlaces() {
    const searchTerm = query.trim()
    if (!searchTerm) {
      setSearchError("Enter an address or place name to search.")
      setResults([])
      return
    }

    requestController.current?.abort()
    const controller = new AbortController()
    requestController.current = controller
    setSearching(true)
    setSearchError("")
    setResults([])

    try {
      const params = new URLSearchParams({
        q: searchTerm,
        countrycodes: "in",
        format: "jsonv2",
        addressdetails: "1",
        limit: "5",
      })
      const places = await fetchNominatim(
        `${NOMINATIM_URL}/search?${params}`,
        controller
      )
      if (controller.signal.aborted) return
      setResults(Array.isArray(places) ? places : [])
      if (!places?.length) {
        setSearchError("No matching places found. Try a nearby landmark.")
      }
    } catch (requestError) {
      if (controller.signal.aborted && !controller.timedOut) return
      setSearchError(
        requestError instanceof Error
          ? requestError.message
          : "Could not search for this place. Check your connection and retry."
      )
    } finally {
      if (requestController.current === controller) {
        requestController.current = null
        setSearching(false)
      }
    }
  }

  function chooseSearchResult(place) {
    const latitude = Number(place.lat)
    const longitude = Number(place.lon)
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setSearchError("The search result had invalid coordinates. Try another.")
      return
    }

    updatePin(latitude, longitude, formatAddress(place))
    setMapTarget({ latitude, longitude, zoom: 16 })
  }

  function useCurrentLocation() {
    setLocationError("")
    if (!navigator.geolocation) {
      setLocationError("Your browser does not support location access.")
      return
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        void selectPosition({
          lat: coords.latitude,
          lng: coords.longitude,
        })
      },
      (geolocationError) => {
        setLocationError(
          geolocationError.code === geolocationError.PERMISSION_DENIED
            ? "Location permission was denied. Search for a place or click the map instead."
            : "Could not get your location. Search for a place or click the map instead."
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  function nudgePin(latitudeOffset, longitudeOffset) {
    if (!coordinates) return
    const longitudeScale = Math.max(
      Math.cos((coordinates.latitude * Math.PI) / 180),
      0.01
    )
    void selectPosition({
      lat: coordinates.latitude + latitudeOffset * 0.0001,
      lng: coordinates.longitude + (longitudeOffset * 0.0001) / longitudeScale,
    })
  }

  function clearPin() {
    requestController.current?.abort()
    requestController.current = null
    setReverseGeocoding(false)
    setReverseError("")
    setSearchError("")
    setResults([])
    setLocationError("")
    onChange({ latitude: "", longitude: "", address: "" })
  }

  useEffect(() => {
    onSelectRef.current = selectPosition
  })

  useEffect(() => {
    const map = L.map(mapContainerRef.current, {
      keyboard: true,
      scrollWheelZoom: true,
    })
    const { center, zoom } = initialMapViewRef.current
    map.setView(center, zoom)

    const tiles = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }
    )
    tiles.on("tileerror", () => {
      setMapError(
        "Map tiles could not be loaded. Check your connection; place search may still work."
      )
    })
    tiles.on("load", () => setMapError(""))
    tiles.addTo(map)
    map.on("click", (event) => onSelectRef.current?.(event.latlng))
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!mapRef.current || previousCityRef.current === city) return
    previousCityRef.current = city
    const center = KARNATAKA_CITY_CONFIG[city] || KARNATAKA_CITY_CONFIG.Mysuru
    mapRef.current.flyTo([center.lat, center.lng], center.zoom)
  }, [city])

  useEffect(() => {
    if (mapTarget && mapRef.current) {
      mapRef.current.flyTo(
        [mapTarget.latitude, mapTarget.longitude],
        mapTarget.zoom
      )
    }
  }, [mapTarget])

  const latitude = coordinates?.latitude ?? null
  const longitude = coordinates?.longitude ?? null
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (latitude === null || longitude === null) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current)
        markerRef.current = null
      }
      return
    }

    if (!markerRef.current) {
      markerRef.current = L.marker([latitude, longitude], {
        alt: "Selected parking location",
        draggable: true,
        icon: pinIcon,
        keyboard: true,
        title: "Selected parking location. Drag to move.",
      })
        .on("dragend", (event) =>
          onSelectRef.current?.(event.target.getLatLng())
        )
        .addTo(map)
    } else {
      markerRef.current.setLatLng([latitude, longitude])
    }
  }, [latitude, longitude])

  return (
    <section className="space-y-3" aria-labelledby="location-picker-label">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            id="location-picker-label"
            className="text-sm font-semibold text-slate-700"
          >
            Pin the parking location
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Search for a place or click the map. Drag the pin to fine-tune it.
          </p>
        </div>
        <button
          type="button"
          onClick={useCurrentLocation}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          Use my location
        </button>
      </div>

      <div role="search" className="flex gap-2">
        <label className="sr-only" htmlFor="location-search">
          Search address or place name
        </label>
        <input
          id="location-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              void searchPlaces()
            }
          }}
          placeholder={`Search an address or place in ${city}`}
          className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:border-emerald-600 focus-visible:ring-3 focus-visible:ring-emerald-600/15"
        />
        <button
          type="button"
          onClick={() => void searchPlaces()}
          disabled={searching}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-70"
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          Search
        </button>
      </div>

      {searchError && (
        <p role="status" className="text-sm text-amber-800">
          {searchError}
        </p>
      )}

      {results.length > 0 && (
        <ul
          aria-label="Location search results"
          className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2"
        >
          {results.map((place) => (
            <li key={place.place_id}>
              <button
                type="button"
                onClick={() => chooseSearchResult(place)}
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {place.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div
          ref={mapContainerRef}
          role="region"
          aria-label="Interactive map to select a parking location"
          className="h-72 w-full sm:h-80"
        />
      </div>
      {mapError && (
        <p role="status" className="text-sm text-amber-800">
          {mapError}
        </p>
      )}

      {coordinates ? (
        <div className="space-y-2 rounded-xl bg-slate-50 p-3">
          <div className="flex items-start gap-2 text-sm text-slate-700">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p aria-live="polite">
              {reverseGeocoding
                ? "Looking up the address for this pin..."
                : value.address || "Pin selected. Enter the street address below."}
            </p>
          </div>
          {reverseError && (
            <p role="status" className="text-sm text-amber-800">
              {reverseError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <span className="mr-1 text-xs font-medium text-slate-500">
                Fine-tune:
              </span>
              <button
                type="button"
                onClick={() => nudgePin(-1, 0)}
                aria-label="Move pin north"
                title="Move pin north"
                className="rounded-md p-2 text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <MoveUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => nudgePin(0, -1)}
                aria-label="Move pin west"
                title="Move pin west"
                className="rounded-md p-2 text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <MoveLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => nudgePin(0, 1)}
                aria-label="Move pin east"
                title="Move pin east"
                className="rounded-md p-2 text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <MoveRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => nudgePin(1, 0)}
                aria-label="Move pin south"
                title="Move pin south"
                className="rounded-md p-2 text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <MoveDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={clearPin}
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm font-medium text-red-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Clear pin
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          {hasSavedCoordinates
            ? "Saved coordinates are invalid. Select a new location on the map."
            : "No pin selected yet. Search for a place or click the map to add one."}
        </p>
      )}

      {locationError && (
        <p role="status" className="text-sm text-amber-800">
          {locationError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <p className="text-xs text-slate-500">
        Map data &copy; OpenStreetMap contributors. Place search and address
        lookup by Nominatim.
      </p>
    </section>
  )
}
