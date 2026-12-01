import { useState, useEffect } from "react"
import {
  Cctv,
  CircleDot,
  Lightbulb,
  Loader2,
  Warehouse,
  X,
} from "lucide-react"

import LocationPicker from "@/components/LocationPicker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { apiFetch } from "@/lib/api"
import { KARNATAKA_CITIES } from "@/lib/cities"
import { VEHICLE_SIZE_OPTIONS, vehicleSizeGuidance } from "@/lib/vehicleSizes"

const INITIAL_FORM = {
  parking_name: "",
  location: "Mysuru",
  address: "",
  hourly_rate: "",
  latitude: "",
  longitude: "",
  description: "",
  has_lighting: false,
  has_cctv: false,
  is_covered: false,
  is_open: true,
  max_vehicle_size: "sedan",
  driveway_length_ft: "",
  driveway_width_ft: "",
}

export default function SpaceFormModal({ space, onClose, onSaved }) {
  const isEditing = space !== null && space !== undefined

  const [form, setForm] = useState(() => {
    if (isEditing) {
      return {
        parking_name: space.parking_name || "",
        location: KARNATAKA_CITIES.includes(space.location)
          ? space.location
          : "Mysuru",
        address: space.address || "",
        hourly_rate: space.hourly_rate ?? "",
        latitude: space.latitude ?? "",
        longitude: space.longitude ?? "",
        description: space.description || "",
        has_lighting: !!space.has_lighting,
        has_cctv: !!space.has_cctv,
        is_covered: !!space.is_covered,
        is_open: space.is_open !== undefined ? !!space.is_open : true,
        max_vehicle_size: space.max_vehicle_size || "sedan",
        driveway_length_ft: space.driveway_length_ft ?? "",
        driveway_width_ft: space.driveway_width_ft ?? "",
      }
    }
    return { ...INITIAL_FORM }
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [locationError, setLocationError] = useState("")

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
    setError("")
    setLocationError("")

    const latitude = Number(form.latitude)
    const longitude = Number(form.longitude)
    if (
      form.latitude === "" ||
      form.longitude === "" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setLocationError("Choose a valid location on the map before saving.")
      return
    }

    if (form.address.trim().length < 5) {
      setError("Select a pin with an address or enter a full street address.")
      return
    }

    setLoading(true)

    const path = isEditing ? `/parking/${space.parking_id}` : "/parking"
    const method = isEditing ? "PUT" : "POST"

    const payload = {
      ...form,
      hourly_rate: parseFloat(form.hourly_rate),
      latitude,
      longitude,
      driveway_length_ft:
        form.driveway_length_ft === "" ? null : Number(form.driveway_length_ft),
      driveway_width_ft:
        form.driveway_width_ft === "" ? null : Number(form.driveway_width_ft),
    }

    try {
      await apiFetch(path, {
        method,
        body: JSON.stringify(payload),
      })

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
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <Card className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto shadow-2xl">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-lg">
              {isEditing ? "Edit parking space" : "Add parking space"}
            </CardTitle>
            <p className="mt-0.5 text-xs text-slate-500">
              Configure coordinates, hourly rate, and verified amenities.
            </p>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </Button>
        </CardHeader>

        <Separator />

        <CardContent className="pt-5">
          <form onSubmit={handleSubmit} className="space-y-5" aria-busy={loading}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="parking_name" className="text-xs font-medium text-slate-700">
                  Space name
                </Label>
                <Input
                  id="parking_name"
                  type="text"
                  value={form.parking_name}
                  onChange={(e) => updateField("parking_name", e.target.value)}
                  placeholder="e.g. Indiranagar House Carport"
                  required
                  minLength={2}
                  maxLength={120}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="location" className="text-xs font-medium text-slate-700">
                  City
                </Label>
                <Select
                  id="location"
                  value={form.location}
                  onChange={(e) => updateField("location", e.target.value)}
                  required
                >
                  {KARNATAKA_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hourly_rate" className="text-xs font-medium text-slate-700">
                  Hourly rate (INR)
                </Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-slate-500">
                    ₹
                  </span>
                  <Input
                    id="hourly_rate"
                    type="number"
                    value={form.hourly_rate}
                    onChange={(e) => updateField("hourly_rate", e.target.value)}
                    placeholder="45.00"
                    required
                    min={1}
                    step={0.5}
                    className="pl-7 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="max_vehicle_size" className="text-xs font-medium text-slate-700">
                  Largest vehicle this space safely fits
                </Label>
                <Select
                  id="max_vehicle_size"
                  value={form.max_vehicle_size}
                  onChange={(e) => updateField("max_vehicle_size", e.target.value)}
                  required
                >
                  {VEHICLE_SIZE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <p className="text-[11px] text-slate-500">
                  {vehicleSizeGuidance(form.max_vehicle_size)}. Larger categories include smaller ones; consider gate clearance and turning space.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="driveway_length_ft" className="text-xs font-medium text-slate-700">
                  Driveway length (ft, optional)
                </Label>
                <Input
                  id="driveway_length_ft"
                  type="number"
                  value={form.driveway_length_ft}
                  onChange={(e) => updateField("driveway_length_ft", e.target.value)}
                  min="0.1"
                  step="0.1"
                  placeholder="e.g. 16"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="driveway_width_ft" className="text-xs font-medium text-slate-700">
                  Driveway width (ft, optional)
                </Label>
                <Input
                  id="driveway_width_ft"
                  type="number"
                  value={form.driveway_width_ft}
                  onChange={(e) => updateField("driveway_width_ft", e.target.value)}
                  min="0.1"
                  step="0.1"
                  placeholder="e.g. 8"
                />
              </div>
            </div>

            <LocationPicker
              value={{
                latitude: form.latitude,
                longitude: form.longitude,
                address: form.address,
              }}
              selectedCity={form.location}
              error={locationError}
              onChange={(value) => {
                setLocationError("")
                setForm((prev) => ({
                  ...prev,
                  latitude: value.latitude,
                  longitude: value.longitude,
                  address: value.address,
                }))
              }}
            />

            <div className="space-y-1.5">
              <Label htmlFor="address" className="text-xs font-medium text-slate-700">
                Street address
              </Label>
              <Input
                id="address"
                type="text"
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                placeholder="e.g. 100 Feet Rd, Indiranagar"
                required
                minLength={5}
                maxLength={250}
              />
              <p className="text-[11px] text-slate-500">
                Auto-filled from the map pin when available; edit manually if needed.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs font-medium text-slate-700">
                Access instructions <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <textarea
                id="description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Homeowner gate instructions, compound height clearance, or nearest cross road..."
                maxLength={2000}
                rows={3}
                className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-600/15"
              />
            </div>

            <Separator />

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Amenities &amp; availability
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <CheckboxCard
                  id="has_lighting"
                  checked={form.has_lighting}
                  onChange={() => toggleField("has_lighting")}
                  icon={<Lightbulb className="h-4 w-4 text-amber-500" />}
                  label="Well-lit"
                />
                <CheckboxCard
                  id="has_cctv"
                  checked={form.has_cctv}
                  onChange={() => toggleField("has_cctv")}
                  icon={<Cctv className="h-4 w-4 text-sky-600" />}
                  label="CCTV"
                />
                <CheckboxCard
                  id="is_covered"
                  checked={form.is_covered}
                  onChange={() => toggleField("is_covered")}
                  icon={<Warehouse className="h-4 w-4 text-slate-600" />}
                  label="Covered"
                />
                <CheckboxCard
                  id="is_open"
                  checked={form.is_open}
                  onChange={() => toggleField("is_open")}
                  icon={<CircleDot className="h-4 w-4 text-emerald-600" />}
                  label="Open for bookings"
                />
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

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isEditing ? "Saving..." : "Creating..."}
                  </>
                ) : isEditing ? (
                  "Save changes"
                ) : (
                  "Create space"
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
      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
        checked
          ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
      />
      {icon}
      <span>{label}</span>
    </label>
  )
}
