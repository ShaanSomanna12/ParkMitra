import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Star,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { KARNATAKA_CITIES } from "@/lib/cities"
import { getDefaultBookingDate, getDefaultTimeWindow } from "@/lib/format"
import { useLanguage } from "@/lib/language"

const CITY_METADATA = {
  Bengaluru: {
    corridors: "Indiranagar · Koramangala · Jayanagar",
    rate: "From ₹35/hr",
  },
  Mysuru: {
    corridors: "Devaraja · Gokulam · Saraswathipuram",
    rate: "From ₹15/hr",
  },
  Mangaluru: {
    corridors: "Hampankatta · Kadri · Bejai",
    rate: "From ₹20/hr",
  },
  Hubballi: {
    corridors: "Vidyanagar · Gokul Rd · Keshwapur",
    rate: "From ₹15/hr",
  },
}

const TESTIMONIALS = [
  {
    name: "Kavya R.",
    role: "Product Lead · Bengaluru",
    rating: 5,
    quote:
      "Found a covered CCTV spot off 100 Feet Rd in under two minutes. The QR gate pass eliminated my morning circling.",
  },
  {
    name: "Abhishek N.",
    role: "Architect · Mysuru",
    rating: 5,
    quote:
      "Comparing hourly rates and lighting features before leaving home makes errands near Devaraja Market effortless.",
  },
  {
    name: "Deepa S.",
    role: "Operations · Mangaluru",
    rating: 5,
    quote:
      "Clean, well-lit bay in Hampankatta with exact map pins and instant Stripe confirmation. Zero friction on arrival.",
  },
  {
    name: "Prasad M.",
    role: "Consultant · Hubballi",
    rating: 5,
    quote:
      "Consistent booking flow across cities. Having the digital check-in pass ready on arrival is a huge time-saver.",
  },
]

export default function Home() {
  const navigate = useNavigate()
  const [lang] = useLanguage()
  const isKannada = lang === "kn"
  const [city, setCity] = useState("Bengaluru")
  const [date, setDate] = useState(getDefaultBookingDate)
  const [defaultWindow] = useState(getDefaultTimeWindow)
  const [startTime, setStartTime] = useState(defaultWindow.startTime)
  const [endTime, setEndTime] = useState(defaultWindow.endTime)

  function handleQuickSearch(event) {
    event.preventDefault()
    const params = new URLSearchParams({
      location: city,
      date,
      start: startTime,
      end: endTime,
    })
    navigate(`/search?${params.toString()}`)
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader />

      <main id="main-content">
        {/* Hero */}
        <section className="pop-aura-hero border-b border-[#e6e1d8] bg-[#fbf9f6]">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:py-16 lg:px-8">
            <div className="text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-white/85 px-3 py-1 font-kannada text-xs font-semibold text-[#047857] shadow-sm">
                <span className="h-2 w-2 rounded-full bg-[#059669] animate-pulse" />
                {isKannada ? "ನಮ್ಮ ಕರ್ನಾಟಕ · ಮನೆ ಪಾರ್ಕಿಂಗ್" : "ನಮ್ಮ ಕರ್ನಾಟಕ · Verified House Parking"}
              </div>

              <h1 className="mt-5 max-w-xl font-heading text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:leading-[1.08]">
                {isKannada ? (
                  "ನಿಮ್ಮ ಮನೆಯ ಹತ್ತಿರದ ಸುರಕ್ಷಿತ ಪಾರ್ಕಿಂಗ್."
                ) : (
                  <>
                    Safe house parking,{" "}
                    <span className="pop-gradient-text">right next door.</span>
                  </>
                )}
              </h1>

              <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">
                {isKannada
                  ? "ಬೆಂಗಳೂರು, ಮೈಸೂರು, ಮಂಗಳೂರು ಮತ್ತು ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ಗೇಟೆಡ್ ಮನೆ ಡ್ರೈವ್‌ವೇಗಳು ಹಾಗೂ ಕಾರ್‌ಪೋರ್ಟ್‌ಗಳನ್ನು ಸುಲಭವಾಗಿ ಬುಕ್ ಮಾಡಿ."
                  : "Book gated home driveways, covered residential carports, and compound bays across Bengaluru, Mysuru, Mangaluru, and Hubballi with instant QR check-in."}
              </p>

              {/* Quick Search Bar */}
              <form
                onSubmit={handleQuickSearch}
                className="mt-8 rounded-xl border border-[#e6e1d8] bg-white p-3 shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
              >
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_0.8fr_0.8fr_auto]">
                  <div className="space-y-1">
                    <Label htmlFor="hero-city" className="text-[11px] font-medium text-slate-500">
                      City
                    </Label>
                    <div className="relative">
                      <Select
                        id="hero-city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      >
                        {KARNATAKA_CITIES.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="hero-date" className="text-[11px] font-medium text-slate-500">
                      Date
                    </Label>
                    <Input
                      id="hero-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="hero-start" className="text-[11px] font-medium text-slate-500">
                      From
                    </Label>
                    <Input
                      id="hero-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="hero-end" className="text-[11px] font-medium text-slate-500">
                      To
                    </Label>
                    <Input
                      id="hero-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                    />
                  </div>

                  <div className="flex items-end sm:col-span-2 lg:col-span-1">
                    <Button type="submit" className="h-10 w-full gap-1.5 px-5 lg:w-auto">
                      <Search className="h-4 w-4" />
                      Find Parking
                    </Button>
                  </div>
                </div>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Pay only for hours booked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Stripe-secured checkout
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5 text-emerald-600" />
                  Instant digital gate pass
                </span>
              </div>
            </div>

            {/* Right House Parking Architectural Visual */}
            <div className="overflow-hidden rounded-2xl border border-[#e6e1d8] bg-[#0b1120] shadow-[0_14px_34px_rgba(15,23,42,0.08)]">
              <img
                src="/banners/house-parking-hero.jpg"
                alt="Gated Karnataka house driveway with covered carport and white bay lines"
                className="aspect-[16/10] w-full object-cover"
                width="1600"
                height="900"
                fetchPriority="high"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 px-5 py-3.5 text-white">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300">
                    Smart House Bay Finder
                  </p>
                  <p className="text-sm font-medium">
                    Ranked by proximity, hourly rate &amp; safety amenities
                  </p>
                </div>
                <Badge variant="solid" className="bg-[#047857] font-mono text-white">
                  LIVE MAP
                </Badge>
              </div>
            </div>
          </div>
        </section>

        {/* 4-City Karnataka Directory */}
        <section className="border-b border-slate-200 bg-slate-50" aria-labelledby="cities-heading">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Explore Karnataka
                </p>
                <h2 id="cities-heading" className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                  Active parking corridors
                </h2>
              </div>
              <Link
                to="/search"
                className="inline-flex items-center gap-1 text-sm font-medium text-[#047857] hover:text-[#065f46]"
              >
                Open live map search
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {KARNATAKA_CITIES.map((item) => {
                const meta = CITY_METADATA[item] || {}
                return (
                  <Link
                    key={item}
                    to={`/search?location=${encodeURIComponent(item)}`}
                    className="group flex flex-col justify-between rounded-xl border border-[#e6e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-[#047857]/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-base font-semibold text-slate-900 group-hover:text-[#047857]">
                          {item}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">{meta.corridors}</p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#047857]" />
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#f0ece3] pt-3 text-xs">
                      <span className="font-mono font-semibold tabular-nums text-slate-700">
                        {meta.rate}
                      </span>
                      <span className="font-medium text-[#047857]">Browse slots</span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Enterprise Value Props */}
        <section className="border-b border-[#e6e1d8] bg-[#fbf9f6]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="grid gap-6 md:grid-cols-3">
              <ValueProp
                icon={<MapPin className="h-4 w-4" />}
                title="Guaranteed slot reservation"
                description="Conflict-checked scheduling ensures your reserved bay is locked exclusively for your window."
              />
              <ValueProp
                icon={<ShieldCheck className="h-4 w-4" />}
                title="Transparent safety metadata"
                description="Filter spaces by CCTV surveillance, covered roof protection, and night lighting before you book."
              />
              <ValueProp
                icon={<Clock className="h-4 w-4" />}
                title="Digital QR check-in &amp; checkout"
                description="Generate a verified gate pass immediately after Stripe payment and track active sessions live."
              />
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="bg-[#f4f1ea]/55" aria-labelledby="testimonials-heading">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
                  Driver Feedback
                </p>
                <h2 id="testimonials-heading" className="mt-1.5 font-heading text-2xl font-semibold tracking-tight text-slate-900">
                  Built for daily commutes &amp; city errands
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6e1d8] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span className="tabular-nums">4.8 / 5.0</span>
                <span className="font-normal text-slate-500">network rating</span>
              </div>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {TESTIMONIALS.map((item) => (
                <Card key={item.name} className="h-full">
                  <CardContent className="flex h-full flex-col justify-between gap-4 pt-5">
                    <div>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            aria-hidden="true"
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-500"
                          />
                        ))}
                      </div>
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        “{item.quote}”
                      </p>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.role}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Host CTA Banner */}
            <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0f172a] p-6 text-white sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/15 text-amber-300">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-semibold text-white">
                    Have an unused house driveway, carport, or stilt bay?
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-300">
                    Pin your home spot on the map, set hourly pricing, and track earnings in the Host Console.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => navigate("/owner")}
                className="shrink-0 gap-1.5 bg-[#d97706] text-white hover:bg-[#b45309]"
              >
                Open Host Console
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  )
}

function ValueProp({ icon, title, description }) {
  return (
    <div className="rounded-xl border border-[#e6e1d8] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-[#047857]">
        {icon}
      </div>
      <h3 className="mt-4 font-heading text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
    </div>
  )
}
