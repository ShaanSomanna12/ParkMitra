from dataclasses import dataclass
from difflib import SequenceMatcher
import logging
import re
import threading
from typing import Any

import cv2
import numpy as np

logger = logging.getLogger(__name__)

_reader_lock = threading.Lock()
_ocr_reader: Any = None

# Standard Indian RTO pattern: LL DD LL DDDD (supports 1-2 district digits, 1-3 series letters, 1-4 numbers)
INDIAN_RTO_RE = re.compile(r"^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$")
# Bharat (BH) series pattern: DD BH DDDD LL
INDIAN_BH_RE = re.compile(r"^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$")

_TO_DIGIT = {
    "O": "0",
    "Q": "0",
    "D": "0",
    "I": "1",
    "L": "1",
    "Z": "2",
    "S": "5",
    "G": "6",
    "B": "8",
}

_TO_ALPHA = {
    "0": "O",
    "1": "I",
    "2": "Z",
    "5": "S",
    "6": "G",
    "8": "B",
}


@dataclass(frozen=True)
class PlateVerificationResult:
    expected_plate: str | None
    detected_plate: str | None
    raw_ocr_text: str
    similarity: float
    verdict: str
    verdict_label: str
    is_plate_verified: bool


def init_ocr_reader() -> Any:
    """Initialize and cache singleton EasyOCR reader in CPU mode."""
    global _ocr_reader
    if _ocr_reader is not None:
        return _ocr_reader

    with _reader_lock:
        if _ocr_reader is None:
            import easyocr

            logger.info("Initializing EasyOCR reader (CPU mode)...")
            _ocr_reader = easyocr.Reader(["en"], gpu=False, verbose=False)
            logger.info("EasyOCR reader ready.")
    return _ocr_reader


def get_ocr_reader() -> Any:
    return init_ocr_reader()


def normalize_plate(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = re.sub(r"[^A-Z0-9]", "", value.upper())
    return cleaned or None


def _to_digits(segment: str) -> str:
    return "".join(_TO_DIGIT.get(ch, ch) for ch in segment)


def _to_alpha(segment: str) -> str:
    return "".join(_TO_ALPHA.get(ch, ch) for ch in segment)


def _strip_ind_noise(tokens: list[str]) -> list[str]:
    filtered: list[str] = []
    for tok in tokens:
        clean = re.sub(r"[^A-Z0-9]", "", tok.upper())
        if not clean or clean == "IND":
            continue
        if clean.startswith("IND") and len(clean) >= 10:
            clean = clean[3:]
        filtered.append(clean)
    return filtered


def _repair_indian_plate(candidate: str) -> str:
    """Repair common OCR character swaps using Indian RTO / BH slot structure."""
    s = re.sub(r"[^A-Z0-9]", "", candidate.upper())
    if not s:
        return s

    if s.startswith("IND") and len(s) >= 10:
        s = s[3:]

    # Check Bharat series (e.g. 22BH1234AB -> len 9 or 10)
    if len(s) in (9, 10):
        bh_mid = _to_alpha(s[2:4])
        if bh_mid == "BH":
            repaired_bh = _to_digits(s[:2]) + "BH" + _to_digits(s[4:8]) + _to_alpha(s[8:])
            if INDIAN_BH_RE.match(repaired_bh):
                return repaired_bh

    # Standard RTO format: [2 state letters][1-2 district digits][1-3 series letters][4 trailing digits]
    if 8 <= len(s) <= 11:
        state = _to_alpha(s[:2])
        tail = _to_digits(s[-4:])
        middle = s[2:-4]

        # Typical Indian plates have 2 district digits + 1-3 series letters
        if len(middle) >= 2:
            best_mid = None
            for d_len in (2, 1):
                if len(middle) <= d_len:
                    continue
                dist = _to_digits(middle[:d_len])
                series = _to_alpha(middle[d_len:])
                candidate_plate = f"{state}{dist}{series}{tail}"
                if INDIAN_RTO_RE.match(candidate_plate):
                    best_mid = candidate_plate
                    break
            if best_mid:
                return best_mid

    return s


def _preprocess_plate_image(image_bytes: bytes) -> tuple[np.ndarray, np.ndarray]:
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None or bgr.size == 0:
        raise ValueError("Uploaded file is not a valid image.")

    height, width = bgr.shape[:2]
    if width < 640:
        scale = 640.0 / max(width, 1)
        bgr = cv2.resize(
            bgr,
            (int(width * scale), int(height * scale)),
            interpolation=cv2.INTER_CUBIC,
        )
    elif width > 1280:
        scale = 1280.0 / width
        bgr = cv2.resize(
            bgr,
            (int(width * scale), int(height * scale)),
            interpolation=cv2.INTER_AREA,
        )

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    denoised = cv2.bilateralFilter(enhanced, d=9, sigmaColor=75, sigmaSpace=75)
    return denoised, bgr


def _merge_ocr_boxes(detections: list[tuple[Any, str, float]]) -> tuple[str, list[str]]:
    """Sort bounding boxes top-to-bottom then left-to-right to merge two-line plates."""
    if not detections:
        return "", []

    items = []
    for bbox, text, conf in detections:
        xs = [pt[0] for pt in bbox]
        ys = [pt[1] for pt in bbox]
        y_center = sum(ys) / len(ys)
        x_center = sum(xs) / len(xs)
        box_height = max(ys) - min(ys)
        items.append((y_center, x_center, box_height, text, float(conf)))

    items.sort(key=lambda it: it[0])
    avg_h = sum(it[2] for it in items) / max(len(items), 1)
    row_threshold = max(avg_h * 0.6, 12.0)

    lines: list[list[tuple[float, float, float, str, float]]] = []
    for item in items:
        if not lines or abs(item[0] - lines[-1][0][0]) > row_threshold:
            lines.append([item])
        else:
            lines[-1].append(item)

    ordered_tokens: list[str] = []
    for line in lines:
        line.sort(key=lambda it: it[1])
        for _, _, _, text, _ in line:
            ordered_tokens.extend(text.split())

    raw_text = " ".join(ordered_tokens).strip()
    cleaned_tokens = _strip_ind_noise(ordered_tokens)
    return raw_text, cleaned_tokens


def _extract_best_plate(tokens: list[str]) -> str | None:
    if not tokens:
        return None

    candidates: list[str] = []
    joined = "".join(tokens)
    if joined:
        candidates.append(joined)

    # Sliding windows over tokens in case background text appeared around the plate
    for start in range(len(tokens)):
        for end in range(start + 1, min(len(tokens), start + 5) + 1):
            window = "".join(tokens[start:end])
            if 6 <= len(window) <= 13:
                candidates.append(window)

    repaired_candidates = [_repair_indian_plate(c) for c in candidates]
    valid_rto = [
        c for c in repaired_candidates if INDIAN_RTO_RE.match(c) or INDIAN_BH_RE.match(c)
    ]
    if valid_rto:
        # Prefer standard ~9-10 char matches
        valid_rto.sort(key=lambda c: abs(len(c) - 10))
        return valid_rto[0]

    # Fallback: longest alphanumeric repaired candidate
    repaired_candidates.sort(key=len, reverse=True)
    return repaired_candidates[0] if repaired_candidates else None


def verify_plate_image(
    image_bytes: bytes,
    expected_plate: str | None,
) -> PlateVerificationResult:
    preprocessed, resized_bgr = _preprocess_plate_image(image_bytes)
    reader = get_ocr_reader()

    detections = reader.readtext(preprocessed, detail=1)
    raw_text, tokens = _merge_ocr_boxes(detections)
    detected_plate = _extract_best_plate(tokens)

    # Fallback to color image if preprocessed pass failed to hit a valid RTO/BH plate
    if not detected_plate or not (
        INDIAN_RTO_RE.match(detected_plate) or INDIAN_BH_RE.match(detected_plate)
    ):
        alt_detections = reader.readtext(resized_bgr, detail=1)
        alt_raw, alt_tokens = _merge_ocr_boxes(alt_detections)
        alt_plate = _extract_best_plate(alt_tokens)
        if alt_plate and (
            INDIAN_RTO_RE.match(alt_plate)
            or INDIAN_BH_RE.match(alt_plate)
            or not detected_plate
        ):
            detected_plate = alt_plate
            if alt_raw:
                raw_text = alt_raw

    expected_norm = normalize_plate(expected_plate)
    detected_norm = normalize_plate(detected_plate)

    if not expected_norm:
        return PlateVerificationResult(
            expected_plate=None,
            detected_plate=detected_norm,
            raw_ocr_text=raw_text,
            similarity=0.0,
            verdict="manual_review",
            verdict_label="Manual Owner Confirmation Needed",
            is_plate_verified=False,
        )

    if not detected_norm:
        return PlateVerificationResult(
            expected_plate=expected_norm,
            detected_plate=None,
            raw_ocr_text=raw_text,
            similarity=0.0,
            verdict="unreadable",
            verdict_label="Plate Unreadable — Capture Again or Review Manually",
            is_plate_verified=False,
        )

    ratio = SequenceMatcher(None, detected_norm, expected_norm).ratio()
    similarity = round(ratio * 100.0, 2)

    if similarity >= 85.0:
        verdict = "auto_verified"
        verdict_label = "Auto-Verified"
        is_verified = True
    elif similarity >= 60.0:
        verdict = "manual_review"
        verdict_label = "Manual Owner Confirmation Needed"
        is_verified = False
    else:
        verdict = "mismatch"
        verdict_label = "Plate Mismatch Warning"
        is_verified = False

    return PlateVerificationResult(
        expected_plate=expected_norm,
        detected_plate=detected_norm,
        raw_ocr_text=raw_text,
        similarity=similarity,
        verdict=verdict,
        verdict_label=verdict_label,
        is_plate_verified=is_verified,
    )
