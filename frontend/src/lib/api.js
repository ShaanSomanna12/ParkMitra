function resolveApiUrl() {
  const configured = import.meta.env.VITE_API_URL?.trim()
  if (configured) return configured.replace(/\/$/, "")
  if (typeof window !== "undefined" && window.location?.hostname) {
    return `http://${window.location.hostname}:8000`
  }
  return "http://127.0.0.1:8000"
}

export const API_URL = resolveApiUrl()

export function getAccessToken() {
  return localStorage.getItem("access_token")
}

export async function apiFetch(path, options = {}) {
  const token = getAccessToken()
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  })

  let data
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (response.status === 401) {
    localStorage.removeItem("access_token")
    localStorage.removeItem("user")
  }

  if (!response.ok) {
    const err = new Error(data?.detail || "Request failed.")
    err.status = response.status
    throw err
  }

  return data
}
