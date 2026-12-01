const REDIRECT_STORAGE_KEY = "parkmitra_post_login_redirect"
const AUTH_ROLE_STORAGE_KEY = "parkmitra_requested_auth_role"

export function isValidRedirectPath(path) {
  if (typeof path !== "string") return false
  if (!path.startsWith("/") || path.startsWith("//")) return false
  return (
    path !== "/" &&
    !path.startsWith("/login") &&
    !path.startsWith("/register")
  )
}

export function savePendingRedirect(path) {
  if (isValidRedirectPath(path)) {
    sessionStorage.setItem(REDIRECT_STORAGE_KEY, path)
  } else {
    sessionStorage.removeItem(REDIRECT_STORAGE_KEY)
  }
}

export function consumePendingRedirect() {
  const stored = sessionStorage.getItem(REDIRECT_STORAGE_KEY)
  sessionStorage.removeItem(REDIRECT_STORAGE_KEY)
  return isValidRedirectPath(stored) ? stored : null
}

export function clearPendingRedirect() {
  sessionStorage.removeItem(REDIRECT_STORAGE_KEY)
  sessionStorage.removeItem(AUTH_ROLE_STORAGE_KEY)
}

export function saveRequestedAuthRole(role) {
  if (role === "owner" || role === "user") {
    sessionStorage.setItem(AUTH_ROLE_STORAGE_KEY, role)
  } else {
    sessionStorage.removeItem(AUTH_ROLE_STORAGE_KEY)
  }
}

export function consumeRequestedAuthRole() {
  const stored = sessionStorage.getItem(AUTH_ROLE_STORAGE_KEY)
  sessionStorage.removeItem(AUTH_ROLE_STORAGE_KEY)
  return stored === "owner" || stored === "user" ? stored : null
}

export function getAuthNoticeForIntent(intent) {
  if (intent === "owner") {
    return "Sign in is required to list and manage parking spaces."
  }
  if (intent === "find") {
    return "Sign in is required to search, view maps, and book parking."
  }
  return "Please sign in to access ParkMitra."
}

export function resolvePostLoginRoute({
  requestedMode,
  profileRole,
  candidateRedirect,
}) {
  if (requestedMode === "owner") {
    return isValidRedirectPath(candidateRedirect) &&
      candidateRedirect.startsWith("/owner")
      ? candidateRedirect
      : "/owner"
  }

  if (requestedMode === "user") {
    return isValidRedirectPath(candidateRedirect) &&
      !candidateRedirect.startsWith("/owner")
      ? candidateRedirect
      : "/home"
  }

  if (isValidRedirectPath(candidateRedirect)) {
    return candidateRedirect
  }

  return profileRole === "owner" ? "/owner" : "/home"
}
