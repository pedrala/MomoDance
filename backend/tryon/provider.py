"""External virtual try-on providers (FASHN + mock)."""

from __future__ import annotations

import base64
import os
from dataclasses import dataclass
from pathlib import Path

import httpx

from tryon.storage import file_to_data_uri, save_result_bytes

FASHN_RUN_URL = "https://api.fashn.ai/v1/run"
FASHN_STATUS_URL = "https://api.fashn.ai/v1/status/{prediction_id}"

CATEGORY_MAP = {
    "남성": "bottoms",
    "상의": "tops",
    "하의": "bottoms",
    "세트": "one-pieces",
    "오버핏": "tops",
    "트레이닝룩": "one-pieces",
    "K팝 댄스웨어": "tops",
}


@dataclass
class ProviderStartResult:
    provider_job_id: str | None
    """When set, caller should poll until done."""
    result_filename: str | None = None
    """When set immediately (mock / sync), job is done."""
    status: str = "processing"  # processing | done | failed
    error: str | None = None


@dataclass
class ProviderPollResult:
    status: str  # processing | done | failed
    result_filename: str | None = None
    error: str | None = None


def get_provider_name() -> str:
    configured = (os.getenv("TRYON_PROVIDER") or "").strip().lower()
    if configured:
        return configured
    if (os.getenv("TRYON_API_KEY") or "").strip():
        return "fashn"
    return "mock"


def map_garment_category(product_category: str | None) -> str:
    if not product_category:
        return "auto"
    return CATEGORY_MAP.get(product_category, "auto")


async def start_tryon(
    *,
    person_path: Path,
    garment_path: Path,
    product_category: str | None,
) -> ProviderStartResult:
    provider = get_provider_name()
    if provider == "mock":
        return _start_mock(person_path)
    if provider == "fashn":
        return await _start_fashn(
            person_path=person_path,
            garment_path=garment_path,
            product_category=product_category,
        )
    return ProviderStartResult(
        provider_job_id=None,
        status="failed",
        error=f"지원하지 않는 TRYON_PROVIDER 입니다: {provider}",
    )


async def poll_tryon(provider_job_id: str) -> ProviderPollResult:
    provider = get_provider_name()
    if provider == "mock":
        return ProviderPollResult(status="done")
    if provider == "fashn":
        return await _poll_fashn(provider_job_id)
    return ProviderPollResult(
        status="failed",
        error=f"지원하지 않는 TRYON_PROVIDER 입니다: {provider}",
    )


def _start_mock(person_path: Path) -> ProviderStartResult:
    """Dev fallback: copy person photo as the 'result' so UI can be tested without a key."""
    data = person_path.read_bytes()
    ext = person_path.suffix or ".jpg"
    filename = save_result_bytes(data, ext=ext)
    return ProviderStartResult(
        provider_job_id=None,
        result_filename=filename,
        status="done",
    )


async def _start_fashn(
    *,
    person_path: Path,
    garment_path: Path,
    product_category: str | None,
) -> ProviderStartResult:
    api_key = (os.getenv("TRYON_API_KEY") or "").strip()
    if not api_key:
        return ProviderStartResult(
            provider_job_id=None,
            status="failed",
            error="TRYON_API_KEY가 설정되지 않았습니다. FASHN API 키를 환경변수에 넣어 주세요.",
        )

    payload = {
        "model_name": os.getenv("TRYON_FASHN_MODEL", "tryon-v1.6"),
        "inputs": {
            "model_image": file_to_data_uri(person_path),
            "garment_image": file_to_data_uri(garment_path),
            "category": map_garment_category(product_category),
            "mode": os.getenv("TRYON_FASHN_MODE", "balanced"),
            "garment_photo_type": "model",
            "output_format": "png",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            res = await client.post(
                FASHN_RUN_URL,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            data = res.json() if res.content else {}
            if res.status_code >= 400:
                detail = data.get("error") or data.get("message") or res.text
                return ProviderStartResult(
                    provider_job_id=None,
                    status="failed",
                    error=f"FASHN 요청 실패: {detail}",
                )
            prediction_id = data.get("id")
            if not prediction_id:
                return ProviderStartResult(
                    provider_job_id=None,
                    status="failed",
                    error="FASHN이 prediction id를 반환하지 않았습니다.",
                )
            if data.get("error"):
                return ProviderStartResult(
                    provider_job_id=str(prediction_id),
                    status="failed",
                    error=str(data["error"]),
                )
            return ProviderStartResult(
                provider_job_id=str(prediction_id),
                status="processing",
            )
    except httpx.HTTPError as exc:
        return ProviderStartResult(
            provider_job_id=None,
            status="failed",
            error=f"FASHN 네트워크 오류: {exc}",
        )


async def _poll_fashn(prediction_id: str) -> ProviderPollResult:
    api_key = (os.getenv("TRYON_API_KEY") or "").strip()
    if not api_key:
        return ProviderPollResult(
            status="failed",
            error="TRYON_API_KEY가 설정되지 않았습니다.",
        )

    url = FASHN_STATUS_URL.format(prediction_id=prediction_id)
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            res = await client.get(
                url,
                headers={"Authorization": f"Bearer {api_key}"},
            )
            data = res.json() if res.content else {}
            if res.status_code >= 400:
                detail = data.get("error") or data.get("message") or res.text
                return ProviderPollResult(
                    status="failed",
                    error=f"FASHN 상태 조회 실패: {detail}",
                )

            status = str(data.get("status") or "").lower()
            if status in {"starting", "in_queue", "processing"}:
                return ProviderPollResult(status="processing")
            if status == "failed":
                return ProviderPollResult(
                    status="failed",
                    error=str(data.get("error") or "FASHN 생성 실패"),
                )
            if status != "completed":
                return ProviderPollResult(
                    status="failed",
                    error=f"알 수 없는 FASHN 상태: {status or 'empty'}",
                )

            output = data.get("output")
            image_ref: str | None = None
            if isinstance(output, list) and output:
                image_ref = str(output[0])
            elif isinstance(output, str):
                image_ref = output

            if not image_ref:
                return ProviderPollResult(
                    status="failed",
                    error="FASHN 결과에 이미지가 없습니다.",
                )

            if image_ref.startswith("data:"):
                # data:image/png;base64,....
                try:
                    header, b64 = image_ref.split(",", 1)
                    ext = ".png" if "png" in header else ".jpg"
                    filename = save_result_bytes(
                        base64.b64decode(b64),
                        ext=ext,
                    )
                    return ProviderPollResult(status="done", result_filename=filename)
                except Exception as exc:  # noqa: BLE001
                    return ProviderPollResult(
                        status="failed",
                        error=f"결과 이미지 디코딩 실패: {exc}",
                    )

            img_res = await client.get(image_ref, timeout=60.0)
            if img_res.status_code >= 400:
                return ProviderPollResult(
                    status="failed",
                    error="결과 이미지 다운로드에 실패했습니다.",
                )
            content_type = img_res.headers.get("content-type", "")
            ext = ".png" if "png" in content_type else ".jpg"
            filename = save_result_bytes(img_res.content, ext=ext)
            return ProviderPollResult(status="done", result_filename=filename)
    except httpx.HTTPError as exc:
        return ProviderPollResult(
            status="failed",
            error=f"FASHN 네트워크 오류: {exc}",
        )
