import { createClient } from "@supabase/supabase-js"
import { API_URL } from "@/lib/api"

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  ?.trim()
  .replace(/\/rest\/v1\/?$/, "")
  .replace(/\/$/, "")
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.local, then restart Vite."
    )
  }

  return supabase
}

export async function fetchCurrentProfile(accessToken) {
  const response = await fetch(`${API_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  let data
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    throw new Error(
      data?.detail || "Could not load your ParkMitra account."
    )
  }

  return data
}

export function saveCurrentProfile(accessToken, profile) {
  localStorage.setItem("access_token", accessToken)
  localStorage.setItem("user", JSON.stringify(profile))
}
