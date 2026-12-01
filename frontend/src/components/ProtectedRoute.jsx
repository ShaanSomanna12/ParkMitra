import { Navigate, Outlet, useLocation } from "react-router-dom"

import { getAccessToken } from "@/lib/api"

export default function ProtectedRoute() {
  const location = useLocation()
  const token = getAccessToken()

  if (!token) {
    const redirectTo = `${location.pathname}${location.search}${location.hash}`
    const intent = location.pathname.startsWith("/owner") ? "owner" : "find"

    return (
      <Navigate
        to="/"
        replace
        state={{
          redirectTo,
          intent,
        }}
      />
    )
  }

  return <Outlet />
}
