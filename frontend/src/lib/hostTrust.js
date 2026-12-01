export const PROPERTY_TYPE_OPTIONS = [
  { value: "independent_house", label: "Independent House" },
  { value: "gated_compound", label: "Gated Compound" },
  { value: "villa", label: "Residential Villa" },
  { value: "apartment_stilt", label: "Apartment Stilt Bay" },
  { value: "commercial_driveway", label: "Verified Driveway" },
]

export const OWNERSHIP_STATUS_OPTIONS = [
  { value: "homeowner", label: "Property Homeowner" },
  { value: "authorized_tenant", label: "Authorized Resident" },
  { value: "society_approved", label: "RWA / Society Approved" },
]

export const GOV_ID_OPTIONS = [
  { value: "aadhaar", label: "Aadhaar Card" },
  { value: "pan", label: "PAN Card" },
  { value: "driving_licence", label: "Driving Licence" },
  { value: "voter_id", label: "Voter ID" },
]

export const RESPONSE_TIME_OPTIONS = [
  "Within 15 mins",
  "Within 30 mins",
  "Within 1 hr",
]

export const SAFETY_COMMITMENTS = [
  {
    key: "no_key_handover",
    title: "Keep Your Car Keys",
    description: "Self-park driveway — drivers never surrender vehicle keys.",
  },
  {
    key: "is_resident_onsite",
    title: "Resident Family On-Site",
    description: "Homeowner or family member stays at the property during bookings.",
  },
  {
    key: "has_gated_entry",
    title: "Lockable Gate / Compound",
    description: "Physical boundary wall and gate secured between arrivals.",
  },
  {
    key: "provides_qr_gate_check",
    title: "QR + Number Plate Gate Check",
    description: "Entry verified with ParkMitra QR pass & ANPR camera check.",
  },
  {
    key: "women_safe_well_lit",
    title: "Well-Lit & Women-Safe Arrival",
    description: "Illuminated residential access road with clear entry visibility.",
  },
  {
    key: "cctv_recording_available",
    title: "CCTV Footage Retained",
    description: "Gate camera records driveway activity for added accountability.",
  },
]

export function getOptionLabel(options, value, fallback = "Verified Host") {
  return options.find((item) => item.value === value)?.label || fallback
}

export function getActiveSafetyCommitments(owner) {
  if (!owner) return []
  return SAFETY_COMMITMENTS.filter((item) => Boolean(owner[item.key]))
}

export function maskPhoneNumber(value) {
  if (!value) return null
  const digits = String(value).replace(/\D/g, "")
  if (digits.length < 4) return null
  return `••••••${digits.slice(-4)}`
}
