export const VEHICLE_SIZE_OPTIONS = [
  {
    value: "two_wheeler",
    label: "Two-Wheeler",
    guidance: "Bikes and scooters; narrow gate clearance",
  },
  {
    value: "hatchback",
    label: "Hatchback / Compact",
    guidance: "Under 4.0 m; Swift, i20, Tiago",
  },
  {
    value: "sedan",
    label: "Sedan / Compact SUV",
    guidance: "4.0–4.5 m; City, Dzire, Nexon",
  },
  {
    value: "suv",
    label: "Full-Size SUV / MUV",
    guidance: "Over 4.5 m; Creta, XUV700, Innova",
  },
]

const VEHICLE_SIZE_RANK = Object.fromEntries(
  VEHICLE_SIZE_OPTIONS.map(({ value }, index) => [value, index])
)

export function isVehicleSize(value) {
  return Object.prototype.hasOwnProperty.call(VEHICLE_SIZE_RANK, value)
}

export function vehicleSizeLabel(value) {
  return (
    VEHICLE_SIZE_OPTIONS.find((option) => option.value === value)?.label ||
    "Sedan / Compact SUV"
  )
}

export function vehicleSizeGuidance(value) {
  return (
    VEHICLE_SIZE_OPTIONS.find((option) => option.value === value)?.guidance ||
    VEHICLE_SIZE_OPTIONS[2].guidance
  )
}

export function vehicleFits(vehicleSize, maxVehicleSize) {
  const vehicleRank = VEHICLE_SIZE_RANK[vehicleSize]
  const capacityRank = VEHICLE_SIZE_RANK[maxVehicleSize]
  return (
    vehicleRank !== undefined &&
    capacityRank !== undefined &&
    vehicleRank <= capacityRank
  )
}
