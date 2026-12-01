import { Link, useLocation } from "react-router-dom"

import BrandLogo from "@/components/BrandLogo"

export default function AppFooter() {
  const location = useLocation()
  const isHostMode = location.pathname.startsWith("/owner")

  const links = isHostMode
    ? [
        { label: "Overview", to: "/owner" },
        { label: "My Spaces", to: "/owner#spaces" },
        { label: "Earnings", to: "/owner#earnings" },
      ]
    : [
        { label: "Home", to: "/home" },
        { label: "Find Parking", to: "/search" },
        { label: "My Bookings", to: "/dashboard" },
      ]

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-7 w-auto object-contain" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              All systems operational
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Smart urban parking infrastructure across Bengaluru, Mysuru, Mangaluru, and Hubballi.
          </p>
        </div>

        <div className="flex flex-col gap-3 md:items-end">
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-1 sm:gap-2">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className="flex min-h-9 items-center rounded-md px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <p className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} ParkMitra. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
