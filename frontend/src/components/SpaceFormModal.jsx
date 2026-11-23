import { useState, useEffect } from "react"
import {
  Loader2,
  X,
  MapPin,
  IndianRupee,
  FileText,
  Lightbulb,
  Cctv,
  Warehouse,
  CircleDot,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

const LOCATIONS = [
  "Bengaluru",
  "Mysuru",
  "Mangaluru",
  "Hassan",
  "Hubballi",
  "Udupi",
  "Belagavi",
  "Shivamogga",
]

const INITIAL_FORM = {
  parking_name: "",
  location: "",
  address: "",
  hourly_rate: "",
  latitude: "",
  longitude: "",
  description: "",
  has_lighting: false,
  has_cctv: false,
  is_covered: false,
  is_open: true,
}

export default function SpaceFormModal({ space, onClose, onSaved }) {
  const isEditing = space !== null && space !== undefined

  const [form, setForm] = useState(() => {
    if (isEditing) {
      return {
        parking_name: space.parking_name || "",
        location: space.location || "",
        address: space.address || "",
        hourly_rate: space.hourly_rate ?? "",
        latitude: space.latitude ?? "",
        longitude: space.longitude ?? "",
        description: space.description || "",
        has_lighting: !!space.has_lighting,
        has_cctv: !!space.has_cctv,
        is_covered: !!space.is_covered,
        is_open: space.is_open !== undefined ? !!space.is_open : true,
      }
    }
    return { ...INITIAL_FORM }
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function toggleField(field) {
    setForm((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError("")

    const token = localStorage.getItem("access_token")
    const url = isEditing
      ? `${API_URL}/parking/${space.parking_id}`
      : `${API_URL}/parking`
    const method = isEditing ? "PUT" : "POST"

    const payload = {
      ...form,
      hourly_rate: parseFloat(form.hourly_rate),
      latitude: parseFloat(form.latitude),
      longitude: parseFloat(form.longitude),
    }

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }

      if (!response.ok) {
        throw new Error(
          data?.detail || `Failed to ${isEditing ? "update" : "create"} parking space.`
        )
      }

      onSaved()
      onClose()
    } catch (err) {
      console.error("SpaceFormModal error:", err)
      setError(
        err instanceof Error
          ? err.message
          : `Failed to ${isEditing ? "update" : "create"} parking space.`
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit parking space" : "Add parking space"}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal card */}
      <Card className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 bg-white shadow-2xl">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xl font-bold text-slate-900">
            {isEditing ? "Edit Parking Space" : "Add Parking Space"}
          </CardTitle>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-9 w-9 rounded-xl text-slate-500 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </Button>
        </CardHeader>

        <Separator />

        <CardContent className="pt-6">
          <form
            onSubmit={handleSubmit}
            className="space-y-6"
            aria-busy={loading}
          >
            {/* ── Basic Info ── */}
            <div className="space-y-4">
              {/* Parking Name */}
              <div className="space-y-2">
                <Label
                  htmlFor="parking_name"
                  className="text-sm font-semibold text-slate-700"
                >
                  Parking Name
                </Label>
                <Input
                  id="parking_name"
                  type="text"
                  value={form.parking_name}
                  onChange={(e) => updateField("parking_name", e.target.value)}
                  placeholder="e.g. MG Road Parking Lot"
                  required
                  minLength={2}
                  maxLength={120}
                  className="h-[52px] rounded-xl border-slate-200 bg-slate-50 text-base text-slate-900 shadow-none focus-visible:ring-emerald-500"
                />
              </div>

              {/* Location */}
              <div className="space-y-2">
                <Label
                  htmlFor="location"
                  className="text-sm font-semibold text-slate-700"
                >
                  Location
                </Label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500 pointer-events-none" />
                  <select
                    id="location"
                    value={form.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    required
                    className="h-[52px] w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-12 pr-4 text-base text-slate-900 shadow-none outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="" disabled>
                      Select a city
                    </option>
                    {LOCATIONS.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Address */}
              <div className="space-y-2">
                <Label
                  htmlFor="address"
                  className="text-sm font-semibold text-slate-700"
                >
                  Address
                </Label>
                <Input
                  id="address"
                  type="text"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Full street address"
                  required
                  minLength={5}
                  maxLength={250}
                  className="h-[52px] rounded-xl border-slate-200 bg-slate-50 text-base text-slate-900 shadow-none focus-visible:ring-emerald-500"
                />
              </div>

              {/* Hourly Rate */}
              <div className="space-y-2">
                <Label
                  htmlFor="hourly_rate"
                  className="text-sm font-semibold text-slate-700"
                >
                  Hourly Rate
                </Label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                    ₹
                  </span>
                  <Input
                    id="hourly_rate"
                    type="number"
                    value={form.hourly_rate}
                    onChange={(e) => updateField("hourly_rate", e.target.value)}
                    placeholder="50.00"
                    required
                    min={1}
                    step={0.5}
                    className="h-[52px] rounded-xl border-slate-200 bg-slate-50 pl-10 text-base text-slate-900 shadow-none focus-visible:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Lat / Lng — two-column */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="latitude"
                    className="text-sm font-semibold text-slate-700"
                  >
                    Latitude
                  </Label>
                  <Input
                    id="latitude"
                    type="number"
                    value={form.latitude}
                    onChange={(e) => updateField("latitude", e.target.value)}
                    placeholder="12.9716"
                    required
                    step="any"
                    className="h-[52px] rounded-xl border-slate-200 bg-slate-50 text-base text-slate-900 shadow-none focus-visible:ring-emerald-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="longitude"
                    className="text-sm font-semibold text-slate-700"
                  >
                    Longitude
                  </Label>
                  <Input
                    id="longitude"
                    type="number"
                    value={form.longitude}
                    onChange={(e) => updateField("longitude", e.target.value)}
                    placeholder="77.5946"
                    required
                    step="any"
                    className="h-[52px] rounded-xl border-slate-200 bg-slate-50 text-base text-slate-900 shadow-none focus-visible:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label
                  htmlFor="description"
                  className="text-sm font-semibold text-slate-700"
                >
                  Description{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </Label>
                <textarea
                  id="description"
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Any extra details drivers should know..."
                  maxLength={2000}
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 shadow-none outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>
            </div>

            <Separator />

            {/* ── Amenities / Flags — two-column checkboxes ── */}
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                Amenities &amp; Status
              </p>

              <div className="grid grid-cols-2 gap-3">
                <CheckboxCard
                  id="has_lighting"
                  checked={form.has_lighting}
                  onChange={() => toggleField("has_lighting")}
                  icon={<Lightbulb className="h-5 w-5 text-amber-500" />}
                  label="Lighting"
                />

                <CheckboxCard
                  id="has_cctv"
                  checked={form.has_cctv}
                  onChange={() => toggleField("has_cctv")}
                  icon={<Cctv className="h-5 w-5 text-blue-500" />}
                  label="CCTV"
                />

                <CheckboxCard
                  id="is_covered"
                  checked={form.is_covered}
                  onChange={() => toggleField("is_covered")}
                  icon={<Warehouse className="h-5 w-5 text-slate-500" />}
                  label="Covered"
                />

                <CheckboxCard
                  id="is_open"
                  checked={form.is_open}
                  onChange={() => toggleField("is_open")}
                  icon={<CircleDot className="h-5 w-5 text-emerald-500" />}
                  label="Open for bookings"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
                className="h-12 rounded-2xl border-slate-300 px-6 font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={loading}
                className="h-12 rounded-2xl bg-emerald-700 px-8 font-bold hover:bg-emerald-800"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    {isEditing ? "Saving..." : "Creating..."}
                  </>
                ) : isEditing ? (
                  "Save Changes"
                ) : (
                  "Add Space"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function CheckboxCard({ id, checked, onChange, icon, label }) {
  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${
        checked
          ? "border-emerald-500 bg-emerald-50"
          : "border-slate-200 bg-slate-50 hover:bg-slate-100"
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
      />
      {icon}
      <span className="text-sm font-medium text-slate-700">{label}</span>
    </label>
  )
}
