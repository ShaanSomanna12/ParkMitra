import { useNavigate } from "react-router-dom"
import {
  BadgeCheck,
  Camera,
  Heart,
  Lightbulb,
  MapPin,
  Star,
  Warehouse,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { formatCurrency } from "@/lib/format"
import { vehicleSizeLabel } from "@/lib/vehicleSizes"
import { cn } from "@/lib/utils"

export default function ParkingCard({
  parking,
  imageSrc,
  imageIndex = 0,
  isFavourite = false,
  onToggleFavourite,
  vehicleSize = "sedan",
}) {
  const navigate = useNavigate()
  const parkingImage = parking.image_url || imageSrc

  return (
    <Card className="group overflow-hidden border-[#e6e1d8] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#047857]/40 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]">
      <div className="relative overflow-hidden border-b border-[#e6e1d8] bg-[#f4f1ea]">
        <img
          src={parkingImage}
          alt={`${parking.parking_name} residential parking space`}
          className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
          decoding="async"
        />

        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {parking.label ? (
            <Badge variant="solid" className="shadow-sm">
              {parking.label}
            </Badge>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5">
            {onToggleFavourite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleFavourite(parking.parking_id)
                }}
                aria-label={isFavourite ? "Remove from saved spaces" : "Save space"}
                aria-pressed={isFavourite}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/60 bg-white/90 text-slate-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
              >
                <Heart
                  className={cn(
                    "h-3.5 w-3.5",
                    isFavourite ? "fill-red-500 text-red-500" : "text-slate-600"
                  )}
                />
              </button>
            )}
            <Badge
              className={cn(
                "border-white/70 bg-white/95 shadow-sm backdrop-blur-sm",
                parking.owner?.verified_owner
                  ? "text-emerald-800"
                  : "text-slate-700"
              )}
            >
              <BadgeCheck
                className={cn(
                  "h-3 w-3",
                  parking.owner?.verified_owner
                    ? "text-emerald-600"
                    : "text-slate-400"
                )}
              />
              {parking.owner?.verified_owner
                ? "Verified Host"
                : parking.owner?.trust_score
                ? `Trust ${parking.owner.trust_score}%`
                : "Listed Host"}
            </Badge>
          </div>
        </div>
      </div>

      <CardContent className="flex flex-1 flex-col justify-between space-y-4 pt-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {parking.parking_id}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  {Number(parking.score ?? 0).toFixed(1)}
                  <span className="text-slate-400">({parking.review_count ?? 0})</span>
                </span>
              </div>

              <h3 className="mt-1.5 truncate font-heading text-base font-semibold tracking-tight text-slate-900 group-hover:text-[#047857]">
                {parking.parking_name}
              </h3>
            </div>

            <div className="shrink-0 text-right">
              <span className="font-mono text-base font-bold tabular-nums text-slate-900">
                {formatCurrency(parking.hourly_rate)}
              </span>
              <span className="block text-[11px] text-slate-500">per hour</span>
            </div>
          </div>

          <div className="flex items-start gap-1.5 text-xs text-slate-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-2 leading-5">{parking.address}</span>
          </div>

          {parking.owner?.full_name && (
            <p className="text-[11px] text-slate-500">
              Hosted by{" "}
              <span className="font-medium text-slate-700">
                {parking.owner.full_name}
              </span>
              {parking.owner.no_key_handover && " · Keep your keys"}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
              Fits up to {vehicleSizeLabel(parking.max_vehicle_size)}
            </span>
            {parking.has_cctv && (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                <Camera className="h-3 w-3 text-slate-500" />
                CCTV
              </span>
            )}
            {parking.is_covered && (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                <Warehouse className="h-3 w-3 text-slate-500" />
                Covered
              </span>
            )}
            {parking.has_lighting && (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                <Lightbulb className="h-3 w-3 text-slate-500" />
                Well-lit
              </span>
            )}
          </div>
        </div>

        <Button
          className="w-full"
          onClick={() =>
            navigate(
              `/parking/${parking.parking_id}?image=${imageIndex}&vehicle_size=${encodeURIComponent(vehicleSize)}`,
              {
              state: { parkingImage },
              }
            )
          }
        >
          View space
        </Button>
      </CardContent>
    </Card>
  )
}
