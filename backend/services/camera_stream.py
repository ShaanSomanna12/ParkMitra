import ipaddress
import urllib.error
import urllib.parse
import urllib.request

MAX_STREAM_SCAN_BYTES = 5 * 1024 * 1024
STREAM_TIMEOUT_SECONDS = 5
PRIVATE_IPV4_NETWORKS = (
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
)


class CameraStreamError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None


def _validate_stream_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    if not url or any(char in url for char in "\r\n"):
        raise CameraStreamError("Enter a phone camera stream URL first.", 400)

    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise CameraStreamError(
            "Camera stream URL must start with http:// or https://.", 400
        )
    if parsed.username is not None or parsed.password is not None:
        raise CameraStreamError("Do not include credentials in the camera URL.", 400)

    host = parsed.hostname.strip()
    try:
        address = ipaddress.ip_address(host)
        parsed.port
    except ValueError as exc:
        raise CameraStreamError(
            "Use the phone app's private IPv4 URL, such as http://192.168.1.5:8080/video.",
            400,
        ) from exc

    if not isinstance(address, ipaddress.IPv4Address) or not any(
        address in network for network in PRIVATE_IPV4_NETWORKS
    ):
        raise CameraStreamError(
            "The camera must use a private IPv4 address on your local Wi-Fi.",
            400,
        )

    return url


def _fetch_frame_from_url(opener: urllib.request.OpenerDirector, url: str) -> bytes:
    """Fetch a single JPEG/PNG frame from a snapshot endpoint or MJPEG stream URL."""
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "ParkMitra-Camera/1.0",
            "Accept": "multipart/x-mixed-replace, image/jpeg, image/png, */*",
        },
    )

    try:
        with opener.open(request, timeout=STREAM_TIMEOUT_SECONDS) as response:
            content_type = (response.headers.get("Content-Type") or "").lower()

            if "image/jpeg" in content_type or "image/jpg" in content_type or "image/png" in content_type:
                data = response.read(MAX_STREAM_SCAN_BYTES + 1)
                if not data:
                    raise CameraStreamError("Phone camera returned an empty frame.", 502)
                if len(data) > MAX_STREAM_SCAN_BYTES:
                    raise CameraStreamError("Camera snapshot exceeded the 5 MB limit.", 413)
                return data

            if content_type and not any(
                content_type.startswith(media_type)
                for media_type in (
                    "multipart/x-mixed-replace",
                    "video/x-motion-jpeg",
                    "application/octet-stream",
                )
            ):
                raise CameraStreamError(
                    "The URL must return an MJPEG stream or JPEG/PNG image.",
                    415,
                )

            buffer = bytearray()
            while len(buffer) < MAX_STREAM_SCAN_BYTES:
                chunk = response.read(16384)
                if not chunk:
                    break
                buffer.extend(chunk)

                start_idx = buffer.find(b"\xff\xd8")
                if start_idx != -1:
                    end_idx = buffer.find(b"\xff\xd9", start_idx + 2)
                    if end_idx != -1:
                        return bytes(buffer[start_idx : end_idx + 2])

                if start_idx == -1 and buffer.startswith(b"\x89PNG\r\n\x1a\n") and b"IEND" in buffer:
                    return bytes(buffer)

            raise CameraStreamError(
                "Could not extract a JPEG frame from that URL. Check that the phone camera stream is active.",
                502,
            )
    except urllib.error.HTTPError as exc:
        raise CameraStreamError(f"Phone camera responded with HTTP {exc.code}.", 502) from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise CameraStreamError(
            "Could not reach the phone camera URL. Ensure both phone and laptop are on the same Wi-Fi.",
            502,
        ) from exc


def fetch_mjpeg_frame(raw_url: str) -> bytes:
    """Fetch a single JPEG/PNG image frame from an HTTP snapshot or MJPEG video stream."""
    url = _validate_stream_url(raw_url)
    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({}),
        _NoRedirectHandler(),
    )

    try:
        return _fetch_frame_from_url(opener, url)
    except CameraStreamError as exc:
        parsed = urllib.parse.urlparse(url)
        # If user pasted the root IP Webcam landing URL (http://ip:port), try standard frame/stream paths.
        if exc.status_code == 415 and parsed.path in ("", "/"):
            base = url.rstrip("/")
            for suffix in ("/shot.jpg", "/video"):
                try:
                    return _fetch_frame_from_url(opener, f"{base}{suffix}")
                except CameraStreamError:
                    continue
        raise
