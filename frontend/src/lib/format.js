export function formatCurrency(amount) {
  const num = Number(amount ?? 0)
  if (!Number.isFinite(num)) return "₹0.00"
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)
}

export function formatDate(value, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "—"
  const parsed = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return new Intl.DateTimeFormat("en-IN", options).format(parsed)
}

export function formatTime(value) {
  if (!value) return "—"
  const [hours, minutes] = String(value).split(":")
  const date = new Date()
  date.setHours(Number(hours) || 0, Number(minutes) || 0, 0, 0)
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

export function formatStatus(status) {
  const labels = {
    pending: "Pending payment",
    confirmed: "Confirmed",
    checked_in: "Checked in",
    checked_out: "Checked out",
    completed: "Completed",
    cancelled: "Cancelled",
  }
  return labels[status] || status
}

export function statusBadgeVariant(status) {
  switch (status) {
    case "confirmed":
      return "default"
    case "checked_in":
      return "info"
    case "pending":
      return "warning"
    case "cancelled":
      return "destructive"
    default:
      return "secondary"
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem("user")
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function getDefaultBookingDate() {
  const now = new Date()
  if (now.getDay() === 0) {
    now.setDate(now.getDate() + 1)
  }
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function getDefaultTimeWindow() {
  const now = new Date()
  const hour = now.getHours()
  if (now.getDay() !== 0 && hour >= 8 && hour <= 18) {
    const startH = String(hour).padStart(2, "0")
    const endH = String(Math.min(hour + 2, 20)).padStart(2, "0")
    return { startTime: `${startH}:00`, endTime: `${endH}:00` }
  }
  return { startTime: "10:00", endTime: "12:00" }
}

export function getInitials(nameOrEmail) {
  if (!nameOrEmail) return "PM"
  const cleaned = String(nameOrEmail).trim()
  const parts = cleaned.split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return cleaned.slice(0, 2).toUpperCase()
}
