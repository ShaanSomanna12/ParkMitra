import { StrictMode } from "react"
import { useEffect } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"

import "./index.css"
import App from "./App.jsx"
import { supabase } from "./lib/supabase.js"

function SessionTokenSync({ children }) {
  useEffect(() => {
    if (!supabase) {
      return
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        localStorage.setItem("access_token", session.access_token)
      } else {
        localStorage.removeItem("access_token")
        localStorage.removeItem("user")
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return children
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <SessionTokenSync>
        <App />
      </SessionTokenSync>
    </BrowserRouter>
  </StrictMode>
)
