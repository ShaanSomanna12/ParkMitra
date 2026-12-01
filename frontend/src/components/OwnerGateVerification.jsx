import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Html5Qrcode } from "html5-qrcode"
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  LogOut,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { API_URL, apiFetch, getAccessToken } from "@/lib/api"
import {
  formatDate,
  formatStatus,
  formatTime,
  statusBadgeVariant,
} from "@/lib/format"
import { supabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"

const QR_READER_ELEMENT_ID = "parkmitra-owner-qr-reader"

const PHONE_CAMERA_PATTERN = /back|rear|environment|droidcam|iriun|camo|phone|continuity|epoccam|usb/i
const LAPTOP_CAMERA_PATTERN = /integrated|webcam|facetime|built-in|internal|front|hd camera/i

function pickPreferredPhoneCamera(devices) {
  return (
    devices.find((cam) => PHONE_CAMERA_PATTERN.test(cam.label || "")) ||
    devices[0] ||
    null
  )
}

function pickLaptopFallbackCamera(devices, excludeId = "") {
  return (
    devices.find(
      (cam) =>
        cam.id !== excludeId && LAPTOP_CAMERA_PATTERN.test(cam.label || "")
    ) ||
    devices.find((cam) => cam.id !== excludeId) ||
    null
  )
}

function getVerdictCode(verdict) {
  if (verdict === "auto_verified") return "MATCH"
  if (verdict === "manual_review") return "MANUAL REVIEW"
  if (verdict === "unreadable") return "UNREADABLE"
  return "MISMATCH"
}

function normalizeCctvPreviewUrl(rawUrl) {
  const trimmed = (rawUrl || "").trim()
  if (!trimmed) return ""
  try {
    const parsed = new URL(trimmed)
    if (!parsed.pathname || parsed.pathname === "/") {
      parsed.pathname = "/video"
    }
    return parsed.toString()
  } catch {
    return trimmed
  }
}

export default function OwnerGateVerification({ onSessionChanged }) {
  const [bookings, setBookings] = useState([])
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  // Step 1: QR Scanner state
  const [qrScannerActive, setQrScannerActive] = useState(false)
  const [qrCameras, setQrCameras] = useState([])
  const [selectedCameraId, setSelectedCameraId] = useState("")
  const [qrSubmitting, setQrSubmitting] = useState(false)
  const [manualToken, setManualToken] = useState("")
  const [qrFeedback, setQrFeedback] = useState(null) // { type: 'success' | 'error', title, detail, booking? }

  // Step 2: Plate Verification state
  const [activeBookingId, setActiveBookingId] = useState("")
  const [plateCameras, setPlateCameras] = useState([])
  const [selectedPlateCameraId, setSelectedPlateCameraId] = useState("")
  const [plateCamActive, setPlateCamActive] = useState(false)
  const [plateCamError, setPlateCamError] = useState("")
  const [phoneStreamUrl, setPhoneStreamUrl] = useState(() => {
    try {
      return localStorage.getItem("parkmitra_cctv_stream_url") || ""
    } catch {
      return ""
    }
  })
  const [cctvPreviewActive, setCctvPreviewActive] = useState(false)
  const [cctvPreviewError, setCctvPreviewError] = useState("")
  const [plateSubmitting, setPlateSubmitting] = useState(false)
  const [plateResult, setPlateResult] = useState(null)
  const [plateError, setPlateError] = useState("")
  const [snapshotUrl, setSnapshotUrl] = useState("")
  const [correctedPlate, setCorrectedPlate] = useState("")
  const [overrideNotes, setOverrideNotes] = useState("")
  const [overrideLoading, setOverrideLoading] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)

  const qrInstanceRef = useRef(null)
  const lastScanRef = useRef({ token: "", at: 0 })
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const canvasRef = useRef(null)

  const loadVerificationData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true)
      const data = await apiFetch("/owner/verification/bookings")
      const nextBookings = Array.isArray(data?.bookings) ? data.bookings : []
      setBookings(nextBookings)
      setLogs(Array.isArray(data?.logs) ? data.logs : [])

      setActiveBookingId((prev) => {
        if (prev && nextBookings.some((b) => b.id === prev && b.status === "checked_in")) {
          return prev
        }
        const firstCheckedIn = nextBookings.find((b) => b.status === "checked_in")
        return firstCheckedIn ? firstCheckedIn.id : prev
      })
    } catch (err) {
      console.error("Load verification queue error:", err)
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadVerificationData(false)
  }, [loadVerificationData])

  // Live Supabase Realtime subscription for owner gate console
  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel("owner-gate-bookings-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => {
          loadVerificationData(true)
          onSessionChanged?.()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadVerificationData, onSessionChanged])

  const stopQrScanner = useCallback(async () => {
    const instance = qrInstanceRef.current
    qrInstanceRef.current = null
    setQrScannerActive(false)
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop()
        }
      } catch {
        // Ignore stop errors
      }
      try {
        await instance.clear()
      } catch {
        // Ignore clear errors
      }
    }
  }, [])

  const stopPlateCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setPlateCamActive(false)
  }, [])

  useEffect(() => {
    return () => {
      void stopQrScanner()
      stopPlateCamera()
    }
  }, [stopQrScanner, stopPlateCamera])

  useEffect(() => {
    return () => {
      if (snapshotUrl) {
        URL.revokeObjectURL(snapshotUrl)
      }
    }
  }, [snapshotUrl])

  const submitQrToken = useCallback(
    async (rawToken) => {
      const token = (rawToken || "").trim()
      if (!token) return

      const now = Date.now()
      if (
        lastScanRef.current.token === token &&
        now - lastScanRef.current.at < 3500
      ) {
        return
      }
      lastScanRef.current = { token, at: now }

      try {
        setQrSubmitting(true)
        setQrFeedback(null)

        const res = await apiFetch("/owner/verification/qr-check-in", {
          method: "POST",
          body: JSON.stringify({ qr_token: token }),
        })

        setQrFeedback({
          type: "success",
          title: "QR Gate Pass Verified — Checked In",
          detail: res.message,
          booking: res.booking,
        })
        setActiveBookingId(res.booking.id)
        setPlateResult(null)
        setPlateError("")
        setCorrectedPlate(res.booking.expected_plate || "")
        setManualToken("")

        await stopQrScanner()
        await loadVerificationData(true)
        onSessionChanged?.()
      } catch (err) {
        setQrFeedback({
          type: "error",
          title:
            err?.status === 409
              ? "Duplicate or Invalid QR Pass Blocked"
              : "QR Verification Failed",
          detail:
            err instanceof Error
              ? err.message
              : "Could not verify QR gate pass.",
        })
        await loadVerificationData(true)
      } finally {
        setQrSubmitting(false)
      }
    },
    [loadVerificationData, onSessionChanged, stopQrScanner]
  )

  const enumerateVideoCameras = useCallback(async () => {
    try {
      let devices = []
      if (navigator.mediaDevices?.enumerateDevices) {
        const all = await navigator.mediaDevices.enumerateDevices()
        devices = all
          .filter((d) => d.kind === "videoinput")
          .map((d, index) => ({
            id: d.deviceId,
            label: d.label || `Camera ${index + 1}`,
          }))
      }
      if (devices.length === 0) {
        devices = await Html5Qrcode.getCameras().catch(() => [])
      }

      setQrCameras(devices)
      setPlateCameras(devices)

      const preferred = pickPreferredPhoneCamera(devices)
      if (preferred) {
        setSelectedCameraId((prev) =>
          devices.some((d) => d.id === prev) ? prev : preferred.id
        )
        setSelectedPlateCameraId((prev) =>
          devices.some((d) => d.id === prev) ? prev : preferred.id
        )
      }
      return devices
    } catch {
      return []
    }
  }, [])

  useEffect(() => {
    void enumerateVideoCameras()
  }, [enumerateVideoCameras])

  async function startQrScanner(overrideCameraId = "") {
    stopPlateCamera()
    setQrFeedback(null)

    try {
      const devices = await enumerateVideoCameras()
      const preferred = pickPreferredPhoneCamera(devices)
      const targetId = overrideCameraId || selectedCameraId || preferred?.id || ""

      const scanner = new Html5Qrcode(QR_READER_ELEMENT_ID)
      qrInstanceRef.current = scanner
      setQrScannerActive(true)

      const cameraConfig = targetId
        ? targetId
        : { facingMode: "environment" }

      await scanner.start(
        cameraConfig,
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          void submitQrToken(decodedText)
        },
        () => {}
      )
      void enumerateVideoCameras()
    } catch (err) {
      setQrScannerActive(false)
      qrInstanceRef.current = null
      setQrFeedback({
        type: "error",
        title: "Camera Unavailable",
        detail:
          err instanceof Error
            ? `${err.message} Switch to laptop webcam or paste a QR pass token below.`
            : "Unable to access camera. Switch to laptop webcam or paste a QR pass token below.",
      })
    }
  }

  async function startPlateCamera(overrideCameraId = "") {
    setCctvPreviewActive(false)
    setCctvPreviewError("")
    stopPlateCamera()
    await stopQrScanner()
    setPlateCamError("")
    setPlateError("")

    if (!navigator.mediaDevices?.getUserMedia) {
      setPlateCamError(
        "Live camera streaming requires localhost or HTTPS in mobile browsers. Use Phone Camera / Photo below instead."
      )
      return
    }

    try {
      const targetId = overrideCameraId || selectedPlateCameraId
      const videoConstraint = targetId
        ? {
            deviceId: { exact: targetId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }
        : {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: false,
      })
      streamRef.current = stream
      setPlateCamActive(true)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      if (overrideCameraId) {
        setSelectedPlateCameraId(overrideCameraId)
      }
      void enumerateVideoCameras()
    } catch (err) {
      setPlateCamActive(false)
      const fallback = pickLaptopFallbackCamera(
        plateCameras,
        overrideCameraId || selectedPlateCameraId
      )
      if (fallback && !overrideCameraId) {
        try {
          const fallbackStream = await navigator.mediaDevices.getUserMedia({
            video: {
              deviceId: { exact: fallback.id },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          })
          streamRef.current = fallbackStream
          setSelectedPlateCameraId(fallback.id)
          setPlateCamActive(true)
          if (videoRef.current) {
            videoRef.current.srcObject = fallbackStream
          }
          setPlateCamError(
            `Primary camera unavailable; automatically switched to ${fallback.label}.`
          )
          return
        } catch {
          // Fall through to explicit error banner
        }
      }

      setPlateCamError(
        err instanceof Error
          ? `${err.message} Use laptop webcam selector or Phone Camera / Photo below.`
          : "Camera permission denied or unavailable. Use Phone Camera / Photo below."
      )
    }
  }

  useEffect(() => {
    if (plateCamActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [plateCamActive])

  async function uploadPlateBlob(blob, filename = "plate-capture.jpg") {
    if (!activeBookingId) {
      setPlateError("Select a checked-in booking before verifying a vehicle plate.")
      return
    }

    const token = getAccessToken()
    if (!token) return

    const preview = URL.createObjectURL(blob)
    setSnapshotUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return preview
    })

    const formData = new FormData()
    formData.append("image", blob, filename)

    try {
      setPlateSubmitting(true)
      setPlateError("")
      setPlateResult(null)

      const response = await fetch(
        `${API_URL}/owner/verification/${activeBookingId}/plate-check`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      )

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.detail || "Vehicle plate verification failed.")
      }

      setPlateResult(data)
      setCorrectedPlate(data.detected_plate || data.booking?.expected_plate || "")
      await loadVerificationData(true)
      onSessionChanged?.()
    } catch (err) {
      setPlateError(
        err instanceof Error
          ? err.message
          : "Could not process number plate image."
      )
    } finally {
      setPlateSubmitting(false)
    }
  }

  function toggleCctvPreview() {
    if (cctvPreviewActive) {
      setCctvPreviewActive(false)
      setCctvPreviewError("")
      return
    }
    if (!phoneStreamUrl.trim()) {
      setPlateError("Enter your phone CCTV / IP Webcam URL first.")
      return
    }
    stopPlateCamera()
    setPlateError("")
    setCctvPreviewError("")
    try {
      localStorage.setItem("parkmitra_cctv_stream_url", phoneStreamUrl.trim())
    } catch {
      // Ignore storage failures
    }
    setCctvPreviewActive(true)
  }

  async function verifyPhoneStream() {
    if (!activeBookingId) {
      setPlateError("Select a checked-in booking before verifying a vehicle plate.")
      return
    }

    if (!phoneStreamUrl.trim()) {
      setPlateError("Enter the MJPEG URL shown by your phone camera app.")
      return
    }

    try {
      localStorage.setItem("parkmitra_cctv_stream_url", phoneStreamUrl.trim())
    } catch {
      // Ignore storage failures
    }

    stopPlateCamera()
    try {
      setPlateSubmitting(true)
      setPlateError("")
      setPlateResult(null)

      const data = await apiFetch(
        `/owner/verification/${activeBookingId}/plate-check-stream`,
        {
          method: "POST",
          body: JSON.stringify({ stream_url: phoneStreamUrl.trim() }),
        }
      )

      setPlateResult(data)
      setCorrectedPlate(data.detected_plate || data.booking?.expected_plate || "")
      await loadVerificationData(true)
      onSessionChanged?.()
    } catch (err) {
      setPlateError(
        err instanceof Error
          ? err.message
          : "Could not capture a frame from the phone camera."
      )
    } finally {
      setPlateSubmitting(false)
    }
  }

  function handleCaptureFromVideo() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      setPlateError("Camera feed is not ready yet.")
      return
    }

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext("2d")
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setPlateError("Failed to capture frame from camera.")
          return
        }
        void uploadPlateBlob(blob, "gate-capture.jpg")
      },
      "image/jpeg",
      0.92
    )
  }

  async function handleManualOverride(approved) {
    if (!activeBookingId) return
    try {
      setOverrideLoading(true)
      setPlateError("")

      const updatedBooking = await apiFetch(
        `/owner/verification/${activeBookingId}/plate-override`,
        {
          method: "POST",
          body: JSON.stringify({
            approved,
            corrected_plate: correctedPlate.trim() || null,
            notes: overrideNotes.trim() || null,
          }),
        }
      )

      setPlateResult((prev) =>
        prev
          ? {
              ...prev,
              detected_plate: updatedBooking.detected_plate,
              is_plate_verified: updatedBooking.is_plate_verified,
              verdict: approved ? "auto_verified" : "mismatch",
              verdict_label: approved
                ? "Manually Confirmed by Owner"
                : "Mismatch Flagged by Owner",
              booking: updatedBooking,
            }
          : null
      )
      setOverrideNotes("")
      await loadVerificationData(true)
      onSessionChanged?.()
    } catch (err) {
      setPlateError(
        err instanceof Error ? err.message : "Could not record owner decision."
      )
    } finally {
      setOverrideLoading(false)
    }
  }

  async function handleOwnerCheckOut() {
    if (!activeBookingId) return
    try {
      setCheckoutLoading(true)
      setPlateError("")

      await apiFetch(`/owner/verification/${activeBookingId}/check-out`, {
        method: "POST",
      })

      stopPlateCamera()
      setPlateResult(null)
      setActiveBookingId("")
      await loadVerificationData(true)
      onSessionChanged?.()
    } catch (err) {
      setPlateError(
        err instanceof Error ? err.message : "Could not complete check-out."
      )
    } finally {
      setCheckoutLoading(false)
    }
  }

  const activeBooking = useMemo(
    () => bookings.find((b) => b.id === activeBookingId) || null,
    [bookings, activeBookingId]
  )

  const checkedInBookings = useMemo(
    () => bookings.filter((b) => b.status === "checked_in"),
    [bookings]
  )

  const confirmedBookings = useMemo(
    () => bookings.filter((b) => b.status === "confirmed"),
    [bookings]
  )

  return (
    <div className="space-y-6">
      {/* Two-Step Verification Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* STEP 1: QR SCANNER */}
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 font-mono text-xs font-bold text-white">
                  01
                </span>
                <div>
                  <CardTitle className="text-base">
                    Step 1 — QR Gate Scanner
                  </CardTitle>
                  <p className="text-xs text-slate-500">
                    Scan driver&apos;s signed pass for single-use check-in
                  </p>
                </div>
              </div>
              <Badge variant={qrScannerActive ? "default" : "secondary"}>
                {qrScannerActive ? "Camera active" : "Standby"}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {qrCameras.length > 1 && (
              <div className="space-y-1">
                <Label htmlFor="qr-camera-select" className="text-xs text-slate-600">
                  Camera source
                </Label>
                <Select
                  id="qr-camera-select"
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  disabled={qrScannerActive}
                >
                  {qrCameras.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Camera ${cam.id.slice(0, 6)}`}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {/* Live QR Viewport */}
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
              <div
                id={QR_READER_ELEMENT_ID}
                className={cn(
                  "min-h-[250px] w-full",
                  !qrScannerActive && "hidden"
                )}
              />
              {!qrScannerActive && (
                <div className="flex min-h-[250px] flex-col items-center justify-center p-6 text-center text-slate-300">
                  <QrCode className="h-10 w-10 text-emerald-400" />
                  <p className="mt-3 text-sm font-medium text-white">
                    Ready to scan booking QR pass
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-400">
                    Works with smartphone rear cameras and laptop webcams.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {qrScannerActive ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void stopQrScanner()}
                  className="flex-1 gap-2"
                >
                  <CameraOff className="h-4 w-4" />
                  Stop Scanner
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => void startQrScanner()}
                  disabled={qrSubmitting}
                  className="flex-1 gap-2"
                >
                  <ScanLine className="h-4 w-4" />
                  Start QR Camera
                </Button>
              )}
            </div>

            {/* Manual Token Paste Fallback */}
            <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <summary className="cursor-pointer text-xs font-medium text-slate-700">
                Or paste signed QR pass token manually
              </summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void submitQrToken(manualToken)
                }}
                className="mt-3 flex gap-2"
              >
                <Input
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="Paste JWT token from driver's pass..."
                  className="h-9 flex-1 font-mono text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={qrSubmitting || !manualToken.trim()}
                >
                  {qrSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Verify"
                  )}
                </Button>
              </form>
            </details>

            {/* Step 1 Feedback Banner */}
            {qrFeedback && (
              <div
                role={qrFeedback.type === "error" ? "alert" : "status"}
                className={cn(
                  "rounded-xl border p-4",
                  qrFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                    : "border-red-300 bg-red-50 text-red-900"
                )}
              >
                <div className="flex items-start gap-3">
                  {qrFeedback.type === "success" ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-semibold">{qrFeedback.title}</p>
                    <p className="text-xs opacity-90">{qrFeedback.detail}</p>

                    {qrFeedback.booking && (
                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-emerald-200 bg-white p-3 text-xs">
                        <div>
                          <span className="text-slate-500">Driver</span>
                          <p className="font-semibold text-slate-900">
                            {qrFeedback.booking.driver?.full_name || "Driver"}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Expected Plate</span>
                          <p className="font-mono font-bold text-emerald-700">
                            {qrFeedback.booking.expected_plate || "Not registered"}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Space</span>
                          <p className="font-medium text-slate-900">
                            {qrFeedback.booking.parking_id}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Window</span>
                          <p className="font-mono text-slate-900">
                            {formatTime(qrFeedback.booking.start_time)}–
                            {formatTime(qrFeedback.booking.end_time)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* STEP 2: NUMBER PLATE CAPTURE & OCR */}
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white">
                  02
                </span>
                <div>
                  <CardTitle className="text-base">
                    Step 2 — Vehicle Plate OCR
                  </CardTitle>
                  <p className="text-xs text-slate-500">
                    Capture plate photo to verify against registered vehicle
                  </p>
                </div>
              </div>

              {activeBooking && (
                <Badge variant="info" className="font-mono">
                  {activeBooking.expected_plate || "No plate on file"}
                </Badge>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {/* Active Checked-In Booking Selector */}
            <div className="space-y-1.5">
              <Label htmlFor="active-checkin-select" className="text-xs text-slate-600">
                Checked-in vehicle session
              </Label>
              <Select
                id="active-checkin-select"
                value={activeBookingId}
                onChange={(e) => {
                  setActiveBookingId(e.target.value)
                  setPlateResult(null)
                  setPlateError("")
                }}
              >
                <option value="">
                  {checkedInBookings.length === 0
                    ? "No checked-in vehicles yet (scan QR first)"
                    : "Select a checked-in booking..."}
                </option>
                {checkedInBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.parking_id} · {b.driver?.full_name || "Driver"} (
                    {b.expected_plate || "No plate"})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <Label htmlFor="phone-camera-stream" className="text-xs text-slate-700">
                Phone CCTV / IP camera URL
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="phone-camera-stream"
                  type="url"
                  value={phoneStreamUrl}
                  onChange={(event) => {
                    setPhoneStreamUrl(event.target.value)
                    setCctvPreviewError("")
                  }}
                  placeholder="http://192.168.1.5:8080/video"
                  disabled={plateSubmitting}
                  className="h-10 flex-1 font-mono text-xs"
                />
                <Button
                  type="button"
                  variant={cctvPreviewActive ? "dark" : "outline"}
                  onClick={toggleCctvPreview}
                  disabled={plateSubmitting || !phoneStreamUrl.trim()}
                  className="gap-1.5"
                >
                  {cctvPreviewActive ? "Hide CCTV" : "Preview CCTV"}
                </Button>
                <Button
                  type="button"
                  onClick={() => void verifyPhoneStream()}
                  disabled={!activeBooking || plateSubmitting || !phoneStreamUrl.trim()}
                  className="gap-2"
                >
                  {plateSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Capturing &amp; running OCR...
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4" />
                      Capture phone frame &amp; verify
                    </>
                  )}
                </Button>
              </div>
              {cctvPreviewError && (
                <p className="text-[11px] font-medium text-amber-800">
                  {cctvPreviewError}
                </p>
              )}
              <p className="text-[11px] leading-5 text-slate-500">
                Paste your IP Webcam link (e.g. <code>http://&lt;phone-ip&gt;:8080/video</code> or{" "}
                <code>http://&lt;phone-ip&gt;:8080</code>). Click <strong>Preview CCTV</strong> to aim the
                camera live, then click <strong>Capture phone frame &amp; verify</strong> once a vehicle checks in.
              </p>
            </div>

            {/* Camera Video Viewport with Plate Alignment Guide Overlay */}
            {plateCameras.length > 1 && (
              <div className="space-y-1">
                <Label htmlFor="plate-camera-select" className="text-xs text-slate-600">
                  Camera source (smartphone / laptop webcam)
                </Label>
                <Select
                  id="plate-camera-select"
                  value={selectedPlateCameraId}
                  onChange={(e) => {
                    const nextId = e.target.value
                    setSelectedPlateCameraId(nextId)
                    if (plateCamActive) {
                      void startPlateCamera(nextId)
                    }
                  }}
                >
                  {plateCameras.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Camera ${cam.id.slice(0, 6)}`}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "aspect-[16/10] w-full object-cover",
                  !plateCamActive && "hidden"
                )}
              />

              {plateCamActive && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-slate-950/20">
                  <div className="relative h-24 w-[78%] max-w-xs rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-500/5 shadow-[0_0_0_9999px_rgba(15,23,42,0.38)]">
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-950/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                      Align number plate inside box
                    </span>
                  </div>
                </div>
              )}

              {!plateCamActive && cctvPreviewActive && (
                <div className="relative aspect-[16/10] w-full bg-slate-950">
                  <img
                    src={normalizeCctvPreviewUrl(phoneStreamUrl)}
                    alt="Live phone CCTV stream"
                    className="h-full w-full object-cover"
                    onError={() =>
                      setCctvPreviewError(
                        "Browser could not render live preview URL. Try appending /video — backend Capture still tries /shot.jpg & /video."
                      )
                    }
                  />
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-slate-950/15">
                    <div className="relative h-24 w-[78%] max-w-xs rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-500/5 shadow-[0_0_0_9999px_rgba(15,23,42,0.28)]">
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-950/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        Live CCTV · Align plate inside box
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {!plateCamActive && !cctvPreviewActive && (
                <div className="flex aspect-[16/10] flex-col items-center justify-center p-6 text-center text-slate-300">
                  {snapshotUrl ? (
                    <img
                      src={snapshotUrl}
                      alt="Captured vehicle number plate"
                      className="h-full max-h-[210px] w-full rounded-lg object-contain"
                    />
                  ) : (
                    <>
                      <Car className="h-10 w-10 text-emerald-400" />
                      <p className="mt-3 text-sm font-medium text-white">
                        Rear camera / webcam plate verification
                      </p>
                      <p className="mt-1 max-w-xs text-xs text-slate-400">
                        Open camera or upload a photo for local EasyOCR + Indian RTO verification.
                      </p>
                    </>
                  )}
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>

            {plateCamError && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {plateCamError}
              </p>
            )}

            {/* Camera & Upload Controls */}
            <div className="flex flex-wrap gap-2">
              {plateCamActive ? (
                <>
                  <Button
                    type="button"
                    onClick={handleCaptureFromVideo}
                    disabled={plateSubmitting || !activeBooking}
                    className="flex-1 gap-2"
                  >
                    {plateSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Running EasyOCR...
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        Capture &amp; Verify Plate
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={stopPlateCamera}
                  >
                    Stop
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={() => void startPlateCamera()}
                  disabled={!activeBooking || plateSubmitting}
                  className="flex-1 gap-2"
                >
                  <Camera className="h-4 w-4" />
                  Open Plate Camera
                </Button>
              )}

              <label
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#d8d1c5] bg-white px-3.5 text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-[#f4f1ea]",
                  (!activeBooking || plateSubmitting) &&
                    "pointer-events-none opacity-50"
                )}
              >
                <Upload className="h-4 w-4" />
                <span>Phone Camera / Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  disabled={!activeBooking || plateSubmitting}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      void uploadPlateBlob(file, file.name)
                    }
                    e.target.value = ""
                  }}
                />
              </label>
            </div>

            {plateError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {plateError}
              </div>
            )}

            {/* Plate verification result */}
            {plateResult && (
              <div
                className={cn(
                  "space-y-3 rounded-xl border p-4",
                  plateResult.verdict === "auto_verified"
                    ? "border-emerald-200 bg-emerald-50"
                    : plateResult.verdict === "manual_review" ||
                      plateResult.verdict === "unreadable"
                    ? "border-amber-200 bg-amber-50"
                    : "border-red-300 bg-red-50"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {plateResult.verdict === "auto_verified" ? (
                      <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    ) : plateResult.verdict === "manual_review" ? (
                      <ClipboardCheck className="h-5 w-5 text-amber-600" />
                    ) : plateResult.verdict === "unreadable" ? (
                      <CameraOff className="h-5 w-5 text-amber-600" />
                    ) : (
                      <ShieldAlert className="h-5 w-5 text-red-600" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            plateResult.verdict === "auto_verified"
                              ? "default"
                              : plateResult.verdict === "manual_review" ||
                                plateResult.verdict === "unreadable"
                              ? "warning"
                              : "destructive"
                          }
                          className="font-mono text-[11px] font-bold tracking-wider"
                        >
                          {getVerdictCode(plateResult.verdict)}
                        </Badge>
                        <p className="text-sm font-semibold text-slate-900">
                          {plateResult.verdict_label}
                        </p>
                      </div>
                      <p className="mt-1 font-mono text-xs text-slate-600">
                        Match similarity: {Number(plateResult.similarity).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      plateResult.verdict === "auto_verified"
                        ? "default"
                        : plateResult.verdict === "manual_review" ||
                          plateResult.verdict === "unreadable"
                        ? "warning"
                        : "destructive"
                    }
                    className="font-mono tabular-nums"
                  >
                    {Number(plateResult.similarity).toFixed(0)}%
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg border border-black/10 bg-white p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Expected Plate</span>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                      {plateResult.expected_plate || "Not registered"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Detected Plate</span>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                      {plateResult.detected_plate || "Unreadable"}
                    </p>
                  </div>
                  {plateResult.raw_ocr_text && (
                    <div className="col-span-2 border-t border-slate-100 pt-2">
                      <span className="text-[11px] text-slate-400">
                        Raw OCR: <code className="font-mono">{plateResult.raw_ocr_text}</code>
                      </span>
                    </div>
                  )}
                </div>

                {/* Manual Confirmation / Override Controls */}
                {plateResult.verdict !== "auto_verified" && (
                  <div className="space-y-2 border-t border-black/10 pt-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        value={correctedPlate}
                        onChange={(e) =>
                          setCorrectedPlate(e.target.value.toUpperCase())
                        }
                        placeholder="Correct plate (optional)"
                        className="h-9 bg-white font-mono text-xs uppercase"
                      />
                      <Input
                        value={overrideNotes}
                        onChange={(e) => setOverrideNotes(e.target.value)}
                        placeholder="Owner note (e.g. mud on digit)"
                        className="h-9 bg-white text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={overrideLoading}
                        onClick={() => void handleManualOverride(true)}
                        className="flex-1"
                      >
                        {overrideLoading ? "Saving..." : "Confirm Plate Match"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={overrideLoading}
                        onClick={() => void handleManualOverride(false)}
                      >
                        Flag Mismatch
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Complete Session / Check-Out Action */}
            {activeBooking && activeBooking.status === "checked_in" && (
              <Button
                type="button"
                variant="dark"
                size="lg"
                disabled={checkoutLoading}
                onClick={handleOwnerCheckOut}
                className="w-full gap-2"
              >
                {checkoutLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Completing check-out...
                  </>
                ) : (
                  <>
                    <LogOut className="h-4 w-4" />
                    Complete Check-Out for {activeBooking.driver?.full_name || "Driver"}
                  </>
                )}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Gate Queue */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Active Gate Queue ({confirmedBookings.length + checkedInBookings.length})
              </CardTitle>
              <p className="text-xs text-slate-500">
                Confirmed arrivals and currently parked vehicles synced in real time
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void loadVerificationData(false)}
              className="gap-1.5"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </CardHeader>

        {bookings.length === 0 ? (
          <CardContent className="py-10 text-center text-xs text-slate-500">
            No confirmed or active bookings for your parking spaces yet.
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Space &amp; Driver</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Expected Plate</TableHead>
                <TableHead>OCR Check</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {b.parking_id}
                      </span>
                      <div>
                        <p className="font-medium text-slate-900">
                          {b.driver?.full_name || "Driver"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.parking_space?.parking_name}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-slate-800">
                      {formatDate(b.booking_date)}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-500">
                      {formatTime(b.start_time)} – {formatTime(b.end_time)}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {b.expected_plate || "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    {b.is_plate_verified ? (
                      <Badge variant="default" className="font-mono">
                        Verified ({b.detected_plate || b.expected_plate})
                      </Badge>
                    ) : b.detected_plate ? (
                      <Badge variant="warning" className="font-mono">
                        {b.detected_plate} ({Number(b.plate_similarity ?? 0).toFixed(0)}%)
                      </Badge>
                    ) : (
                      <span className="text-xs text-slate-400">Pending</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(b.status)}>
                      {formatStatus(b.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {b.status === "checked_in" ? (
                      <Button
                        size="xs"
                        variant={activeBookingId === b.id ? "default" : "outline"}
                        onClick={() => {
                          setActiveBookingId(b.id)
                          setPlateResult(null)
                        }}
                      >
                        {activeBookingId === b.id ? "Selected" : "Verify Plate"}
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400">
                        {b.status === "confirmed" ? "Scan QR at gate" : "Archived"}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Audit Trail */}
      {logs.length > 0 && (
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-base">
              Gate Verification Audit Log
            </CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Event</TableHead>
                <TableHead>Expected / Detected</TableHead>
                <TableHead>Similarity</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <Badge
                      variant={
                        log.event_type === "qr_duplicate_blocked" ||
                        log.event_type === "plate_mismatch"
                          ? "destructive"
                          : log.event_type === "qr_verified" ||
                            log.event_type === "plate_verified" ||
                            log.event_type === "plate_manual_confirmed"
                          ? "default"
                          : "secondary"
                      }
                      className="font-mono"
                    >
                      {log.event_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {log.expected_plate || "—"} / {log.detected_plate || "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums">
                    {log.similarity != null ? `${Number(log.similarity).toFixed(1)}%` : "—"}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-slate-600">
                    {log.notes || "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500">
                    {new Date(log.created_at).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
