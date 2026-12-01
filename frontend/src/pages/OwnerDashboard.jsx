import { useCallback, useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  CalendarDays,
  IndianRupee,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Star,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from "lucide-react"

import AppHeader from "@/components/AppHeader"
import AppFooter from "@/components/AppFooter"
import HostTrustProfile from "@/components/HostTrustProfile"
import OwnerGateVerification from "@/components/OwnerGateVerification"
import SpaceFormModal from "@/components/SpaceFormModal"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiFetch, getAccessToken } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/format"
import { vehicleSizeLabel } from "@/lib/vehicleSizes"

export default function OwnerDashboard() {
  const navigate = useNavigate()
  const location = useLocation()

  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [editingSpace, setEditingSpace] = useState(null)

  const [activeTab, setActiveTab] = useState(() => {
    if (window.location.hash === "#verification") return "verification"
    if (window.location.hash === "#profile") return "profile"
    return "spaces"
  })
  const [hostTrust, setHostTrust] = useState(null)

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadDashboard = useCallback(async (quiet = false) => {
    if (!getAccessToken()) {
      navigate("/")
      return
    }

    try {
      if (!quiet) {
        setLoading(true)
        setError("")
      }
      const [data, trustData] = await Promise.all([
        apiFetch("/users/me/owner-dashboard"),
        apiFetch("/users/me/host-profile").catch(() => null),
      ])
      setDashboard(data)
      if (trustData) {
        setHostTrust(trustData)
        if (!trustData.profile_complete && location.hash !== "#verification") {
          setActiveTab("profile")
        }
      }
    } catch (err) {
      console.error("Owner dashboard error:", err)
      if (err?.status === 401) {
        navigate("/")
        return
      }
      if (!quiet) {
        setError(
          err instanceof Error ? err.message : "Could not load owner dashboard."
        )
      }
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [location.hash, navigate])

  useEffect(() => {
    loadDashboard(false)
  }, [loadDashboard])

  useEffect(() => {
    if (location.hash === "#verification") {
      setActiveTab("verification")
    } else if (location.hash === "#profile") {
      setActiveTab("profile")
    } else if (location.hash === "#spaces" || location.hash === "#earnings") {
      setActiveTab("spaces")
    }
  }, [location.hash])

  useEffect(() => {
    if (!dashboard || !location.hash) return
    const id = location.hash.slice(1)
    const element = document.getElementById(id)
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }, [dashboard, location.hash])

  function handleOpenAddSpace() {
    if (hostTrust && !hostTrust.profile_complete) {
      setError(
        "Complete all details in your Host Profile & Trust checklist before listing a parking space."
      )
      setActiveTab("profile")
      return
    }
    setError("")
    setEditingSpace(null)
    setShowForm(true)
  }

  async function handleToggle(parkingId, currentOpen) {
    try {
      await apiFetch(`/parking/${parkingId}`, {
        method: "PUT",
        body: JSON.stringify({ is_open: !currentOpen }),
      })
      loadDashboard(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update space.")
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      await apiFetch(`/parking/${deleteTarget.parking_id}`, {
        method: "DELETE",
      })
      setDeleteTarget(null)
      loadDashboard(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete space.")
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const filteredGarages = useMemo(() => {
    const list = dashboard?.garages || []
    return list.filter((g) => {
      if (statusFilter === "open" && !g.is_open) return false
      if (statusFilter === "closed" && g.is_open) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        return (
          g.parking_name.toLowerCase().includes(q) ||
          g.parking_id.toLowerCase().includes(q) ||
          g.location.toLowerCase().includes(q) ||
          g.address.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [dashboard, statusFilter, query])

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <AppHeader />
        <div
          id="main-content"
          role="status"
          aria-live="polite"
          className="flex flex-1 items-center justify-center"
        >
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          <span className="sr-only">Loading owner dashboard</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Console Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Host Console
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Your parking business
            </h1>
            {dashboard && (
              <p className="mt-1 text-xs text-slate-500">
                Weekly metrics · {formatDate(dashboard.week_start, { day: "numeric", month: "short" })} –{" "}
                {formatDate(dashboard.week_end, { day: "numeric", month: "short", year: "numeric" })}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant={activeTab === "profile" ? "dark" : "outline"}
              onClick={() => setActiveTab("profile")}
              className="gap-1.5"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Host Profile
              {hostTrust && (
                <Badge
                  variant={hostTrust.verified_owner ? "default" : "warning"}
                  className="ml-0.5"
                >
                  {hostTrust.verified_owner
                    ? "Verified"
                    : `${hostTrust.trust_score ?? 0}%`}
                </Badge>
              )}
            </Button>
            <Button
              variant={activeTab === "verification" ? "dark" : "outline"}
              onClick={() => setActiveTab("verification")}
              className="gap-1.5"
            >
              <QrCode className="h-4 w-4 text-emerald-600" />
              Gate Verification
            </Button>
            <Button
              onClick={handleOpenAddSpace}
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add parking space
            </Button>
          </div>
        </div>

        {/* Workspace Switcher Tabs */}
        <div className="mb-6">
          <TabsList>
            <TabsTrigger
              active={activeTab === "spaces"}
              onClick={() => setActiveTab("spaces")}
            >
              Spaces &amp; Earnings
            </TabsTrigger>
            <TabsTrigger
              active={activeTab === "verification"}
              onClick={() => setActiveTab("verification")}
            >
              <QrCode className="h-3.5 w-3.5" />
              Gate QR &amp; Plate Verification
            </TabsTrigger>
            <TabsTrigger
              active={activeTab === "profile"}
              onClick={() => setActiveTab("profile")}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Host Profile &amp; Trust
            </TabsTrigger>
          </TabsList>
        </div>

        {hostTrust && !hostTrust.profile_complete && activeTab !== "profile" && (
          <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-amber-950">
                Complete your Host Profile ({hostTrust.trust_score ?? 0}/100) before hosting a parking space
              </p>
              <p className="text-xs text-amber-800">
                Fill in all identity, gate phone, backup contact, property ownership, arrival note, and safety commitments so drivers trust your listing.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveTab("profile")}
              className="shrink-0 gap-1.5"
            >
              <ShieldCheck className="h-4 w-4" />
              Complete Host Profile
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {activeTab === "profile" ? (
          <section id="profile" className="scroll-mt-24">
            <HostTrustProfile
              onProfileUpdated={(updated) => {
                setHostTrust(updated)
                if (updated.profile_complete) {
                  setError("")
                }
                void loadDashboard(true)
              }}
              onProceedToHost={() => {
                setError("")
                setActiveTab("spaces")
                setEditingSpace(null)
                setShowForm(true)
              }}
            />
          </section>
        ) : activeTab === "verification" ? (
          <section id="verification" className="scroll-mt-24">
            <OwnerGateVerification onSessionChanged={() => void loadDashboard(true)} />
          </section>
        ) : (
          dashboard && (
            <>
              {/* KPI Strip */}
              <section id="earnings" className="mb-8 scroll-mt-24">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <MetricCard
                    icon={<IndianRupee className="h-4 w-4 text-emerald-600" />}
                    label="Weekly revenue"
                    value={formatCurrency(dashboard.weekly_earnings)}
                    hint="Confirmed & completed"
                  />
                  <MetricCard
                    icon={<CalendarDays className="h-4 w-4 text-sky-600" />}
                    label="Paid bookings"
                    value={dashboard.weekly_bookings}
                    hint="This week"
                  />
                  <MetricCard
                    icon={<Star className="h-4 w-4 text-amber-500" />}
                    label="Average rating"
                    value={Number(dashboard.average_rating ?? 0).toFixed(1)}
                    hint="Across all listings"
                  />
                  <MetricCard
                    icon={<MapPin className="h-4 w-4 text-emerald-600" />}
                    label="Active spaces"
                    value={dashboard.active_spaces}
                    hint={`Of ${dashboard.garages.length} total`}
                  />
                </div>
              </section>

              {/* Inventory Section */}
              <section id="spaces" className="scroll-mt-24">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-base font-semibold tracking-tight text-slate-900">
                    Space inventory ({filteredGarages.length})
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-60">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Filter by name, city, ID..."
                        className="h-9 pl-8 text-xs"
                      />
                    </div>

                    <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
                      {[
                        { key: "all", label: "All" },
                        { key: "open", label: "Open" },
                        { key: "closed", label: "Closed" },
                      ].map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setStatusFilter(opt.key)}
                          className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                            statusFilter === opt.key
                              ? "bg-slate-900 text-white"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {dashboard.garages.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <MapPin className="mx-auto h-7 w-7 text-emerald-600" />
                      <h3 className="mt-3 text-base font-semibold text-slate-900">
                        No parking spaces listed yet
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Pin your driveway or commercial bay on the map to start accepting bookings.
                      </p>
                      <Button
                        onClick={() => {
                          setEditingSpace(null)
                          setShowForm(true)
                        }}
                        className="mt-4 gap-1.5"
                      >
                        <Plus className="h-4 w-4" />
                        Add your first space
                      </Button>
                    </CardContent>
                  </Card>
                ) : filteredGarages.length === 0 ? (
                  <Card>
                    <CardContent className="py-10 text-center text-xs text-slate-500">
                      No spaces match your search filter.
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Space</TableHead>
                          <TableHead>City</TableHead>
                          <TableHead>Rate</TableHead>
                          <TableHead>Vehicle capacity</TableHead>
                          <TableHead>Bookings</TableHead>
                          <TableHead>Weekly Revenue</TableHead>
                          <TableHead>Rating</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredGarages.map((garage) => (
                          <TableRow key={garage.parking_id}>
                            <TableCell>
                              <div className="min-w-[200px]">
                                <div className="flex items-center gap-2">
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                                    {garage.parking_id}
                                  </span>
                                  <span className="font-semibold text-slate-900">
                                    {garage.parking_name}
                                  </span>
                                </div>
                                <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                                  {garage.address}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="text-slate-700">{garage.location}</TableCell>
                            <TableCell className="font-mono font-medium tabular-nums text-slate-900">
                              {formatCurrency(garage.hourly_rate)}/hr
                            </TableCell>
                            <TableCell>
                              <span className="text-xs font-medium text-slate-700">
                                {vehicleSizeLabel(garage.max_vehicle_size)}
                              </span>
                              {(garage.driveway_length_ft || garage.driveway_width_ft) && (
                                <span className="block text-[10px] text-slate-500">
                                  {garage.driveway_length_ft || "—"} × {garage.driveway_width_ft || "—"} ft
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="font-mono tabular-nums text-slate-700">
                              {garage.weekly_bookings}
                            </TableCell>
                            <TableCell className="font-mono font-semibold tabular-nums text-slate-900">
                              {formatCurrency(garage.weekly_earnings)}
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums text-slate-700">
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                {Number(garage.score ?? 0).toFixed(1)}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Badge variant={garage.is_open ? "default" : "secondary"}>
                                {garage.is_open ? "Open" : "Closed"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() =>
                                    handleToggle(garage.parking_id, garage.is_open)
                                  }
                                  className="gap-1"
                                >
                                  {garage.is_open ? (
                                    <ToggleRight className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <ToggleLeft className="h-3.5 w-3.5 text-slate-400" />
                                  )}
                                  {garage.is_open ? "Pause" : "Open"}
                                </Button>

                                <Button
                                  variant="outline"
                                  size="icon-xs"
                                  aria-label={`Edit ${garage.parking_name}`}
                                  onClick={() => {
                                    setEditingSpace(garage)
                                    setShowForm(true)
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>

                                <Button
                                  variant="outline"
                                  size="icon-xs"
                                  aria-label={`Delete ${garage.parking_name}`}
                                  onClick={() => setDeleteTarget(garage)}
                                  className="text-red-600 hover:border-red-200 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                )}
              </section>
            </>
          )
        )}
      </main>

      <AppFooter />

      {showForm && (
        <SpaceFormModal
          space={editingSpace}
          onClose={() => {
            setShowForm(false)
            setEditingSpace(null)
          }}
          onSaved={() => void loadDashboard(true)}
        />
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete parking space?"
        description={
          deleteTarget
            ? `${deleteTarget.parking_name} (${deleteTarget.parking_id}) will be removed from your inventory and from new searches. Existing bookings and history will be kept.`
            : ""
        }
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={deleting}
            onClick={confirmDelete}
          >
            {deleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete space"
            )}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

function MetricCard({ icon, label, value, hint }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">{label}</span>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
            {icon}
          </span>
        </div>
        <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-slate-900">
          {value}
        </p>
        <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
      </CardContent>
    </Card>
  )
}
